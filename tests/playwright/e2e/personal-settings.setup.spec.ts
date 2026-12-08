/*!
 * SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, mergeTests } from '@playwright/test'
import { test as settingsTest } from '../support/fixtures/personal-settings.ts'
import { test as randomUserTest } from '../support/fixtures/random-user.ts'

const test = mergeTests(randomUserTest, settingsTest)

test.beforeEach(async ({ personalSettings }) => {
	await personalSettings.openSettingsPage()
})

test('Can see personal settings page', async ({ personalSettings }) => {
	await expect(personalSettings.sectionLocator).toBeVisible()
	await expect(personalSettings.sectionHeaderLocator).toBeVisible()
	await expect(personalSettings.switchEnableBrowserE2ee).toBeEnabled()
	await expect(personalSettings.switchEnableBrowserE2ee).not.toBeChecked()

	await expect(personalSettings.buttonResetE2ee).toBeVisible()
	await expect(personalSettings.buttonResetE2ee).toBeDisabled()
})

test('Can enable browser based end-to-end encryption', async ({ page, personalSettings }) => {
	await expect(personalSettings.sectionLocator).toBeVisible()

	await personalSettings.enableBrowserE2ee()
	await expect(personalSettings.switchEnableBrowserE2ee).toBeChecked()

	// page reload preserves the settings
	await page.reload()
	await expect(personalSettings.switchEnableBrowserE2ee).toBeChecked()
})

test('Enabling browser based end-to-end encryption can be cancelled at the warning', async ({ personalSettings }) => {
	await personalSettings.switchEnableBrowserE2ee.press(' ')
	await expect(personalSettings.dialogBrowserE2eeWarning).toBeVisible()

	await personalSettings.dialogBrowserE2eeWarning.getByRole('button', { name: 'Cancel' }).click()
	await expect(personalSettings.dialogBrowserE2eeWarning).toBeHidden()
	await expect(personalSettings.switchEnableBrowserE2ee).not.toBeChecked()
})

test('Can disable browser based end-to-end encryption', async ({ page, personalSettings }) => {
	await personalSettings.enableBrowserE2ee()
	await expect(personalSettings.switchEnableBrowserE2ee).toBeChecked()

	await personalSettings.disableBrowserE2ee()
	await expect(personalSettings.switchEnableBrowserE2ee).not.toBeChecked()

	// page reload preserves the settings
	await page.reload()
	await expect(personalSettings.switchEnableBrowserE2ee).not.toBeChecked()
})

// Reset encryption is covered by personal-settings-reset.spec.ts
