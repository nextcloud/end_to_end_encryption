<?php

declare(strict_types=1);
/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EndToEndEncryption;

use OCP\EventDispatcher\IEventDispatcher;
use OCP\Log\Audit\CriticalActionPerformedEvent;

class AuditLogger {
	public function __construct(
		private readonly IEventDispatcher $eventDispatcher,
	) {
	}

	/**
	 * Record a critical action in the audit log.
	 *
	 * The placeholders of the message map to $parameters in their given order.
	 * Null parameters are logged as empty strings. The value of $operation is
	 * passed as the operation id of the audit log entry.
	 *
	 * @param string $message Message template with printf placeholders
	 * @param array<string, string|int|null> $parameters
	 */
	public function log(AuditOperation $operation, string $message, array $parameters = []): void {
		$parameters = array_map(static fn (string|int|null $value): string|int => $value ?? '', $parameters);
		$this->eventDispatcher->dispatchTyped(new CriticalActionPerformedEvent($message, $parameters, false, $operation->value));
	}
}
