/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import type { Locator, Page } from '@playwright/test'

/**
 * The dialog for renaming a file or folder within an encrypted folder.
 */
export class SectionRenameDialog {
	public readonly dialogLocator: Locator
	public readonly inputName: Locator
	public readonly buttonRename: Locator
	public readonly buttonCancel: Locator

	constructor(public readonly page: Page) {
		this.dialogLocator = page.getByRole('dialog', { name: 'Rename' })
		this.inputName = this.dialogLocator.getByRole('textbox', { name: 'Name' })
		this.buttonRename = this.dialogLocator.getByRole('button', { name: 'Rename' })
		this.buttonCancel = this.dialogLocator.getByRole('button', { name: 'Cancel' })
	}

	/**
	 * Enter the new name and confirm it.
	 *
	 * @param name - The new name
	 */
	public async rename(name: string): Promise<void> {
		await this.inputName.fill(name)
		await this.buttonRename.click()
	}
}
