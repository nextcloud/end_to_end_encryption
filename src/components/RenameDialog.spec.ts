/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { VueWrapper } from '@vue/test-utils'

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, test } from 'vitest'
import { defineComponent, h } from 'vue'
import RenameDialog from './RenameDialog.vue'

beforeAll(() => {
	// the filename validation reads the forbidden characters from the capabilities
	const capabilities = document.createElement('input')
	capabilities.type = 'hidden'
	capabilities.id = 'initial-state-core-capabilities'
	capabilities.value = btoa(JSON.stringify({ files: { forbidden_filename_characters: ['/', '\\'] } }))
	document.body.append(capabilities)
})

interface IButton {
	label: string
	disabled?: boolean
	callback: () => void
}

/** Renders the dialog in place instead of teleporting it */
const DialogStub = defineComponent({
	props: {
		name: { type: String, required: true },
		buttons: { type: Array<IButton>, default: () => [] },
	},
	emits: ['submit'],
	setup(props, { slots, emit }) {
		return () => h('form', {
			'aria-label': props.name,
			onSubmit: (event: Event) => {
				event.preventDefault()
				emit('submit', event)
			},
		}, [
			slots.default?.(),
			...props.buttons.map((button) => h('button', {
				type: 'button',
				disabled: button.disabled,
				onClick: button.callback,
			}, button.label)),
		])
	},
})

describe('RenameDialog', () => {
	test('shows the current name', () => {
		const wrapper = mountDialog()

		expect(input(wrapper).element.value).toBe('file.txt')
		expect(renameButton(wrapper).attributes('disabled')).toBeDefined()
	})

	test('closes with the new name', async () => {
		const wrapper = mountDialog()

		await input(wrapper).setValue(' renamed.txt ')
		expect(helperText(wrapper)).toBe('')
		await renameButton(wrapper).trigger('click')

		expect(wrapper.emitted('close')).toEqual([['renamed.txt']])
	})

	test('closes with the new name when the form is submitted', async () => {
		const wrapper = mountDialog()

		await input(wrapper).setValue('renamed.txt')
		await wrapper.find('form').trigger('submit')

		expect(wrapper.emitted('close')).toEqual([['renamed.txt']])
	})

	test('closes without a name when cancelled', async () => {
		const wrapper = mountDialog()

		await wrapper.findAll('button').find((button) => button.text() === 'Cancel')!.trigger('click')

		expect(wrapper.emitted('close')).toEqual([[]])
	})

	test.each([
		['', 'Name cannot be empty'],
		['Folder', 'A file or folder with this name already exists'],
		['a/b.txt', '"/" is not allowed in names'],
	])('does not allow "%s"', async (name, error) => {
		const wrapper = mountDialog()

		await input(wrapper).setValue(name)
		await wrapper.find('form').trigger('submit')

		expect(helperText(wrapper)).toBe(error)
		expect(renameButton(wrapper).attributes('disabled')).toBeDefined()
		expect(wrapper.emitted('close')).toBeUndefined()
	})
})

/**
 * Mount the dialog for a file next to a folder called "Folder"
 */
function mountDialog(): VueWrapper {
	return mount(RenameDialog, {
		props: {
			name: 'file.txt',
			existingNames: ['Folder'],
		},
		global: {
			stubs: { NcDialog: DialogStub },
		},
	})
}

/**
 * @param wrapper - The mounted dialog
 */
function input(wrapper: VueWrapper) {
	return wrapper.find<HTMLInputElement>('input')
}

/**
 * @param wrapper - The mounted dialog
 */
function renameButton(wrapper: VueWrapper) {
	return wrapper.findAll('button').find((button) => button.text() === 'Rename')!
}

/**
 * @param wrapper - The mounted dialog
 */
function helperText(wrapper: VueWrapper): string {
	const message = wrapper.find('.input-field__helper-text-message')
	return message.exists() ? message.text() : ''
}
