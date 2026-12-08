/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect } from '@playwright/test'
import { test } from '../support/fixtures/encrypted-folder.ts'
import { createFolderInEncryptedFolder, uploadFileToEncryptedFolder, withEncryptedFolderUpdate } from '../support/utils/e2ee.ts'
import { disableDefaultHomeContents } from '../support/utils/occ.ts'

/**
 * The nodes of an encrypted folder are stored under a uuid on the server and
 * their real name only exists in the metadata of the folder, so renaming them
 * has to change the metadata instead of moving the node.
 */
test.describe('renaming within encrypted folders', () => {
	test.beforeAll(disableDefaultHomeContents)

	test('rename a file', async ({ filesApp, page, mnemonic, encryptedFolder }) => {
		await uploadFileToEncryptedFolder(page, filesApp, 'original.txt')

		const dialog = await filesApp.openRenameDialog('original.txt')
		// the real name is shown, not the uuid the file is stored as
		await expect(dialog.inputName).toHaveValue('original.txt')
		await withEncryptedFolderUpdate(page, () => dialog.rename('renamed.txt'))

		await expect(dialog.dialogLocator).toBeHidden()
		await expect(filesApp.getFileOrFolder('renamed.txt')).toBeVisible()
		await expect(filesApp.getFileOrFolder('original.txt')).toHaveCount(0)
		await expect(page.getByText(/Could not rename/)).toHaveCount(0)

		// the node is still usable, so it can be renamed again without reloading
		const secondDialog = await filesApp.openRenameDialog('renamed.txt')
		await expect(secondDialog.inputName).toHaveValue('renamed.txt')
		await withEncryptedFolderUpdate(page, () => secondDialog.rename('renamed-again.md'))
		await expect(filesApp.getFileOrFolder('renamed-again.md')).toBeVisible()

		// the new name is stored in the metadata on the server
		await filesApp.reopenEncryptedFolder(encryptedFolder, mnemonic)
		await expect(filesApp.getFileOrFolder('renamed-again.md')).toBeVisible()
		await expect(filesApp.getFileOrFolder('renamed.txt')).toHaveCount(0)
		await expect(filesApp.getFileOrFolder('original.txt')).toHaveCount(0)
	})

	test('rename a folder', async ({ filesApp, page, mnemonic, encryptedFolder }) => {
		await createFolderInEncryptedFolder(page, filesApp, 'original-folder')
		await filesApp.openFolder('original-folder')
		await uploadFileToEncryptedFolder(page, filesApp, 'nested.txt')
		await filesApp.reopenEncryptedFolder(encryptedFolder, mnemonic)

		const dialog = await filesApp.openRenameDialog('original-folder')
		await expect(dialog.inputName).toHaveValue('original-folder')
		await withEncryptedFolderUpdate(page, () => dialog.rename('renamed-folder'))

		await expect(filesApp.getFileOrFolder('renamed-folder')).toBeVisible()
		await expect(filesApp.getFileOrFolder('original-folder')).toHaveCount(0)

		await filesApp.reopenEncryptedFolder(encryptedFolder, mnemonic)
		await expect(filesApp.getFileOrFolder('original-folder')).toHaveCount(0)
		// the contents of the folder are still accessible under its new name
		await filesApp.openFolder('renamed-folder')
		await expect(filesApp.getFileOrFolder('nested.txt')).toBeVisible()
	})

	test('cannot rename to the name of another entry', async ({ filesApp, page, mnemonic, encryptedFolder }) => {
		await uploadFileToEncryptedFolder(page, filesApp, 'first.txt')
		await uploadFileToEncryptedFolder(page, filesApp, 'second.txt')

		const dialog = await filesApp.openRenameDialog('first.txt')
		await dialog.inputName.fill('second.txt')

		await expect(dialog.dialogLocator.getByText('A file or folder with this name already exists')).toBeVisible()
		await expect(dialog.buttonRename).toBeDisabled()

		await dialog.buttonCancel.click()
		await expect(dialog.dialogLocator).toBeHidden()

		// nothing was renamed in the metadata either
		await filesApp.reopenEncryptedFolder(encryptedFolder, mnemonic)
		await expect(filesApp.getFileOrFolder('first.txt')).toBeVisible()
		await expect(filesApp.getFileOrFolder('second.txt')).toBeVisible()
	})
})
