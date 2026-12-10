<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

# Audit log actions

Actions of the end-to-end encryption app recorded in the audit log (`admin_audit`).
Every entry carries its operation id in the form `app.entity.action`, on servers before Nextcloud 36 as its `operation` parameter.
Share keys are identified by the share id, never by the share token.

| Friendly name | Operation | Description |
|---|---|---|
| Store private key | `end_to_end_encryption.private_key.stored` | A user uploaded the encrypted backup of their end-to-end encryption private key, or the private key of one of their shares. |
| Delete private key | `end_to_end_encryption.private_key.deleted` | The end-to-end encryption private key of a user or share was deleted, by the user, because the share was deleted, or because the user account was deleted. |
| Store public key | `end_to_end_encryption.public_key.stored` | A public key certificate was stored for a user or share, either uploaded or signed by the server from a certificate signing request. |
| Delete public key | `end_to_end_encryption.public_key.deleted` | The end-to-end encryption public key of a user or share was deleted, by the user, because the share was deleted, or because the user account was deleted. |
| Mark folder as encrypted | `end_to_end_encryption.encryption_flag.set` | An empty folder was marked as end-to-end encrypted. |
| Remove folder encryption | `end_to_end_encryption.encryption_flag.removed` | An empty folder is no longer marked as end-to-end encrypted. |
| Delete all encrypted folders | `end_to_end_encryption.encrypted_folders.deleted` | A user deleted all of their end-to-end encrypted folders when resetting end-to-end encryption. |
| Delete folder metadata | `end_to_end_encryption.metadata.deleted` | The encryption metadata of a folder was deleted, which makes the files in it impossible to decrypt. |
