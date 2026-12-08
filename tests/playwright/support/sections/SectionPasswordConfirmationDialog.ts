/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import type { Locator, Page } from '@playwright/test'

import { expect } from '@playwright/test'

/**
 * The password confirmation dialog rendered by @nextcloud/password-confirmation.
 */
export class SectionPasswordConfirmationDialog {
	public readonly dialogLocator: Locator
	public readonly inputPassword: Locator
	public readonly buttonConfirm: Locator
	public readonly buttonClose: Locator

	constructor(public readonly page: Page) {
		this.dialogLocator = page.getByRole('dialog', { name: 'Authentication required' })
		// exact: the "Show password" toggle button also substring-matches "Password"
		this.inputPassword = this.dialogLocator.getByLabel('Password', { exact: true })
		this.buttonConfirm = this.dialogLocator.getByRole('button', { name: 'Confirm' })
		this.buttonClose = this.dialogLocator.getByRole('button', { name: 'Close' })
	}

	/**
	 * Enter the password and confirm, waiting for the dialog to close.
	 *
	 * @param password - The user's password
	 */
	public async confirmPassword(password: string): Promise<void> {
		await expect(this.dialogLocator).toBeVisible()
		await this.inputPassword.fill(password)
		await this.buttonConfirm.click()
		await expect(this.dialogLocator).toBeHidden()
	}

	/**
	 * Close the dialog without confirming, i.e. the user aborts the action.
	 */
	public async cancel(): Promise<void> {
		await expect(this.dialogLocator).toBeVisible()
		await this.buttonClose.click()
		await expect(this.dialogLocator).toBeHidden()
	}
}
