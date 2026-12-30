/*
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import SettingsAdmin from './SettingsAdmin.vue'

const getMock = vi.fn().mockResolvedValue({
	data: { ocs: { data: { groups: [] } } },
})

vi.mock('@nextcloud/axios', () => ({
	default: {
		get: (...args: unknown[]) => getMock(...args),
	},
}))

vi.mock('@nextcloud/router', () => ({
	generateOcsUrl: (path: string) => `/ocs/${path}`,
}))

vi.mock('@nextcloud/initial-state', () => ({
	loadState: (app: string, key: string, fallback: unknown) => {
		if (key === 'allowed_groups') {
			return []
		}
		return fallback
	},
}))

describe('SettingsAdmin', () => {
	beforeEach(() => {
		getMock.mockClear()
	})

	test('re-queries the server with the search term when typing in the group select', async () => {
		const wrapper = mount(SettingsAdmin)
		// the initial unfiltered fetch on mount
		await vi.waitFor(() => expect(getMock).toHaveBeenCalledTimes(1))
		expect(getMock.mock.calls[0][1].params.search).toBeUndefined()

		const input = wrapper.find('.nc-select input')
		expect(input.exists()).toBe(true)
		await input.setValue('adm')
		await input.trigger('input')

		// the search is debounced by 500ms
		await vi.waitFor(() => {
			expect(getMock.mock.calls.length).toBeGreaterThan(1)
		}, { timeout: 2000 })
		const lastCall = getMock.mock.calls.at(-1)
		expect(lastCall[1].params.search).toBe('adm')
	})
})
