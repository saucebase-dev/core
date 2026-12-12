<?php

namespace Saucebase\Core\Tests\Feature;

use Illuminate\Foundation\DevCommands;
use Saucebase\Core\CoreServiceProvider;
use Saucebase\Core\Tests\TestCase;

class CoreServiceProviderTest extends TestCase
{
    public function test_the_package_provider_boots(): void
    {
        $this->assertTrue($this->app->providerIsLoaded(CoreServiceProvider::class));
    }

    public function test_php_artisan_dev_runs_the_scheduler(): void
    {
        $commands = array_column(DevCommands::commands(), 'command', 'name');

        $this->assertSame('php artisan schedule:work', $commands['scheduler'] ?? null);
    }
}
