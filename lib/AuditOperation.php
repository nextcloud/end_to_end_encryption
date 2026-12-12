<?php

declare(strict_types=1);
/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EndToEndEncryption;

/**
 * Operations recorded in the audit log.
 *
 * The values are the `app.entity.action` operation ids of the audit log
 * entries and are consumed by external log processing, so they must never
 * be changed.
 */
enum AuditOperation: string {
	case StorePrivateKey = 'end_to_end_encryption.private_key.stored';
	case DeletePrivateKey = 'end_to_end_encryption.private_key.deleted';
	case StorePublicKey = 'end_to_end_encryption.public_key.stored';
	case DeletePublicKey = 'end_to_end_encryption.public_key.deleted';
	case SetEncryptionFlag = 'end_to_end_encryption.encryption_flag.set';
	case RemoveEncryptionFlag = 'end_to_end_encryption.encryption_flag.removed';
	case DeleteEncryptedFolders = 'end_to_end_encryption.encrypted_folders.deleted';
	case DeleteMetadata = 'end_to_end_encryption.metadata.deleted';
}
