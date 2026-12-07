/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { INode } from '@nextcloud/files'
import type { Metadata } from '../models/Metadata.ts'

import { showError } from '@nextcloud/dialogs'
import { emit } from '@nextcloud/event-bus'
import { NodeStatus } from '@nextcloud/files'
import { t } from '@nextcloud/l10n'
import { spawnDialog } from '@nextcloud/vue/functions/dialog'
import stringify from 'safe-stable-stringify'
import { defineAsyncComponent } from 'vue'
import * as keyStore from '../store/keys.ts'
import * as metadataStore from '../store/metadata.ts'
import * as api from './api.ts'
import logger from './logger.ts'
import { queueMetadataUpdate } from './metadataQueue.ts'

const RenameDialog = defineAsyncComponent(() => import('../components/RenameDialog.vue'))

/**
 * Rename an entry of an end-to-end encrypted folder.
 * Only the name stored in the folder metadata changes, the entry keeps its uuid on the server.
 *
 * @param folderPath - Path of the encrypted folder containing the entry
 * @param uuid - The uuid of the entry
 * @param newName - The new name of the entry
 */
export function renameInMetadata(folderPath: string, uuid: string, newName: string): Promise<void> {
	return queueMetadataUpdate(folderPath, async () => {
		const { id, metadata } = await metadataStore.getMetadata(folderPath)
		const oldName = metadata.getByUuid(uuid)?.filename
		metadata.rename(uuid, newName)
		let isStored = false
		try {
			const lockToken = await api.lockFolder(id, metadata.counter)
			try {
				const rawMetadata = await metadata.export(await keyStore.getCertificate())
				await api.updateMetadata(id, stringify(rawMetadata.metadata), lockToken, rawMetadata.signature)
				isStored = true
			} finally {
				await api.unlockFolder(id, lockToken)
			}
		} catch (error) {
			if (isStored) {
				throw error
			}

			// keep the browser in sync with the metadata stored on the server
			metadata.rollback()
			if (oldName !== undefined && metadata.getByUuid(uuid)?.filename !== oldName) {
				// the export already committed the new name, so the rollback kept it
				metadata.rename(uuid, oldName)
			}
			throw error
		}
	})
}

/**
 * Ask the user for a new name of a node located in an end-to-end encrypted folder and rename it.
 *
 * The real name of such a node only exists in the metadata of its folder,
 * so the files app's own renaming (a MOVE of the node) cannot be used.
 *
 * @param node - The node to rename
 * @return False if the node is not an entry of an end-to-end encrypted folder
 */
export async function renameEncryptedNode(node: INode): Promise<boolean> {
	let metadata: Metadata
	try {
		({ metadata } = await metadataStore.getMetadata(node.dirname))
	} catch {
		// the parent is not encrypted, so this is an e2ee root whose name is not encrypted
		return false
	}

	if (!metadata.hasUuid(node.basename)) {
		return false
	}

	const oldName = node.displayname
	const newName = await spawnDialog(RenameDialog, {
		name: oldName,
		existingNames: metadata.listContents().filter((name) => name !== oldName),
	})
	if (!newName || newName === oldName) {
		return true
	}

	node.status = NodeStatus.LOADING
	try {
		await renameInMetadata(node.dirname, node.basename, newName)
		node.displayname = newName
		emit('files:node:updated', node)
		emit('files:node:renamed', node)
	} catch (error) {
		logger.error('Could not rename end-to-end encrypted node', { error, node })
		showError(t('end_to_end_encryption', 'Could not rename "{name}"', { name: oldName }))
	} finally {
		node.status = undefined
	}
	return true
}
