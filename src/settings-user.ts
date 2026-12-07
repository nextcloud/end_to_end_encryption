/**
 * SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* eslint-disable perfectionist/sort-imports -- the polyfill must be evaluated before tsyringe (@peculiar/x509) */
import 'core-js/proposals/reflect-metadata.js'

import { createApp } from 'vue'
import SettingsUser from './views/SettingsUser.vue'

const app = createApp(SettingsUser)
app.mount('#security-end-to-end')
