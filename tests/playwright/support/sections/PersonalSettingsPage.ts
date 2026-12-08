/*!
 * SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import type { Locator, Page } from '@playwright/test'

import { expect } from '@playwright/test'
import { BROWSER_E2EE_CONFIG_ENDPOINT, DEBUG_TOOLS_CONFIG_ENDPOINT } from '../utils/config.ts'
import { SectionPasswordConfirmationDialog } from './SectionPasswordConfirmationDialog.ts'

export class PersonalSettingsPage {
	public readonly URL = 'settings/user/security'

	public readonly sectionLocator: Locator
	public readonly sectionHeaderLocator: Locator
	public readonly buttonResetE2ee: Locator
	public readonly switchEnableBrowserE2ee: Locator
	public readonly switchEnableDebugTools: Locator
	public readonly dialogBrowserE2eeWarning: Locator
	public readonly dialogResetWarning: Locator
	public readonly buttonConfirmAndReset: Locator
	public readonly dialogConfirmReset: Locator
	public readonly buttonResetKeys: Locator

	constructor(public readonly page: Page) {
		this.sectionHeaderLocator = page.getByRole('heading', { name: 'End-to-end encryption' })
		this.sectionLocator = page.locator('div.settings-section')
			.filter({ has: this.sectionHeaderLocator })

		// anchored so the "Confirm and reset …" button in the warning dialog does not also match
		this.buttonResetE2ee = this.sectionLocator.getByRole('button', { name: /^Reset end-to-end encryption$/i })
		this.switchEnableBrowserE2ee = this.sectionLocator.getByRole('switch', { name: /End-to-end encryption in the browser/i })
		this.switchEnableDebugTools = this.sectionLocator.getByRole('switch', { name: 'Enable debugging tools for encrypted folders' })
		this.dialogBrowserE2eeWarning = page.getByRole('dialog', { name: 'Enabling E2EE in the browser can weaken security' })
		this.dialogResetWarning = page.getByRole('dialog', { name: /Please read carefully before resetting/ })
		this.buttonConfirmAndReset = this.dialogResetWarning.getByRole('button', { name: 'Confirm and reset end-to-end encryption' })
		this.dialogConfirmReset = page.getByRole('dialog', { name: 'Confirm resetting keys' })
		this.buttonResetKeys = this.dialogConfirmReset.getByRole('button', { name: 'Reset keys' })
	}

	/**
	 * Open the security settings and wait for this app's section to be mounted.
	 *
	 * The section is rendered by Vue well after `goto` resolved, so returning
	 * early would let callers scroll to and click into an element that is not
	 * there yet.
	 */
	public async openSettingsPage(): Promise<void> {
		await this.page.goto(this.URL)
		await expect(this.sectionHeaderLocator).toBeVisible()
		await this.sectionLocator.scrollIntoViewIfNeeded()
	}

	/** Enable browser based end-to-end encryption through the UI. */
	public async enableBrowserE2ee(): Promise<void> {
		await this.toggleBrowserE2ee(true)
	}

	/** Disable browser based end-to-end encryption through the UI. */
	public async disableBrowserE2ee(): Promise<void> {
		await this.toggleBrowserE2ee(false)
	}

	/**
	 * Enable or disable the debugging tools through the switch and wait for the
	 * server to acknowledge it.
	 *
	 * @param enabled - Whether the debugging tools should be enabled
	 */
	public async setDebugToolsEnabled(enabled: boolean): Promise<void> {
		await expect(this.switchEnableDebugTools).toBeChecked({ checked: !enabled })

		const saved = this.page.waitForResponse((response) => response.request().method() === 'PUT'
			&& response.url().endsWith(DEBUG_TOOLS_CONFIG_ENDPOINT))
		// toggled from the keyboard as the input is visually hidden, see `toggleSwitch`
		await this.switchEnableDebugTools.press(' ')

		expect((await saved).status()).toBe(200)
		await expect(this.switchEnableDebugTools).toBeChecked({ checked: enabled })
	}

	/**
	 * Open the reset warning dialog by clicking the reset button.
	 */
	public async openResetWarning(): Promise<void> {
		await expect(this.buttonResetE2ee).toBeEnabled()
		await this.buttonResetE2ee.click()
		await expect(this.dialogResetWarning).toBeVisible()
	}

	/**
	 * Confirm the reset in the confirmation dialog and return the password
	 * confirmation dialog that follows, so the caller can confirm or cancel it.
	 */
	public async startReset(): Promise<SectionPasswordConfirmationDialog> {
		await expect(this.buttonConfirmAndReset).toBeVisible()
		await this.buttonConfirmAndReset.click()
		await expect(this.dialogConfirmReset).toBeVisible()
		await this.buttonResetKeys.click()

		const passwordDialog = new SectionPasswordConfirmationDialog(this.page)
		await expect(passwordDialog.dialogLocator).toBeVisible()
		return passwordDialog
	}

	/**
	 * Flip the switch and wait for the server to acknowledge it.
	 *
	 * The component only updates its model once the request resolved, so without
	 * waiting for the response every following state assertion races it. The
	 * status is asserted too: a rejected request would otherwise be
	 * indistinguishable from a setting that simply did not stick.
	 */
	private async toggleBrowserE2ee(enabled: boolean): Promise<void> {
		await expect(this.switchEnableBrowserE2ee).toBeChecked({ checked: !enabled })

		const saved = this.page.waitForResponse((response) => response.request().method() === 'PUT'
			&& response.url().endsWith(BROWSER_E2EE_CONFIG_ENDPOINT))
		// toggled from the keyboard as the input is visually hidden, see `setDebugToolsEnabled`
		await this.switchEnableBrowserE2ee.press(' ')
		// enabling asks for confirmation first, disabling saves right away
		if (enabled) {
			await this.dialogBrowserE2eeWarning.getByRole('button', { name: 'Enable' }).click()
		}

		expect((await saved).status()).toBe(200)
		await expect(this.switchEnableBrowserE2ee).toBeChecked({ checked: enabled })
	}
}
