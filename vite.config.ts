/**
 * SPDX-FileCopyrightText: 2024 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { createAppConfig } from '@nextcloud/vite-config'
import { join } from 'node:path'
import { viteStaticCopy } from 'vite-plugin-static-copy'

export default createAppConfig({
	files: join(import.meta.dirname, 'src', 'main-files.ts'),
	filedrop: join(import.meta.dirname, 'src', 'main-filedrop.ts'),
	'settings-admin': join(import.meta.dirname, 'src', 'settings-admin.ts'),
	'settings-personal': join(import.meta.dirname, 'src', 'settings-user.ts'),
}, {
	extractLicenseInformation: {
		includeSourceMaps: true,
	},
	// The files entry is loaded on every Files page, so only code needed by all entries
	// goes into one shared chunk, everything else is split by the entries using it.
	codeSplitting: {
		groups: [
			{ name: 'shared', minShareCount: 4 },
			{ name: 'common', entriesAware: true },
		],
	},
	config: {
		plugins: [
			viteStaticCopy({
				targets: [{
					src: join(import.meta.dirname, 'src', 'public-share.css'),
					dest: 'css',
					rename: { stripBase: true },
				}],
			}),
		],
	},
})
