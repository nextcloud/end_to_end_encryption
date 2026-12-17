/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { RootMetadata } from '../../models/RootMetadata.ts'
import type * as Sharing from '../../services/sharing.ts'

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import FilesSharingSidebarSectionPublicLinksEntry from './FilesSharingSidebarSectionPublicLinksEntry.vue'
import { deleteShareWithMetadataUser } from '../../services/sharing.ts'

vi.mock('@nextcloud/axios', () => ({ default: { delete: vi.fn() } }))
vi.mock('../../services/sharing.ts', () => ({
	getShareUrl: (share: Sharing.IShare) => share.url,
	deleteShareWithMetadataUser: vi.fn(),
}))

const share = { id: 7, token: 'abc', share_with: '', share_with_displayname: '', url: 'https://cloud.example.com/s/abc' }

beforeEach(() => {
	vi.clearAllMocks()
})

describe('FilesSharingSidebarSectionPublicLinksEntry', () => {
	test('removes a share with read access from the metadata', async () => {
		const metadata = { getUsers: () => ['admin', 's:abc'] } as unknown as RootMetadata
		const wrapper = mount(FilesSharingSidebarSectionPublicLinksEntry, { props: { share, metadata } })

		await wrapper.get('button[aria-label="Delete file drop"]').trigger('click')
		await vi.waitFor(() => expect(wrapper.emitted('delete')).toHaveLength(1))

		expect(deleteShareWithMetadataUser).toHaveBeenCalledExactlyOnceWith(7, metadata, 's:abc')
		expect(axios.delete).not.toHaveBeenCalled()
	})

	test('only deletes an upload only share', async () => {
		const metadata = { getUsers: () => ['admin'] } as unknown as RootMetadata
		const wrapper = mount(FilesSharingSidebarSectionPublicLinksEntry, { props: { share, metadata } })

		await wrapper.get('button[aria-label="Delete file drop"]').trigger('click')
		await vi.waitFor(() => expect(wrapper.emitted('delete')).toHaveLength(1))

		expect(axios.delete).toHaveBeenCalledOnce()
		expect(deleteShareWithMetadataUser).not.toHaveBeenCalled()
	})
})
