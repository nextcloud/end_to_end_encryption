/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { AxiosInstance } from '@nextcloud/axios'
import type * as InitialState from '@nextcloud/initial-state'

import { showError, showSuccess } from '@nextcloud/dialogs'
import { PasswordConfirmationCancelledError, withStrictPasswordConfirmation } from '@nextcloud/password-confirmation'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import SettingsUser from './SettingsUser.vue'
import { deletePrivateKey, deletePublicKey, removeEncryptedFolders } from '../services/api.ts'

const { dialogButtons } = vi.hoisted(() => ({
	dialogButtons: [] as { label: string, callback: () => unknown }[],
}))

vi.mock('@nextcloud/dialogs', () => ({
	DialogBuilder: class {
		setName() { return this }
		setText() { return this }
		addButton(button: { label: string, callback: () => unknown }) {
			dialogButtons.push(button)
			return this
		}

		build() { return { show: vi.fn() } }
	},
	showError: vi.fn(),
	showSuccess: vi.fn(),
}))

vi.mock('@nextcloud/password-confirmation', () => ({
	PasswordConfirmationCancelledError: class PasswordConfirmationCancelledError extends Error {},
	withStrictPasswordConfirmation: vi.fn(),
}))

vi.mock('@nextcloud/initial-state', async (importOriginal) => {
	const original = await importOriginal<typeof InitialState>()
	return {
		...original,
		loadState: (app: string, key: string, fallback?: unknown) => app === 'end_to_end_encryption'
			? ({
					hasKey: true,
					canResetE2ee: true,
					userConfig: { e2eeInBrowserEnabled: false, debug_tools_enabled: false },
					debugToolsAllowed: false,
				})[key] ?? fallback
			: original.loadState(app, key, fallback),
	}
})

vi.mock('@nextcloud/capabilities', () => ({
	getCapabilities: () => ({}),
}))

vi.mock('@nextcloud/axios', () => ({
	default: { put: vi.fn() },
	isAxiosError: (error: unknown) => typeof error === 'object' && error !== null
		&& (error as { isAxiosError?: boolean }).isAxiosError === true,
}))

vi.mock('../services/api.ts', () => ({
	deletePrivateKey: vi.fn(),
	deletePublicKey: vi.fn(),
	removeEncryptedFolders: vi.fn(),
}))

vi.mock('../services/logger.ts', () => ({
	default: { debug: vi.fn(), error: vi.fn() },
}))

/** The client the mocked password confirmation hands to the reset callback */
const client = { delete: vi.fn() } as unknown as AxiosInstance

/**
 * Mount the settings view and return the "Reset keys" button of the confirmation dialog
 */
async function mountAndGetResetCallback(): Promise<() => unknown> {
	dialogButtons.length = 0
	mount(SettingsUser)
	await flushPromises()
	const reset = dialogButtons.find((button) => button.label === 'Reset keys')
	expect(reset, 'the confirmation dialog has a "Reset keys" button').toBeDefined()
	return reset!.callback
}

describe('SettingsUser E2EE reset', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		vi.mocked(withStrictPasswordConfirmation).mockImplementation(async (callback) => callback(client))
		vi.mocked(removeEncryptedFolders).mockResolvedValue(undefined)
		vi.mocked(deletePrivateKey).mockResolvedValue(undefined)
		vi.mocked(deletePublicKey).mockResolvedValue(undefined)
	})

	test('deletes folders first and the keys last under a single password confirmation', async () => {
		const reset = await mountAndGetResetCallback()

		await reset()

		expect(withStrictPasswordConfirmation).toHaveBeenCalledOnce()
		expect(removeEncryptedFolders).toHaveBeenCalledWith(client)
		expect(deletePrivateKey).toHaveBeenCalledWith(client)
		expect(deletePublicKey).toHaveBeenCalledWith(client)
		const order = [removeEncryptedFolders, deletePrivateKey, deletePublicKey]
			.map((mock) => vi.mocked(mock).mock.invocationCallOrder[0])
		expect(order).toEqual([...order].sort((a, b) => a - b))
		expect(showSuccess).toHaveBeenCalledWith('End-to-end encryption keys reset')
	})

	test('treats a 404 as already deleted and still finishes the reset', async () => {
		vi.mocked(deletePrivateKey).mockRejectedValue({ isAxiosError: true, response: { status: 404 } })
		const reset = await mountAndGetResetCallback()

		await reset()

		expect(deletePublicKey).toHaveBeenCalledWith(client)
		expect(showSuccess).toHaveBeenCalledWith('End-to-end encryption keys reset')
	})

	test('shows an error and stops when a request fails for another reason', async () => {
		vi.mocked(deletePrivateKey).mockRejectedValue({ isAxiosError: true, response: { status: 500 } })
		const reset = await mountAndGetResetCallback()

		await reset()

		expect(deletePublicKey).not.toHaveBeenCalled()
		expect(showError).toHaveBeenCalledWith('Unable to reset end-to-end encryption')
		expect(showSuccess).not.toHaveBeenCalled()
	})

	test('a cancelled password confirmation aborts without deleting anything', async () => {
		vi.mocked(withStrictPasswordConfirmation).mockRejectedValue(new PasswordConfirmationCancelledError())
		const reset = await mountAndGetResetCallback()

		await reset()

		expect(removeEncryptedFolders).not.toHaveBeenCalled()
		expect(deletePrivateKey).not.toHaveBeenCalled()
		expect(deletePublicKey).not.toHaveBeenCalled()
		expect(showError).not.toHaveBeenCalled()
		expect(showSuccess).not.toHaveBeenCalled()
	})
})
