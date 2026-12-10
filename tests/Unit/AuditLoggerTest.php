<?php

declare(strict_types=1);
/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EndToEndEncryption\Tests\Unit;

use OCA\EndToEndEncryption\AuditLogger;
use OCA\EndToEndEncryption\AuditOperation;
use OCP\EventDispatcher\IEventDispatcher;
use OCP\Log\Audit\CriticalActionPerformedEvent;
use PHPUnit\Framework\Attributes\DataProvider;
use Test\TestCase;

class AuditLoggerTest extends TestCase {

	private function logAndCapture(AuditOperation $operation, string $message, array $parameters): CriticalActionPerformedEvent {
		$dispatched = null;
		$eventDispatcher = $this->createMock(IEventDispatcher::class);
		$eventDispatcher->expects($this->once())
			->method('dispatchTyped')
			->willReturnCallback(function (CriticalActionPerformedEvent $event) use (&$dispatched): void {
				$dispatched = $event;
			});

		(new AuditLogger($eventDispatcher))->log($operation, $message, $parameters);

		$this->assertInstanceOf(CriticalActionPerformedEvent::class, $dispatched);
		return $dispatched;
	}

	public function testLogPassesOperationAndParameters(): void {
		$event = $this->logAndCapture(AuditOperation::DeletePrivateKey, 'Key of share "%s" owned by "%s" was deleted', ['shareId' => '42', 'userId' => 'jane']);

		self::assertOperation('end_to_end_encryption.private_key.deleted', $event);
		$this->assertFalse($event->getObfuscateParameters());
		$this->assertSame(['shareId' => '42', 'userId' => 'jane'], array_slice($event->getParameters(), 0, 2));
		$this->assertSame(
			'Key of share "42" owned by "jane" was deleted',
			vsprintf($event->getLogMessage(), array_values($event->getParameters())),
		);
	}

	public function testLogReplacesNullParametersWithEmptyString(): void {
		$event = $this->logAndCapture(AuditOperation::DeleteMetadata, 'Folder %d of "%s"', ['fileId' => 42, 'ownerId' => null]);

		$this->assertSame(['fileId' => 42, 'ownerId' => ''], array_slice($event->getParameters(), 0, 2));
	}

	public static function dataOperations(): array {
		return array_map(static fn (AuditOperation $operation): array => [$operation], AuditOperation::cases());
	}

	#[DataProvider('dataOperations')]
	public function testOperationIsValidOperationId(AuditOperation $operation): void {
		$this->assertMatchesRegularExpression('/^end_to_end_encryption\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/', $operation->value);
		self::assertOperation($operation->value, $this->logAndCapture($operation, 'message', []));
	}

	private static function assertOperation(string $operation, CriticalActionPerformedEvent $event): void {
		if (method_exists($event, 'getOperation')) {
			self::assertSame($operation, $event->getOperation());
		} else {
			self::assertSame($operation, $event->getParameters()['operation'] ?? null);
		}
	}
}
