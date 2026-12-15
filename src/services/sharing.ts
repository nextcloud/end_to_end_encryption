/*!
 * SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { OCSResponse } from '@nextcloud/typings/ocs'
import type { RootMetadata } from '../models/RootMetadata.ts'

import axios from '@nextcloud/axios'
import { Permission } from '@nextcloud/files'
import { generateOcsUrl, generateUrl, getBaseUrl } from '@nextcloud/router'
import { ShareType } from '@nextcloud/sharing'
import stringify from 'safe-stable-stringify'
import * as keyStore from '../store/keys.ts'
import * as metadataStore from '../store/metadata.ts'
import * as api from './api.ts'
import { initializeEncryption } from './encryptionService.ts'
import { reencryptSubfolders } from './metadata.ts'

export interface IShare extends Record<string, string | number> {
	id: number | string
	share_with: string
	share_with_displayname: string
}

export interface IFileDropShareOptions {
	/** Email address to share with, creates an email share instead of a link share */
	email?: string
	/** Password required to access the share */
	password?: string
	/** Note shown to the recipient */
	note?: string
}

/**
 * Get the public URL of a link or email share.
 * The API only includes the URL for link shares, so it is built from the token otherwise.
 *
 * @param share - The share
 */
export function getShareUrl(share: IShare): string {
	return (share.url as string | undefined) ?? generateUrl('/s/{token}', { token: share.token }, { baseURL: getBaseUrl() })
}

/**
 * Create a new file drop
 *
 * @param path - Path of the root encrypted folder
 * @param options - Optional share settings
 */
export async function createFileDropShare(path: string, options: IFileDropShareOptions = {}) {
	return await createShare(path, Permission.CREATE, options)
}

/**
 * Create a new public link share with encryption
 *
 * @param path - Path of the root encrypted folder to share
 * @param metadata - The root metadata
 * @param readonly - If the share should only have read permissions
 * @param email - Email address to share with, creates an email share instead of a link share
 */
export async function createPublicLinkShare(path: string, metadata: RootMetadata, readonly: boolean = false, email?: string) {
	const share = await createShare(path, readonly ? Permission.READ : (Permission.READ | Permission.UPDATE | Permission.CREATE), { email })
	const keyData = await initializeEncryption(share.token as string)
	await metadata.addUser(`s:${share.token}`, keyData.publicKeyCertificate)

	return {
		...keyData,
		share,
	}
}

/**
 * Delete a share and remove its user from the folder metadata.
 * The metadata is re-encrypted with a new key, so the share loses access to new content.
 *
 * @param shareId - The ID of the share
 * @param metadata - The root metadata of the shared folder
 * @param userId - The metadata user of the share, `s:<token>` for link and email shares
 */
export async function deleteShareWithMetadataUser(shareId: number | string, metadata: RootMetadata, userId: string) {
	const { id } = metadataStore.getRootFolder(metadata)
	const token = await api.lockFolder(id, metadata.counter + 1)
	try {
		const subfolders = await metadataStore.loadAllSubfolders(metadata)
		await axios.delete(generateOcsUrl('/apps/files_sharing/api/v1/shares/{shareId}', { shareId }))
		await metadata.removeUser(userId)
		const { metadata: rawMetadata, signature } = await metadata.export(await keyStore.getCertificate())
		await api.updateMetadata(id, stringify(rawMetadata), token, signature)
		await reencryptSubfolders(subfolders, metadata.key, await keyStore.getCertificate(), token)
	} finally {
		await api.unlockFolder(id, token)
	}
}

/**
 * Create a new link share, or an email share if an email address is given
 *
 * @param path - The path to share
 * @param permissions - The permissions for the share
 * @param options - Optional share settings
 */
async function createShare(path: string, permissions: number, options: IFileDropShareOptions = {}) {
	const { data } = await axios.post<OCSResponse<IShare>>(
		generateOcsUrl('/apps/files_sharing/api/v1/shares'),
		{
			path: decodeURI(path),
			permissions,
			shareType: options.email ? ShareType.Email : ShareType.Link,
			shareWith: options.email || undefined,
			password: options.password || undefined,
			note: options.note || undefined,
		},
	)
	return data.ocs.data
}
