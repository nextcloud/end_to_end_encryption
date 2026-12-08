<!--
  - SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
  -->

<script setup lang="ts">
import { mdiRefresh } from '@mdi/js'
import axios, { isAxiosError } from '@nextcloud/axios'
import { getCapabilities } from '@nextcloud/capabilities'
import { DialogBuilder, showError, showSuccess } from '@nextcloud/dialogs'
import { loadState } from '@nextcloud/initial-state'
import { t } from '@nextcloud/l10n'
import { PasswordConfirmationCancelledError, withStrictPasswordConfirmation } from '@nextcloud/password-confirmation'
import { generateUrl } from '@nextcloud/router'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcDialog from '@nextcloud/vue/components/NcDialog'
import NcFormBox from '@nextcloud/vue/components/NcFormBox'
import NcFormBoxButton from '@nextcloud/vue/components/NcFormBoxButton'
import NcFormBoxSwitch from '@nextcloud/vue/components/NcFormBoxSwitch'
import NcIconSvgWrapper from '@nextcloud/vue/components/NcIconSvgWrapper'
import NcNoteCard from '@nextcloud/vue/components/NcNoteCard'
import NcSettingsSection from '@nextcloud/vue/components/NcSettingsSection'
import { deletePrivateKey, deletePublicKey, removeEncryptedFolders } from '../services/api.ts'
import logger from '../services/logger.ts'

const supportsE2EEInBrowser = typeof window.crypto !== 'undefined' && typeof window.crypto.subtle !== 'undefined'
const hasKey = ref(loadState('end_to_end_encryption', 'hasKey'))
// A partially reset account (only one of the two keys left) must still be able to reset again
const canResetE2ee = ref(loadState('end_to_end_encryption', 'canResetE2ee', false))
const shouldDisplayWarning = ref(false)
const shouldDisplayBrowserE2eeWarning = ref(false)
const userConfig = ref(loadState('end_to_end_encryption', 'userConfig', { e2eeInBrowserEnabled: false, debug_tools_enabled: false }))
// Ahead of userConfig while the warning is open or a save is pending, so the switch never shows a state it is not in
const browserE2eeEnabled = ref(userConfig.value.e2eeInBrowserEnabled)
const browserE2eeSwitch = useTemplateRef('browserE2eeSwitch')
const debugToolsAllowed = loadState('end_to_end_encryption', 'debugToolsAllowed', false)
const debugToolsDescription = t('end_to_end_encryption', 'Adds a "Debug encryption" action to encrypted folders, which shows their metadata. Requires end-to-end encryption in the browser.')

const confirmationDialog = new DialogBuilder()
	.setName(t('end_to_end_encryption', 'Confirm resetting keys'))
	.setText(t('end_to_end_encryption', 'This is the final warning: Do you really want to reset your keys?'))
	.addButton({
		label: t('end_to_end_encryption', 'Cancel'),
		variant: 'tertiary',
		callback: cancelReset,
	})
	.addButton({
		label: t('end_to_end_encryption', 'Reset keys'),
		variant: 'error',
		callback: resetEncryption,
	})
	.build()

const settingsSectionDescription = computed(() => {
	if (hasKey.value) {
		return t(
			'end_to_end_encryption',
			'End-to-end encryption is currently enabled and correctly setup.',
		)
	} else {
		return t(
			'end_to_end_encryption',
			'End-to-end encryption is currently disabled. You can set it up with the {productName} clients.',
			{
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				productName: (getCapabilities() as any).theming?.productName ?? 'Nextcloud',
			},
		)
	}
})

/**
 * Shows the confirmation dialog
 */
async function showDialog() {
	await confirmationDialog.show()
}

/**
 * Close the reset warning without resetting
 */
function cancelReset() {
	shouldDisplayWarning.value = false
}

/**
 * Await a reset request, treating a 404 as success: a missing resource is
 * already deleted, which is the goal — e.g. when retrying the reset of a
 * half-reset account where one of the keys is already gone. The server answers
 * 404 for missing keys, and without this the chain would abort and leave the
 * remaining key stranded. Everything else rethrows.
 *
 * @param request - The request to await
 */
async function ignoreAlreadyDeleted(request: Promise<unknown>): Promise<void> {
	try {
		await request
	} catch (e) {
		if (isAxiosError(e) && e.response?.status === 404) {
			return
		}
		throw e
	}
}

/**
 * Reset the end-to-end encryption keys locally
 */
async function resetEncryption() {
	try {
		// Group all requests under a single password confirmation: the password is
		// validated once before anything is deleted, so closing the prompt aborts
		// the whole reset instead of leaving the account half-reset. Encrypted
		// folders are removed first and the keys last, so a failed request leaves
		// both keys in place and the reset stays retryable.
		await withStrictPasswordConfirmation(async (client) => {
			await ignoreAlreadyDeleted(removeEncryptedFolders(client))
			await ignoreAlreadyDeleted(deletePrivateKey(client))
			await ignoreAlreadyDeleted(deletePublicKey(client))
		}, {
			text: t('end_to_end_encryption', 'Reset your end-to-end encryption keys and delete all encrypted folders.'),
		})

		showSuccess(t('end_to_end_encryption', 'End-to-end encryption keys reset'))
		hasKey.value = false
		canResetE2ee.value = false
		// The reset row is disabled now, so focus would otherwise drop to the page
		await nextTick()
		browserE2eeSwitch.value?.$el.querySelector('input')?.focus()
	} catch (e) {
		// A cancelled confirmation is not an error, the reset simply did not start
		if (!(e instanceof PasswordConfirmationCancelledError)) {
			handleResponse({
				errorMessage: t(
					'end_to_end_encryption',
					'Unable to reset end-to-end encryption',
				),
				error: e,
			})
		}
	} finally {
		shouldDisplayWarning.value = false
	}
}

/**
 * Handles the response from the server
 *
 * @param status The status of the response
 * @param status.status - 'ok' if the request was successful
 * @param status.errorMessage - The error message to show if the request failed
 * @param status.error - The error object
 */
async function handleResponse(status: { status?: 'ok' | 'failure', errorMessage: string, error: unknown }) {
	if (status.status !== 'ok') {
		showError(status.errorMessage)
		logger.error(status.errorMessage, { error: status.error })
		return false
	}
	return true
}

/**
 * Sets a configuration value
 *
 * @param key - The configuration key
 * @param value - The configuration value
 */
async function setConfig(key: string, value: string | boolean) {
	await axios.put(generateUrl('apps/end_to_end_encryption/api/v1/config/{key}', { key }), {
		value: (typeof value === 'string') ? value : JSON.stringify(value),
	})
	userConfig.value[key] = value
}

/**
 * Ask for confirmation before enabling end-to-end encryption in the browser
 *
 * @param enabled - The new state of the switch
 */
function onBrowserE2eeToggle(enabled: boolean) {
	if (enabled) {
		browserE2eeEnabled.value = true
		shouldDisplayBrowserE2eeWarning.value = true
	} else {
		setBrowserE2eeEnabled(false)
	}
}

/**
 * Close the browser warning without enabling
 */
function cancelBrowserE2ee() {
	shouldDisplayBrowserE2eeWarning.value = false
	browserE2eeEnabled.value = false
}

/**
 * Enable end-to-end encryption in the browser after the warning was confirmed
 */
async function confirmBrowserE2ee() {
	shouldDisplayBrowserE2eeWarning.value = false
	await setBrowserE2eeEnabled(true)
}

/**
 * Enable or disable end-to-end encryption in the browser
 *
 * @param enabled - Whether end-to-end encryption in the browser is enabled
 */
async function setBrowserE2eeEnabled(enabled: boolean) {
	browserE2eeEnabled.value = enabled
	try {
		await setConfig('e2eeInBrowserEnabled', enabled)
	} catch (error) {
		browserE2eeEnabled.value = !enabled
		logger.error('Could not save the end-to-end encryption in the browser setting', { error })
		showError(t('end_to_end_encryption', 'Could not save the end-to-end encryption in the browser setting'))
	}
}

/**
 * Enable or disable the debugging tools
 *
 * @param enabled - Whether the debugging tools are enabled
 */
async function setDebugToolsEnabled(enabled: boolean) {
	try {
		await setConfig('debug_tools_enabled', enabled)
	} catch (error) {
		logger.error('Could not save the debugging tools setting', { error })
		showError(t('end_to_end_encryption', 'Could not save the debugging tools setting'))
	}
}
</script>

<template>
	<!-- Server settings column, so the section lines up with the others on the security page -->
	<div class="settings-column">
		<NcSettingsSection
			:name="t('end_to_end_encryption', 'End-to-end encryption')"
			:description="settingsSectionDescription">
			<NcNoteCard
				v-if="!supportsE2EEInBrowser"
				type="warning"
				:heading="t('end_to_end_encryption', 'End to end encryption not available')"
				:text="t('end_to_end_encryption', 'Either your browser does not support end-to-end encryption or you are using an insecure connection (HTTP). Please use a modern browser and ensure you are using HTTPS.')" />

			<NcFormBox>
				<NcFormBoxSwitch
					ref="browserE2eeSwitch"
					:modelValue="browserE2eeEnabled"
					:label="t('end_to_end_encryption', 'End-to-end encryption in the browser')"
					:description="t('end_to_end_encryption', 'Warning: Only enable this option if you trust the server')"
					:disabled="!supportsE2EEInBrowser"
					@update:modelValue="onBrowserE2eeToggle" />
				<NcFormBoxSwitch
					v-if="debugToolsAllowed"
					:modelValue="userConfig.debug_tools_enabled"
					:label="t('end_to_end_encryption', 'Enable debugging tools for encrypted folders')"
					:description="debugToolsDescription"
					@update:modelValue="setDebugToolsEnabled" />
				<NcFormBoxButton
					:label="t('end_to_end_encryption', 'Reset end-to-end encryption')"
					:variant="canResetE2ee ? 'error' : undefined"
					:disabled="!canResetE2ee"
					@click="shouldDisplayWarning = true">
					<template #icon>
						<NcIconSvgWrapper :path="mdiRefresh" />
					</template>
				</NcFormBoxButton>
			</NcFormBox>

			<NcDialog
				v-if="shouldDisplayBrowserE2eeWarning"
				:name="t('end_to_end_encryption', 'Enabling E2EE in the browser can weaken security')"
				@update:open="cancelBrowserE2ee">
				<p>{{ t('end_to_end_encryption', 'The server could serve malicious source code to extract the secret that protects your files.') }}</p>

				<template #actions>
					<NcButton variant="tertiary" @click="cancelBrowserE2ee">
						{{ t('end_to_end_encryption', 'Cancel') }}
					</NcButton>
					<NcButton variant="primary" @click="confirmBrowserE2ee">
						{{ t('end_to_end_encryption', 'Enable') }}
					</NcButton>
				</template>
			</NcDialog>

			<NcDialog
				v-if="shouldDisplayWarning"
				:name="t('end_to_end_encryption', 'Please read carefully before resetting your end-to-end encryption keys')"
				@update:open="cancelReset">
				<ul>
					<li>{{ t('end_to_end_encryption', 'Once your end-to-end encryption keys are reset, all files stored in your encrypted folder will be inaccessible.') }}</li>
					<li>{{ t('end_to_end_encryption', 'You should only reset your end-to-end encryption keys if you lost your secure key words (mnemonic).') }}</li>
					<li>{{ t('end_to_end_encryption', 'Check on all connected devices if you can retrieve your mnemonic.') }}</li>
					<li>{{ t('end_to_end_encryption', 'Any still connected device might cause problems after deleting the keys, so it is better to disconnect and reconnect the devices again.') }}</li>
					<li>{{ t('end_to_end_encryption', 'All existing encrypted files and folders will be deleted.') }}</li>
				</ul>

				<template #actions>
					<NcButton variant="tertiary" @click="cancelReset">
						{{ t('end_to_end_encryption', 'Cancel') }}
					</NcButton>
					<NcButton variant="error" @click="showDialog">
						{{ t('end_to_end_encryption', 'Confirm and reset end-to-end encryption') }}
					</NcButton>
				</template>
			</NcDialog>
		</NcSettingsSection>
	</div>
</template>

<style lang="scss" scoped>
li {
	list-style-type: initial;
	margin-inline-start: 1rem;
	padding: 0.25rem 0;
}
</style>
