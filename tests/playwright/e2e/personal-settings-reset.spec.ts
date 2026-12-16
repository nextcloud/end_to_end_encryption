/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Page } from '@playwright/test'

import { expect, mergeTests } from '@playwright/test'
import { test as settingsTest } from '../support/fixtures/personal-settings.ts'
import { test as randomUserTest } from '../support/fixtures/random-user.ts'
import { FilesAppPage } from '../support/sections/FilesAppPage.ts'
import { setBrowserE2eeEnabled } from '../support/utils/config.ts'

const test = mergeTests(randomUserTest, settingsTest)

const E2EE_API = '/apps/end_to_end_encryption/api/v2/'
const PASSWORD_CONFIRM_ENDPOINT = '/login/confirm'
// the three resources the reset deletes - other E2EE API calls (e.g. the
// lock/unlock of folder setup) must not be counted as reset deletions
const RESET_ENDPOINTS = ['encrypted-files', 'private-key', 'public-key']

/**
 * Collect the password confirmations and E2EE API deletions the page performs,
 * so tests can assert how often the user was prompted and what was deleted.
 */
function trackRequests(page: Page): { confirmations: string[], deletions: string[] } {
	const confirmations: string[] = []
	const deletions: string[] = []
	page.on('request', (request) => {
		const url = request.url()
		if (request.method() === 'POST' && url.includes(PASSWORD_CONFIRM_ENDPOINT)) {
			confirmations.push(url)
		}
		if (request.method() === 'DELETE' && RESET_ENDPOINTS.some((endpoint) => url.includes(E2EE_API + endpoint))) {
			deletions.push(new URL(url).pathname)
		}
	})
	return { confirmations, deletions }
}

/**
 * Generate an E2EE key pair for the logged-in user by creating an encrypted
 * folder through the files app. Costs an RSA key generation plus PBKDF2, so
 * each test pays it once for its own random user.
 */
async function setupE2eeKeys(page: Page): Promise<void> {
	// set through the config API before the files app is opened: it is read
	// from initial state on page load
	await setBrowserE2eeEnabled(page.request, true)

	const filesApp = new FilesAppPage(page)
	await filesApp.openFilesApp()
	const newMenu = await filesApp.openNewMenu()
	const dialog = await newMenu.createNewE2eeFolder()
	await dialog.setupEncryption()
	await expect(dialog.codeRecoveryPhrase).toBeVisible()
	await dialog.continueAfterCountdown()
	await dialog.createFolder('test-folder')
	await expect(filesApp.getFileOrFolder('test-folder')).toBeVisible()
}

test('Reset asks for the password once and deletes folders before the keys', async ({ page, user, personalSettings }) => {
	const { confirmations, deletions } = trackRequests(page)

	await setupE2eeKeys(page)
	await personalSettings.openSettingsPage()
	await expect(personalSettings.buttonResetE2ee).toBeEnabled()

	await personalSettings.openResetWarning()
	const passwordDialog = await personalSettings.startReset()
	await passwordDialog.confirmPassword(user.password)

	// a single confirmation for the whole reset, not one prompt per request
	await expect.poll(() => confirmations.length, 'the password was confirmed exactly once').toBe(1)
	// all three deletions, folders first and keys last so a failure stays retryable
	await expect.poll(() => deletions.length, 'all reset requests were sent').toBe(3)
	expect(deletions.map((path) => path.slice(path.indexOf(E2EE_API) + E2EE_API.length)))
		.toEqual(['encrypted-files', 'private-key', 'public-key'])
	// no second password prompt appeared
	await expect(passwordDialog.dialogLocator).toHaveCount(0)

	// the requests were only observed as sent: reloading before the page reports
	// the reset as done would abort the last deletion and leave a key behind
	await expect(personalSettings.buttonResetE2ee).toBeDisabled()

	// with no keys left the reset is disabled again after a reload
	await personalSettings.openSettingsPage()
	await expect(personalSettings.buttonResetE2ee).toBeDisabled()
})

test('Reset recovers an account that is half-reset (only the public key left)', async ({ page, user, personalSettings }) => {
	await setupE2eeKeys(page)

	// simulate the #2305 leftover: the private key is already gone
	const auth = Buffer.from(`${user.userId}:${user.password}`).toString('base64')
	// leading slash: the OCS API lives at the webroot, not under /index.php/
	const response = await page.request.delete(`/ocs/v2.php${E2EE_API}private-key`, {
		headers: { Authorization: `Basic ${auth}`, 'OCS-APIRequest': 'true' },
	})
	expect(response.status()).toBe(200)

	const { confirmations, deletions } = trackRequests(page)

	await personalSettings.openSettingsPage()
	// the reset is offered even though only one key is left
	await expect(personalSettings.buttonResetE2ee).toBeEnabled()

	await personalSettings.openResetWarning()
	const passwordDialog = await personalSettings.startReset()
	await passwordDialog.confirmPassword(user.password)

	// the 404 for the already-deleted private key must not abort the chain:
	// all three requests are sent, including the public key deletion
	await expect.poll(() => confirmations.length, 'the password was confirmed exactly once').toBe(1)
	await expect.poll(() => deletions.length, 'all reset requests were sent').toBe(3)
	expect(deletions.map((path) => path.slice(path.indexOf(E2EE_API) + E2EE_API.length)))
		.toEqual(['encrypted-files', 'private-key', 'public-key'])

	// wait for the last deletion to finish before reloading, see above
	await expect(personalSettings.buttonResetE2ee).toBeDisabled()

	// the recovery actually completed: no keys left, reset disabled again
	await personalSettings.openSettingsPage()
	await expect(personalSettings.buttonResetE2ee).toBeDisabled()
})

test('Cancelling the password prompt aborts the reset without deleting anything', async ({ page, personalSettings }) => {
	const { confirmations, deletions } = trackRequests(page)

	await setupE2eeKeys(page)
	await personalSettings.openSettingsPage()
	await expect(personalSettings.buttonResetE2ee).toBeEnabled()

	await personalSettings.openResetWarning()
	const passwordDialog = await personalSettings.startReset()
	await passwordDialog.cancel()

	// the reset flow is finished (warning dialog closed again) …
	await expect(personalSettings.dialogResetWarning).toBeHidden()
	await expect(personalSettings.buttonResetE2ee).toBeEnabled()
	// … but the password was never validated and nothing was deleted, so the
	// account is not left half-reset
	expect(confirmations).toHaveLength(0)
	expect(deletions).toHaveLength(0)

	// the reset is still possible after a reload
	await personalSettings.openSettingsPage()
	await expect(personalSettings.buttonResetE2ee).toBeEnabled()
})
