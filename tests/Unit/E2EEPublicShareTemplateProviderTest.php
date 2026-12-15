<?php

declare(strict_types=1);
/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EndToEndEncryption\Tests\Unit;

use OCA\EndToEndEncryption\E2EEPublicShareTemplateProvider;
use OCA\EndToEndEncryption\IKeyStorage;
use OCA\EndToEndEncryption\MetaDataStorage;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Template\PublicTemplateResponse;
use OCP\Defaults;
use OCP\Files\Folder;
use OCP\Files\NotFoundException;
use OCP\IInitialStateService;
use OCP\IL10N;
use OCP\IURLGenerator;
use OCP\IUser;
use OCP\IUserManager;
use OCP\Share\IShare;
use PHPUnit\Framework\MockObject\MockObject;
use Psr\Log\LoggerInterface;
use Test\TestCase;

class E2EEPublicShareTemplateProviderTest extends TestCase {
	private IKeyStorage&MockObject $keyStorage;
	private IInitialStateService&MockObject $initialState;
	private E2EEPublicShareTemplateProvider $provider;
	private IShare&MockObject $share;

	protected function setUp(): void {
		parent::setUp();

		$this->keyStorage = $this->createMock(IKeyStorage::class);
		$this->initialState = $this->createMock(IInitialStateService::class);

		$userManager = $this->createMock(IUserManager::class);
		$owner = $this->createMock(IUser::class);
		$owner->method('getUID')->willReturn('owner');
		$userManager->method('get')->with('owner')->willReturn($owner);

		$metadataStorage = $this->createMock(MetaDataStorage::class);
		$metadataStorage->method('getMetaData')->with('owner', 42)->willReturn(json_encode([
			'version' => '2.0',
			'users' => [
				['userId' => 'owner'],
				['userId' => 's:deleted-share'],
				['userId' => 'alice'],
			],
		]));

		$l10n = $this->createMock(IL10N::class);
		$l10n->method('t')->willReturnArgument(0);

		$this->provider = new E2EEPublicShareTemplateProvider(
			$userManager,
			$this->createMock(IURLGenerator::class),
			$l10n,
			$this->createMock(Defaults::class),
			$this->initialState,
			$this->keyStorage,
			$this->createMock(LoggerInterface::class),
			$metadataStorage,
		);

		$parent = $this->createMock(Folder::class);
		$parent->method('isEncrypted')->willReturn(false);
		$folder = $this->createMock(Folder::class);
		$folder->method('getParent')->willReturn($parent);
		$folder->method('getId')->willReturn(42);
		$folder->method('getName')->willReturn('Encrypted');

		$this->share = $this->createMock(IShare::class);
		$this->share->method('getNode')->willReturn($folder);
		$this->share->method('getShareOwner')->willReturn('owner');
	}

	public function testSkipsUsersWithoutPublicKey(): void {
		$this->keyStorage->method('getPublicKey')
			->willReturnCallback(fn (string $uid) => match ($uid) {
				's:deleted-share' => throw new NotFoundException(),
				default => "$uid-key",
			});

		$publicKeys = null;
		$this->initialState->method('provideInitialState')
			->willReturnCallback(function (string $appName, string $key, $data) use (&$publicKeys): void {
				if ($key === 'publicKeys') {
					$publicKeys = $data;
				}
			});

		$response = $this->provider->renderPage($this->share, 'token', '/');

		$this->assertInstanceOf(PublicTemplateResponse::class, $response);
		$this->assertSame(['owner' => 'owner-key', 'alice' => 'alice-key'], $publicKeys);
	}

	public function testShowsErrorPageIfOwnerKeyIsMissing(): void {
		$this->keyStorage->method('getPublicKey')
			->willReturnCallback(fn (string $uid) => match ($uid) {
				'owner' => throw new NotFoundException(),
				default => "$uid-key",
			});

		$response = $this->provider->renderPage($this->share, 'token', '/');

		$this->assertSame('core', $response->getApp());
		$this->assertSame('error', $response->getTemplateName());
		$this->assertSame(Http::STATUS_NOT_FOUND, $response->getStatus());
	}
}
