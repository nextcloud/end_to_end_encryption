/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type * as Auth from '@nextcloud/auth'

import { emit, subscribe, unsubscribe } from '@nextcloud/event-bus'
import { File } from '@nextcloud/files'
import { defaultRemoteURL, defaultRootPath } from '@nextcloud/files/dav'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { setupEventBusProxy } from './eventBusProxy.ts'
import { renameEncryptedNode } from './rename.ts'

vi.mock('@nextcloud/auth', async (importOriginal) => ({
	...await importOriginal<typeof Auth>(),
	getCurrentUser: () => ({ uid: 'admin' }),
}))
vi.mock('@nextcloud/sharing/public', () => ({
	isPublicShare: () => false,
	getSharingToken: () => null,
}))
vi.mock('./rename.ts', () => ({ renameEncryptedNode: vi.fn() }))
vi.mock('./logger.ts', () => ({
	default: { debug: vi.fn(), error: vi.fn() },
}))

const onRename = vi.fn()

beforeAll(() => {
	setupEventBusProxy()
})

beforeEach(() => {
	vi.clearAllMocks()
	subscribe('files:node:rename', onRename)
})

afterEach(() => {
	unsubscribe('files:node:rename', onRename)
})

describe('files:node:rename', () => {
	test('passes nodes that are not end-to-end encrypted to the files app', async () => {
		const node = createNode('/file.txt', {})

		emit('files:node:rename', node)

		await vi.waitFor(() => expect(onRename).toHaveBeenCalledExactlyOnceWith(node))
		expect(renameEncryptedNode).not.toHaveBeenCalled()
	})

	test('renames nodes of encrypted folders itself', async () => {
		vi.mocked(renameEncryptedNode).mockResolvedValue(true)
		const node = createNode('/Secret/ad3b12554e0d4364854ae3e21b170152', { 'e2ee-is-encrypted': 1 })

		emit('files:node:rename', node)

		await vi.waitFor(() => expect(renameEncryptedNode).toHaveBeenCalledExactlyOnceWith(node))
		await new Promise((resolve) => setTimeout(resolve))
		expect(onRename).not.toHaveBeenCalled()
	})

	test('passes e2ee root folders to the files app', async () => {
		vi.mocked(renameEncryptedNode).mockResolvedValue(false)
		const node = createNode('/Secret', { 'e2ee-is-encrypted': 1 })

		emit('files:node:rename', node)

		await vi.waitFor(() => expect(onRename).toHaveBeenCalledExactlyOnceWith(node))
		expect(renameEncryptedNode).toHaveBeenCalledExactlyOnceWith(node)
	})
})

/**
 * Create a node of the current user.
 *
 * @param path - The path of the node
 * @param attributes - The attributes of the node
 */
function createNode(path: string, attributes: Record<string, unknown>): File {
	return new File({
		owner: 'admin',
		source: `${defaultRemoteURL}${defaultRootPath}${path}`,
		root: defaultRootPath,
		mime: 'text/plain',
		attributes,
	})
}
