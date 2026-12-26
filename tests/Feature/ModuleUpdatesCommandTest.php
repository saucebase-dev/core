<?php

namespace Saucebase\Core\Tests\Feature;

use Illuminate\Filesystem\Filesystem;
use PHPUnit\Framework\Attributes\TestWith;
use Saucebase\Core\Tests\TestCase;

/**
 * `saucebase:module-disable-updates` and `saucebase:module-enable-updates` edit the
 * `skip-updates` list in saucebase.json, which the module installer plugin follows.
 */
class ModuleUpdatesCommandTest extends TestCase
{
    private string $appPath;

    protected function setUp(): void
    {
        parent::setUp();

        $this->appPath = sys_get_temp_dir().'/saucebase-module-updates-'.uniqid();
        (new Filesystem)->ensureDirectoryExists($this->appPath);
        file_put_contents($this->appPath.'/composer.lock', (string) json_encode(['packages' => [
            ['name' => 'saucebase/auth', 'version' => 'v3.10.1', 'type' => 'saucebase-module'],
            ['name' => 'saucebase/blog', 'version' => 'v3.5.2', 'type' => 'saucebase-module'],
        ]]));
        $this->app->setBasePath($this->appPath);
        $this->config(['framework' => 'vue', 'ssr' => false]);
    }

    protected function tearDown(): void
    {
        (new Filesystem)->deleteDirectory($this->appPath);

        parent::tearDown();
    }

    public function test_disabling_lists_the_module_and_keeps_the_other_settings(): void
    {
        $this->artisan('saucebase:module-disable-updates', ['modules' => ['blog']])
            ->expectsOutputToContain('blog stays at v3.5.2')
            ->expectsOutputToContain('security fixes')
            ->assertSuccessful();

        $this->assertConfig(['framework' => 'vue', 'ssr' => false, 'skip-updates' => ['blog']]);
    }

    public function test_disabling_twice_lists_the_module_once(): void
    {
        $this->config(['skip-updates' => ['blog']]);

        $this->artisan('saucebase:module-disable-updates', ['modules' => ['blog', 'auth']])->assertSuccessful();

        $this->assertConfig(['skip-updates' => ['auth', 'blog']]);
    }

    public function test_enabling_takes_the_module_off_the_list(): void
    {
        $this->config(['skip-updates' => ['auth', 'blog']]);

        $this->artisan('saucebase:module-enable-updates', ['modules' => ['auth']])
            ->expectsOutputToContain('composer update saucebase/auth')
            ->assertSuccessful();

        $this->assertConfig(['skip-updates' => ['blog']]);
    }

    public function test_enabling_the_last_one_drops_the_setting(): void
    {
        $this->config(['framework' => 'vue', 'skip-updates' => ['blog']]);

        $this->artisan('saucebase:module-enable-updates', ['modules' => ['blog']])->assertSuccessful();

        $this->assertConfig(['framework' => 'vue']);
    }

    #[TestWith(['saucebase:module-disable-updates'])]
    #[TestWith(['saucebase:module-enable-updates'])]
    public function test_a_module_that_is_not_installed_changes_nothing(string $command): void
    {
        $this->artisan($command, ['modules' => ['blog', 'blgo']])
            ->expectsOutputToContain('Not installed: blgo')
            ->assertFailed();

        $this->assertConfig(['framework' => 'vue', 'ssr' => false]);
    }

    public function test_a_module_removed_since_can_still_be_taken_off_the_list(): void
    {
        $this->config(['skip-updates' => ['gone']]);

        $this->artisan('saucebase:module-enable-updates', ['modules' => ['gone']])->assertSuccessful();

        $this->assertConfig([]);
    }

    public function test_a_malformed_file_is_not_written_over(): void
    {
        file_put_contents($this->appPath.'/saucebase.json', '{"framework": "vue",}');

        $this->assertThrows(
            fn () => $this->artisan('saucebase:module-disable-updates', ['modules' => ['blog']])->run(),
            \RuntimeException::class,
            'not valid JSON',
        );
        $this->assertSame('{"framework": "vue",}', file_get_contents($this->appPath.'/saucebase.json'));
    }

    public function test_entries_that_are_not_names_are_dropped(): void
    {
        file_put_contents($this->appPath.'/saucebase.json', '{"skip-updates": ["auth", []]}');

        $this->artisan('saucebase:module-disable-updates', ['modules' => ['blog']])->assertSuccessful();

        $this->assertConfig(['skip-updates' => ['auth', 'blog']]);
    }

    public function test_settings_that_cannot_be_written_back_are_left_alone(): void
    {
        file_put_contents($this->appPath.'/saucebase.json', $json = '{"limit": 1e400}');

        $this->assertThrows(
            fn () => $this->artisan('saucebase:module-disable-updates', ['modules' => ['blog']])->run(),
            \JsonException::class,
        );
        $this->assertSame($json, file_get_contents($this->appPath.'/saucebase.json'));
    }

    /** @param  array<string, mixed>  $config */
    private function config(array $config): void
    {
        file_put_contents($this->appPath.'/saucebase.json', (string) json_encode($config));
    }

    /** @param  array<string, mixed>  $expected */
    private function assertConfig(array $expected): void
    {
        $this->assertSame($expected, json_decode((string) file_get_contents($this->appPath.'/saucebase.json'), true));
    }
}
