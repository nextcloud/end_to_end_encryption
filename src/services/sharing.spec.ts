/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type * as Auth from '@nextcloud/auth'
import type { worker as mockWorker } from '../../__tests__/api-mock.ts'

import { Permission } from '@nextcloud/files'
import { defaultRootPath } from '@nextcloud/files/dav'
import { ShareType } from '@nextcloud/sharing'
import { X509Certificate } from '@peculiar/x509'
import { http, HttpResponse } from 'msw'
import { describe, expect, vi } from 'vitest'
import { test } from '../../__tests__/api-mock.ts'
import { adminMnemonic, adminPrivateKeyInfo, rootFolderMetadata } from '../../__tests__/consts.spec.ts'
import { RootMetadata } from '../models/RootMetadata.ts'
import * as metadataStore from '../store/metadata.ts'
import * as api from './api.ts'
import { decryptPrivateKey } from './privateKeyUtils.ts'
import { createFileDropShare, deleteShareWithMetadataUser, getShareUrl } from './sharing.ts'

vi.mock('@nextcloud/auth', async (importOriginal) => ({
	...await importOriginal<typeof Auth>(),
	getCurrentUser: () => ({ uid: 'admin' }),
}))
vi.mock('../store/keys.ts', () => ({
	getCertificate: async () => {
		const certificate = new X509Certificate(rootFolderMetadata.users[1]!.certificate)
		certificate.privateKey = await decryptPrivateKey(adminPrivateKeyInfo, adminMnemonic)
		return certificate
	},
}))
vi.mock('./api.ts', { spy: true })

const SHARES_URL = '**/ocs/v2.php/apps/files_sharing/api/v1/shares'

describe('createFileDropShare', () => {
	/**
	 * Mock the share creation and capture the request body.
	 *
	 * @param worker - The mock service worker
	 */
	function captureRequest(worker: typeof mockWorker) {
		const body: { value?: Record<string, unknown> } = {}
		worker.use(http.post(SHARES_URL, async ({ request }) => {
			body.value = await request.json() as Record<string, unknown>
			return HttpResponse.json({ ocs: { meta: { status: 'ok', statuscode: 200 }, data: { id: 1, token: 'abc' } } })
		}))
		return body
	}

	test('creates an upload only link share', async ({ worker }) => {
		const body = captureRequest(worker)

		await expect(createFileDropShare('/My%20folder')).resolves.toEqual({ id: 1, token: 'abc' })
		expect(body.value).toEqual({
			path: '/My folder',
			permissions: Permission.CREATE,
			shareType: ShareType.Link,
		})
	})

	test('sends password and note', async ({ worker }) => {
		const body = captureRequest(worker)

		await createFileDropShare('/folder', { password: 'secret', note: 'Hello' })
		expect(body.value).toMatchObject({ password: 'secret', note: 'Hello' })
	})

	test('creates an email share', async ({ worker }) => {
		const body = captureRequest(worker)

		await createFileDropShare('/folder', { email: 'alice@example.com' })
		expect(body.value).toEqual({
			path: '/folder',
			permissions: Permission.CREATE,
			shareType: ShareType.Email,
			shareWith: 'alice@example.com',
		})
	})

	test('omits empty password and note', async ({ worker }) => {
		const body = captureRequest(worker)

		await createFileDropShare('/folder', { password: '', note: '' })
		expect(body.value).not.toHaveProperty('password')
		expect(body.value).not.toHaveProperty('note')
	})
})

describe('getShareUrl', () => {
	const share = { id: 1, token: 'abc', share_with: '', share_with_displayname: '' }

	test('uses the url of link shares', () => {
		expect(getShareUrl({ ...share, url: 'https://cloud.example.com/s/abc' })).toBe('https://cloud.example.com/s/abc')
	})

	test('builds the url from the token for email shares', () => {
		expect(getShareUrl(share)).toBe(`${window.location.origin}/index.php/s/abc`)
	})
})

describe('deleteShareWithMetadataUser', () => {
	const ROOT = `/remote.php/dav${defaultRootPath}/New folder`

	/**
	 * Seed the metadata store with the root folder fixture.
	 */
	async function seedRootFolder(): Promise<RootMetadata> {
		const privateKey = await decryptPrivateKey(adminPrivateKeyInfo, adminMnemonic)
		const metadata = await RootMetadata.fromJson(rootFolderMetadata, 'admin', privateKey)
		metadataStore.setMetadata(ROOT, '89', metadata)
		return metadata
	}

	test('deletes the share and removes the user from the re-encrypted metadata', async ({ worker }) => {
		vi.mocked(api.lockFolder).mockResolvedValueOnce('lock-token')
		vi.mocked(api.searchFolders).mockResolvedValueOnce([])
		vi.mocked(api.updateMetadata).mockResolvedValueOnce()
		vi.mocked(api.unlockFolder).mockResolvedValueOnce()
		const deleted = vi.fn()
		worker.use(http.delete(`${SHARES_URL}/7`, () => {
			deleted()
			return HttpResponse.json({ ocs: { meta: { status: 'ok', statuscode: 200 }, data: [] } })
		}))
		const metadata = await seedRootFolder()
		const oldKey = metadata.key

		await deleteShareWithMetadataUser(7, metadata, 'alice')

		expect(deleted).toHaveBeenCalledOnce()
		expect(metadata.getUsers()).toEqual(['admin'])
		expect(metadata.key).not.toBe(oldKey)
		expect(api.updateMetadata).toHaveBeenCalledOnce()
		const updatedUsers = JSON.parse(vi.mocked(api.updateMetadata).mock.calls[0]![1]).users
		expect(updatedUsers.map((user: { userId: string }) => user.userId)).toEqual(['admin'])
		expect(api.unlockFolder).toHaveBeenCalledExactlyOnceWith('89', 'lock-token')
	})
})
