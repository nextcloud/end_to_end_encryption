<!--
  - SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

# Changelog

<!-- All notable changes to this project will be documented in this file so they will be shown in the Nextcloud app store "changes"-section -->

## v2.7.0 - 2026-12-17
### Added
* feat(settings): show end-to-end encryption settings as form box rows \([\#2362](https://github.com/nextcloud/end_to_end_encryption/pull/2362)\)
* feat(audit): pass operation ids to the admin audit log \([\#2376](https://github.com/nextcloud/end_to_end_encryption/pull/2376)\)

### Fixed
* fix: state desktop client version \([\#2300](https://github.com/nextcloud/end_to_end_encryption/pull/2300)\)
* fix(l10n): spell product and proper names correctly \([\#2347](https://github.com/nextcloud/end_to_end_encryption/pull/2347)\)
* fix: inherit root metadata key for empty-users subfolders \([\#2312](https://github.com/nextcloud/end_to_end_encryption/pull/2312)\)
* fix: rename files and folders within encrypted folders \([\#2366](https://github.com/nextcloud/end_to_end_encryption/pull/2366)\)
* fix(settings): single password confirmation for the E2EE reset \([\#2374](https://github.com/nextcloud/end_to_end_encryption/pull/2374)\)
* fix: deleting an encrypted link share breaks the folder's file drops \([\#2396](https://github.com/nextcloud/end_to_end_encryption/pull/2396)\)
* fix: use backwards compatible concatenated metadata ciphertext \([\#2392](https://github.com/nextcloud/end_to_end_encryption/pull/2392)\)
* fix(filedrop): do not upload files too large to be encrypted \([\#2397](https://github.com/nextcloud/end_to_end_encryption/pull/2397)\)

### Changed
* perf: only load the files integration with in-browser E2EE \([\#2369](https://github.com/nextcloud/end_to_end_encryption/pull/2369)\)
* docs: split README into user and administrator documentation \([\#2278](https://github.com/nextcloud/end_to_end_encryption/pull/2278)\)
* Updated dependencies
  * Bump `fast-xml-parser` to 5.12.1
  * Bump `vue` to 3.5.46
  * Updated various sub-dependencies

## v2.6.0 - 2026-11-05
### Added
* feat: add occ command to remove orphaned metadata \([\#2275](https://github.com/nextcloud/end_to_end_encryption/pull/2275)\)
* feat: add optional debug dialog \([\#2277](https://github.com/nextcloud/end_to_end_encryption/pull/2277)\)

### Changed
* Updated dependencies
  * Bump `@nextcloud/password-confirmation` to 6.2.1
  * Bump `asn1js` to 3.1.0
  * Bump `bip39` to 3.1.2
  * Bump `pkijs` to 3.4.3
  * Bump `vue` to 3.5.44
  * Bump `vue-material-design-icons` to 5.4.0
  * Updated various sub-dependencies

## v2.5.0 - 2026-10-12
### Added
* feat(sharing): allow end-to-end encrypted shares by email \([\#2192](https://github.com/nextcloud/end_to_end_encryption/pull/2192)\)

### Fixed
* fix: properly handle shares for v1 API \([\#2191](https://github.com/nextcloud/end_to_end_encryption/pull/2191)\)
* fix(filedrop): tell the user why an upload failed \([\#2206](https://github.com/nextcloud/end_to_end_encryption/pull/2206)\)

### Changed
* Updated dependencies
  * Bump `@nextcloud/vue` to 9.13.1
  * Bump `fast-xml-parser` to 5.11.2
  * Bump `webdav` to 5.11.0
  * Some sub-dependencies

## v2.4.0 - 2026-10-06
### Added
* feat: add setup check and occ command to detect v1 metadata \([\#2151](https://github.com/nextcloud/end_to_end_encryption/pull/2151)\)

### Fixed
* fix(metadata): encode metadata and file drop entries as UTF-8 \([\#2152](https://github.com/nextcloud/end_to_end_encryption/pull/2152)\)
* fix(sharing): show sharing status action for encrypted folders \([\#2163](https://github.com/nextcloud/end_to_end_encryption/pull/2163)\)
* fix: add missing audit-logging for important events \([\#2150](https://github.com/nextcloud/end_to_end_encryption/pull/2150)\)
* fix: disable viewer where it does not handle e2ee itself \([\#2154](https://github.com/nextcloud/end_to_end_encryption/pull/2154)\)
* fix: properly handle COPY to store displayname instead of UUID \([\#2160](https://github.com/nextcloud/end_to_end_encryption/pull/2160)\)
* fix: ensure filedrop migration results in unique names \([\#2186](https://github.com/nextcloud/end_to_end_encryption/pull/2186)\)

### Changed
* Updated dependencies
  * Bump `@nextcloud/router` to 3.2.0
  * Bump `pkijs` to 3.4.1
  * Bump `vue` to 3.5.43
  * Updated various sub-dependencies

## v2.3.0 - 2026-09-28
### Added
* feat(filedrop): add share password and note to recipient \([\#2144](https://github.com/nextcloud/end_to_end_encryption/pull/2144)\)

### Fixed
* fix(dav): multistatus response with property-level 404s \([\#2070](https://github.com/nextcloud/end_to_end_encryption/pull/2070)\)
* fix(metadata): defer missing metadata handling to controller \([\#2071](https://github.com/nextcloud/end_to_end_encryption/pull/2071)\)
* fix: clean up legacy metadata when deleting files \([\#2091](https://github.com/nextcloud/end_to_end_encryption/pull/2091)\)
* fix: delete stale intermediate metadata signatures after rollback \([\#2093](https://github.com/nextcloud/end_to_end_encryption/pull/2093)\)
* fix(webui): keep propstat as xml during interceptor handling \([\#2094](https://github.com/nextcloud/end_to_end_encryption/pull/2094)\)
* fix(delete): serialize metadata updates per folder \([\#2131](https://github.com/nextcloud/end_to_end_encryption/pull/2131)\)
* fix: refresh files list when migrating filedrop files \([\#2133](https://github.com/nextcloud/end_to_end_encryption/pull/2133)\)

### Changed
* Move away from deprecated `RedirectToDefaultAppResponse` \([\#2096](https://github.com/nextcloud/end_to_end_encryption/pull/2096)\)
* Updated dependencies
  * Bump `@nextcloud/dialogs` to 7.5.0
  * Bump `@nextcloud/vue` to 9.12.0
  * Bump `fast-xml-parser` to 5.11.1
  * Bump `vue` to 3.5.42
  * Bump various sub-dependencies

## v2.2.4 - 2026-08-31
### Fixed
* fix: add 2.1 metadata version support to "legacy" models.ts \([\#2038](https://github.com/nextcloud/end_to_end_encryption/pull/2038)\)
* fix: align v1 measures with existing measures on v2 endpoints \([\#2045](https://github.com/nextcloud/end_to_end_encryption/pull/2045)\)
* fix: handle filesystem root in encrypted file checks \([\#2049](https://github.com/nextcloud/end_to_end_encryption/pull/2049)\)

### Changed
* Updated dependencies
  * Bump `vue` to 3.5.41
  * Bump `fast-xml-parser` to 5.11.0

## v2.2.3 - 2026-08-18
### Changed
* Added support for *Nextcloud 2026 Summer* (Nextcloud 35).
* Updated dependencies
  * Bump `@vueuse/core` to 14.4.0
  * Bump `@rxliuli/vista` to 0.5.3

## v2.2.2 - 2026-08-06
### Fixed
* fix(filedrop): properly handle rejected files \([#1936](https://github.com/nextcloud/end_to_end_encryption/pull/1936)\)
* fix(propfind): properly handle PROPFIND when only a child is e2ee \([#1940](https://github.com/nextcloud/end_to_end_encryption/pull/1940)\)
* fix: properly handle encoded paths \([#1943](https://github.com/nextcloud/end_to_end_encryption/pull/1943)\)
* fix(web): properly handle DELETE requests \([#1951](https://github.com/nextcloud/end_to_end_encryption/pull/1951)\)
* fix: ensure to properly handle read-only shares \([#1969](https://github.com/nextcloud/end_to_end_encryption/pull/1969)\)
* fix: add some leeway for certificate validation \([#1974](https://github.com/nextcloud/end_to_end_encryption/pull/1974)\)
* fix: ensure folder can be properly locked or unlocked \([#1973](https://github.com/nextcloud/end_to_end_encryption/pull/1973)\)
* fix: handle failed uploads \([#1984](https://github.com/nextcloud/end_to_end_encryption/pull/1984)\)
* fix: resolve type error in propfind plugin \([#1988](https://github.com/nextcloud/end_to_end_encryption/pull/1988)\)

### Changed
* Drop v1 API for filedrop handling - use v2 API instead
* Updated dependencies
  * Bump `@nextcloud/dialogs` to 7.4.1
  * Bump `@nextcloud/vue` to 9.9.0
  * Bump `fast-xml-parser` to 5.10.1
  * Bump `vue` to 3.5.40
  * Bump various sub-dependencies

## v2.2.1 - 2026-07-15
### Fixed
* fix: enforce using SHA256 \([\#1853](https://github.com/nextcloud/end_to_end_encryption/pull/1853)\)
* fix: only throttle public requests \([\#1855](https://github.com/nextcloud/end_to_end_encryption/pull/1855)\)
* fix: require password confirmation \([\#1858](https://github.com/nextcloud/end_to_end_encryption/pull/1858)\)

### Changed
* Updated dependencies

## v2.2.0 - 2026-06-18
### Added
* Added support for Nextcloud 34

### Changed
* Updated dependencies

## v2.1.1 - 2026-05-13
### Fixed
* fix: properly handle large encrypted file downloads \([\#1698](https://github.com/nextcloud/end_to_end_encryption/pull/1698)\)

### Changed
* Updated dependencies

## v2.1.0 - 2026-04-07
### Added
* Allow to convert files uploaded by public end-to-end encrypted file drops to regular files within the browser \([\#1594](https://github.com/nextcloud/end_to_end_encryption/pull/1594)\).

### Fixed
* Validate keys to match expected format before storing them \([\#1597](https://github.com/nextcloud/end_to_end_encryption/pull/1597)\)
* Improved error handling on public API endpoints \([\#1596](https://github.com/nextcloud/end_to_end_encryption/pull/1596)\)
* API endpoints for metadata locking now always return the proper HTTP status code \([\#1595](https://github.com/nextcloud/end_to_end_encryption/pull/1595)\)

### Changed
* Updated dependencies
* Updated translations

## v2.0.2 - 2026-03-27
### Fixed
* fix(sharing): Always enable e2ee proxy in public shares [\#1571](https://github.com/nextcloud/end_to_end_encryption/pull/1571)
* fix(sharing): Delete share keys before its deletion [\#1572](https://github.com/nextcloud/end_to_end_encryption/pull/1572)

## v2.0.1 - 2026-03-27
### Fixed

* feat(api): Hint clients towards using the proper API version [\#1520](https://github.com/nextcloud/end_to_end_encryption/pull/1520)
* fix(keys): Properly handle `shareToken` for public encrypted shares [\#1527](https://github.com/nextcloud/end_to_end_encryption/pull/1527)
* fix: skip trashbin on move [\#1532](https://github.com/nextcloud/end_to_end_encryption/pull/1532)
* fix(lock): Write counter after creating the lock [\#1533](https://github.com/nextcloud/end_to_end_encryption/pull/1533)
* fix: add throttling to all public page controllers [\#1531](https://github.com/nextcloud/end_to_end_encryption/pull/1531)

### Changed

* Updated dependencies

## v2.0.0 - 2026-02-05
### Added
* Setup end-to-end encryption in the web interface.
  When end-to-end encryption is enabled in the browser (see personal settings - security),
  users can setup the end-to-end encryption within the files app.
  For this a new entry in the "+ New" menu was added ("Create new encrypted folder").
* Browser based end-to-end encryption (when enabled in personal security settings):
  * When using a Chromium based browser (like Chrome or Edge),
    then it is now possible to download multiple files or folders.
  * Users can now create subfolder within encrypted folders directly in the files app.
  * Users can now upload end-to-end encrypted files from the files app.
    **Please note: Chunked uploads have to be disabled by the administrator!**
  * Copying encrypted files in the files app is now possible (within the same encrypted root).
  * Deleting encrypted files is now possible in the files app.
  * Moving encrypted files in the files app is now possible (within the same encrypted root).
  * Creating filedrop links for encrypted folders is now possible within the files app.
    (Using the sidebar just like with regular shares).
  * Sharing encrypted root folders is now possible from within the files app.
    Using the files sidebar just like with regular files,
    though shares always have all permissions enabled as per requirements of end-to-end encryption.
  * Allow to create read only shares with users.
  * Its possible to create public shares of end-to-end encrypted folders,
    those shares will have their own encryption keys and which have to be shared with the recipient
    using a secure second channel.

### Changed
* Updated dependencies
* Updated translations
* The frontend is now using Vue 3
* The frontend is now tested with end-to-end integration tests (Playwright)
* Code maintenance

## v1.18.1 - 2026-02-02
### Fixed
* Better encrypted file drop handling

### Changed
* docs: add changelog to inform admins about changes within app store
* Updated translations
* Updated dependencies
  * Bump `@nextcloud/dialogs` to 6.3.2
  * Bump `@nextcloud/files` to 3.12.1
  * Bump `@nextcloud/l10n` to 3.4.1
  * Bump `@nextcloud/logger` to 3.0.3
  * Bump `@nextcloud/vue` to 8.35.3
  * Bump `@peculiar/x509` to 1.12.4
  * Bump `fast-xml-parser` to 5.2.5

## v1.18.0 - 2025-10-14
### Added
* Added support for Nextcloud 32
* Add OpenAPI support
* feat: add documentation about fetching metadata through WebDAV
* feat: optimize keys root folder fetching

### Fixed
* fix: support sha-1 algo for user certificate signature
* fix(docs): slightly improve docs on initializing an encrypted folder
* fix(docs): adjust text because e2ee is now possible in browser
* fix(docs): typos

### Changed
* Updated translations
* Bump cipher-base to 1.0.6
* Updated development dependencies
