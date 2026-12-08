<!--
	- SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
	- SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { InvalidFilenameError } from '@nextcloud/files'

import { InvalidFilenameErrorReason, validateFilename } from '@nextcloud/files'
import { t } from '@nextcloud/l10n'
import { computed, ref } from 'vue'
import NcDialog from '@nextcloud/vue/components/NcDialog'
import NcInputField from '@nextcloud/vue/components/NcInputField'

const props = defineProps<{
	/** The current name */
	name: string
	/** Names of the other entries of the folder */
	existingNames: string[]
}>()

const emit = defineEmits<{
	close: [newName?: string]
}>()

const newName = ref(props.name)

const helperText = computed(() => {
	const name = newName.value.trim()
	if (name.length === 0) {
		return t('end_to_end_encryption', 'Name cannot be empty')
	} else if (props.existingNames.includes(name)) {
		return t('end_to_end_encryption', 'A file or folder with this name already exists')
	}

	try {
		validateFilename(name)
	} catch (error) {
		const result = error as InvalidFilenameError
		if (result.reason === InvalidFilenameErrorReason.Character) {
			return t('end_to_end_encryption', '"{char}" is not allowed in names', { char: result.segment })
		} else if (result.reason === InvalidFilenameErrorReason.Extension) {
			return t('end_to_end_encryption', 'Name cannot end with "{extension}"', { extension: result.segment })
		}
		return t('end_to_end_encryption', 'Name is invalid')
	}
	return ''
})

const canRename = computed(() => helperText.value === '' && newName.value.trim() !== props.name)

const buttons = computed(() => [
	{
		label: t('end_to_end_encryption', 'Cancel'),
		callback: () => emit('close'),
	},
	{
		label: t('end_to_end_encryption', 'Rename'),
		type: 'submit',
		variant: 'primary',
		disabled: !canRename.value,
		callback: submit,
	} as const,
])

/**
 * Close the dialog with the new name
 */
function submit() {
	if (canRename.value) {
		emit('close', newName.value.trim())
	}
}
</script>

<template>
	<NcDialog
		:name="t('end_to_end_encryption', 'Rename')"
		:buttons
		isForm
		@submit="submit"
		@update:open="$event || emit('close')">
		<NcInputField
			v-model="newName"
			autofocus
			:error="helperText.length > 0"
			:helperText
			:label="t('end_to_end_encryption', 'Name')"
			maxLength="250"
			required />
	</NcDialog>
</template>
