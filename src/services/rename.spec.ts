/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type * as Auth from '@nextcloud/auth'

import { showError } from '@nextcloud/dialogs'
import { emit } from '@nextcloud/event-bus'
import { File, Folder } from '@nextcloud/files'
import { defaultRemoteURL, defaultRootPath } from '@nextcloud/files/dav'
import { spawnDialog } from '@nextcloud/vue/functions/dialog'
import { X509Certificate } from '@peculiar/x509'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
	adminMnemonic,
	adminPrivateKeyInfo,
	rootFolderMetadata,
} from '../../__tests__/consts.spec.ts'
import { RootMetadata } from '../models/RootMetadata.ts'
import * as metadataStore from '../store/metadata.ts'
import * as api from './api.ts'
import { decryptPrivateKey } from './privateKeyUtils.ts'
import { renameEncryptedNode, renameInMetadata } from './rename.ts'

vi.mock('@nextcloud/auth', async (importOriginal) => ({
	...await importOriginal<typeof Auth>(),
	getCurrentUser: () => ({ uid: 'admin' }),
}))
vi.mock('@nextcloud/sharing/public', () => ({
	isPublicShare: () => false,
	getSharingToken: () => null,
}))
vi.mock('@nextcloud/dialogs', () => ({ showError: vi.fn() }))
vi.mock('@nextcloud/event-bus', () => ({ emit: vi.fn() }))
vi.mock('@nextcloud/vue/functions/dialog', () => ({ spawnDialog: vi.fn() }))
vi.mock('../store/keys.ts', () => ({
	getCertificate: async () => {
		const certificate = new X509Certificate(rootFolderMetadata.users[1]!.certificate)
		certificate.privateKey = await decryptPrivateKey(adminPrivateKeyInfo, adminMnemonic)
		return certificate
	},
}))
vi.mock('./api.ts', { spy: true })
vi.mock('./logger.ts', () => ({
	default: { debug: vi.fn(), error: vi.fn() },
}))

/** The e2ee root folder, as shipped by the metadata fixture */
const ROOT = `/remote.php/dav${defaultRootPath}/New folder`
/** The URL of the e2ee root folder */
const ROOT_URL = `${defaultRemoteURL}${defaultRootPath}/New folder`
/** A file within the e2ee root folder */
const FILE_UUID = 'ad3b12554e0d4364854ae3e21b170152'
/** The counter of the metadata fixture */
const COUNTER = 5

beforeEach(() => {
	vi.clearAllMocks()
	vi.mocked(api.lockFolder).mockResolvedValue('lock-token')
	vi.mocked(api.unlockFolder).mockResolvedValue()
	vi.mocked(api.updateMetadata).mockResolvedValue()
	vi.mocked(api.getMetadataByPath).mockImplementation(async (path: string) => {
		throw new api.NoMetadataError(`No metadata found for path ${path}`)
	})
	metadataStore.deleteMetadata(ROOT)
})

describe('renameInMetadata', () => {
	test('stores the new name in the metadata of the folder', async () => {
		const metadata = await seedRootFolder()

		await renameInMetadata(ROOT, FILE_UUID, 'renamed.txt')

		expect(metadata.getFile(FILE_UUID)?.filename).toBe('renamed.txt')
		expect(api.lockFolder).toHaveBeenCalledExactlyOnceWith('89', COUNTER + 1)
		expect(api.updateMetadata).toHaveBeenCalledOnce()
		expect(vi.mocked(api.updateMetadata).mock.calls[0]![2]).toBe('lock-token')
		expect(api.unlockFolder).toHaveBeenCalledExactlyOnceWith('89', 'lock-token')
	})

	test('keeps the old name if the metadata could not be stored', async () => {
		const metadata = await seedRootFolder()
		const oldName = metadata.getFile(FILE_UUID)!.filename
		vi.mocked(api.updateMetadata).mockRejectedValue(new Error('Conflict'))

		await expect(renameInMetadata(ROOT, FILE_UUID, 'renamed.txt')).rejects.toThrow('Conflict')

		expect(metadata.getFile(FILE_UUID)?.filename).toBe(oldName)
		expect(api.unlockFolder).toHaveBeenCalledExactlyOnceWith('89', 'lock-token')
	})

	test('keeps the new name if only unlocking the folder failed', async () => {
		const metadata = await seedRootFolder()
		vi.mocked(api.unlockFolder).mockRejectedValue(new Error('Not locked'))

		await expect(renameInMetadata(ROOT, FILE_UUID, 'renamed.txt')).rejects.toThrow('Not locked')

		expect(metadata.getFile(FILE_UUID)?.filename).toBe('renamed.txt')
	})

	test('keeps the old name if the folder could not be locked', async () => {
		const metadata = await seedRootFolder()
		const oldName = metadata.getFile(FILE_UUID)!.filename
		vi.mocked(api.lockFolder).mockRejectedValue(new Error('Locked'))

		await expect(renameInMetadata(ROOT, FILE_UUID, 'renamed.txt')).rejects.toThrow('Locked')

		expect(metadata.getFile(FILE_UUID)?.filename).toBe(oldName)
		expect(api.updateMetadata).not.toHaveBeenCalled()
		expect(api.unlockFolder).not.toHaveBeenCalled()
	})
})

describe('renameEncryptedNode', () => {
	test('does not handle e2ee root folders', async () => {
		const node = new Folder({
			owner: 'admin',
			source: ROOT_URL,
			root: defaultRootPath,
			attributes: { 'e2ee-is-encrypted': 1 },
		})

		await expect(renameEncryptedNode(node)).resolves.toBe(false)
		expect(spawnDialog).not.toHaveBeenCalled()
	})

	test('asks for the new name with the real name of the node', async () => {
		const metadata = await seedRootFolder()
		const oldName = metadata.getFile(FILE_UUID)!.filename

		await expect(renameEncryptedNode(fileNode(oldName))).resolves.toBe(true)

		expect(spawnDialog).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
			name: oldName,
			existingNames: ['Test'],
		})
	})

	test('renames the node in the metadata and keeps its uuid', async () => {
		const metadata = await seedRootFolder()
		const node = fileNode(metadata.getFile(FILE_UUID)!.filename)
		vi.mocked(spawnDialog).mockResolvedValue('renamed.txt')

		await expect(renameEncryptedNode(node)).resolves.toBe(true)

		expect(metadata.getFile(FILE_UUID)?.filename).toBe('renamed.txt')
		expect(api.updateMetadata).toHaveBeenCalledOnce()
		expect(node.basename).toBe(FILE_UUID)
		expect(node.displayname).toBe('renamed.txt')
		expect(node.status).toBeUndefined()
		expect(emit).toHaveBeenCalledWith('files:node:updated', node)
		expect(emit).toHaveBeenCalledWith('files:node:renamed', node)
	})

	test('does nothing if the dialog was cancelled', async () => {
		const metadata = await seedRootFolder()
		const oldName = metadata.getFile(FILE_UUID)!.filename
		const node = fileNode(oldName)
		vi.mocked(spawnDialog).mockResolvedValue(undefined)

		await expect(renameEncryptedNode(node)).resolves.toBe(true)

		expect(api.lockFolder).not.toHaveBeenCalled()
		expect(node.displayname).toBe(oldName)
		expect(emit).not.toHaveBeenCalled()
	})

	test('shows an error and keeps the old name if renaming failed', async () => {
		const metadata = await seedRootFolder()
		const oldName = metadata.getFile(FILE_UUID)!.filename
		const node = fileNode(oldName)
		vi.mocked(spawnDialog).mockResolvedValue('renamed.txt')
		vi.mocked(api.updateMetadata).mockRejectedValue(new Error('Conflict'))

		await expect(renameEncryptedNode(node)).resolves.toBe(true)

		expect(showError).toHaveBeenCalledOnce()
		expect(metadata.getFile(FILE_UUID)?.filename).toBe(oldName)
		expect(node.displayname).toBe(oldName)
		expect(node.status).toBeUndefined()
		expect(emit).not.toHaveBeenCalled()
	})
})

/**
 * Create the node of the file within the e2ee root folder, as the PROPFIND interceptor reports it.
 *
 * @param displayname - The real name of the file
 */
function fileNode(displayname: string): File {
	return new File({
		owner: 'admin',
		source: `${ROOT_URL}/${FILE_UUID}`,
		root: defaultRootPath,
		displayname,
		mime: 'text/plain',
		attributes: { 'e2ee-is-encrypted': 1 },
	})
}

/**
 * Seed the cache with the metadata of the e2ee root folder.
 */
async function seedRootFolder(): Promise<RootMetadata> {
	const privateKey = await decryptPrivateKey(adminPrivateKeyInfo, adminMnemonic)
	const metadata = await RootMetadata.fromJson(rootFolderMetadata, 'admin', privateKey)
	metadataStore.setMetadata(ROOT, '89', metadata)
	return metadata
}
