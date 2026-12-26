<?php

namespace Saucebase\Core\Tests\Feature;

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Process\Factory;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Saucebase\Core\Tests\TestCase;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\BufferedOutput;

/**
 * `saucebase:module-install` requires the modules, then hands the rest to
 * `saucebase:module-setup` in a new process, which loads the modules just installed.
 */
class ModuleInstallCommandTest extends TestCase
{
    private Filesystem $files;

    private string $appPath;

    protected function setUp(): void
    {
        parent::setUp();

        $this->files = new Filesystem;
        $this->appPath = sys_get_temp_dir().'/saucebase-module-install-'.uniqid();
        $this->files->ensureDirectoryExists($this->appPath);
        $this->files->put($this->appPath.'/composer.json', '{"require": {"saucebase/auth": "^1.0"}}');
        $this->app->setBasePath($this->appPath);

        Http::fake([
            'packagist.org/*' => Http::response(['packages' => [
                'saucebase/auth' => [],
                'saucebase/billing' => [],
                'saucebase/blog' => [],
                'saucebase/old' => ['abandoned' => true],
            ]]),
        ]);
    }

    protected function tearDown(): void
    {
        $this->files->deleteDirectory($this->appPath);

        parent::tearDown();
    }

    public function test_every_module_is_required_in_one_composer_run_then_set_up_in_a_new_process(): void
    {
        Process::fake();
        $this->artisan('saucebase:module-install', ['modules' => ['billing', 'blog']])->assertSuccessful();

        Process::assertRanTimes(fn (PendingProcess $p) => $p->command[0] === 'composer', 1);
        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'require', 'saucebase/billing', 'saucebase/blog', '--no-interaction']);
        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'billing', 'blog', '--configure']);
    }

    public function test_a_module_composer_adds_as_a_dependency_is_set_up_first(): void
    {
        $this->files->put($this->appPath.'/composer.lock', $this->lock(['saucebase/blog']));
        // Composer pulls auth in with api-tokens.
        Process::fake(function (PendingProcess $process) {
            if ($process->command[0] === 'composer') {
                $this->files->put($this->appPath.'/composer.lock', $this->lock(['saucebase/blog', 'saucebase/auth', 'saucebase/api-tokens']));
            }

            return Process::result();
        });

        $this->artisan('saucebase:module-install', ['modules' => ['api-tokens']])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'auth', 'api-tokens', '--configure']);
    }

    public function test_a_template_is_set_up_with_and_after_the_modules_it_requires(): void
    {
        config(['saucebase.demo_password' => 'secret']);
        $this->files->put($this->appPath.'/composer.lock', $this->lock([]));
        Process::fake(function (PendingProcess $process) {
            if ($process->command[0] === 'composer') {
                $this->files->put($this->appPath.'/composer.lock', $this->lock([
                    'saucebase/auth' => [],
                    'saucebase/billing' => ['saucebase/auth'],
                    'saucebase/uptime' => ['saucebase/auth', 'saucebase/billing'],
                ], templates: ['saucebase/uptime']));
            }

            return Process::result();
        });

        $this->artisan('saucebase:module-install', ['modules' => ['uptime'], '--state' => 'uptime'])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'auth', 'billing', 'uptime', '--configure']);
        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'modules:seed', '--module=auth', '--module=billing', '--module=uptime', '--state=uptime']);
    }

    public function test_modules_are_set_up_after_the_modules_they_require(): void
    {
        // The lock lists packages alphabetically: api-tokens before the auth it requires.
        $this->files->put($this->appPath.'/composer.lock', $this->lock([]));
        Process::fake(function (PendingProcess $process) {
            if ($process->command[0] === 'composer') {
                $this->files->put($this->appPath.'/composer.lock', $this->lock([
                    'saucebase/api-tokens' => ['saucebase/auth'],
                    'saucebase/auth' => [],
                    'saucebase/packages' => ['saucebase/api-tokens'],
                ]));
            }

            return Process::result();
        });

        $this->artisan('saucebase:module-install', ['modules' => ['packages']])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'auth', 'api-tokens', 'packages', '--configure']);
    }

    /**
     * @param  array<int|string, string|list<string>>  $modules  Names, or name => the modules it requires.
     * @param  list<string>  $templates  Which of them are templates.
     */
    private function lock(array $modules, array $templates = []): string
    {
        $packages = [];
        foreach ($modules as $name => $requires) {
            [$name, $requires] = is_int($name) ? [$requires, []] : [$name, $requires];
            $packages[] = ['name' => $name, 'type' => in_array($name, $templates, true) ? 'saucebase-template' : 'saucebase-module', 'require' => array_fill_keys(['saucebase/core', ...$requires], '*')];
        }

        return (string) json_encode(['packages' => [['name' => 'laravel/sanctum', 'type' => 'library'], ...$packages]]);
    }

    /**
     * Seeded in a process of its own, after setup: setup patches models (api-tokens adds
     * HasApiTokens to User) in a process that already loaded them, so a seeder there
     * would call the unpatched class.
     */
    public function test_a_state_is_seeded_after_the_setup_in_a_new_process(): void
    {
        $order = [];
        Process::fake(function (PendingProcess $p) use (&$order) {
            $order[] = $p->command[0] === 'composer' ? 'composer' : $p->command[2];

            return Process::result();
        });
        config(['saucebase.demo_password' => 'secret']);
        $this->artisan('saucebase:module-install', ['modules' => ['blog'], '--state' => 'showcase'])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'blog', '--configure']);
        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'modules:seed', '--module=blog', '--state=showcase']);
        $this->assertSame(['composer', 'saucebase:module-setup', 'modules:seed'], $order);
    }

    /** The seeding makes a missing DEMO_PASSWORD (modules:seed), so the install doesn't stop for it. */
    public function test_a_blank_demo_password_does_not_stop_a_state(): void
    {
        Process::fake();
        config(['saucebase.demo_password' => null]);
        $this->artisan('saucebase:module-install', ['modules' => ['blog'], '--state' => 'showcase'])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'modules:seed', '--module=blog', '--state=showcase']);
    }

    public function test_force_is_passed_on_to_the_setup(): void
    {
        Process::fake();
        config(['saucebase.demo_password' => 'secret']);
        $this->artisan('saucebase:module-install', ['modules' => ['blog'], '--state' => 'showcase', '--force' => true])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'blog', '--force', '--configure']);
        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'modules:seed', '--module=blog', '--state=showcase', '--force']);
    }

    public function test_install_settings_are_passed_on_to_the_setup(): void
    {
        Process::fake();
        $this->artisan('saucebase:module-install', ['modules' => ['blog'], '--set' => ['blog.comments=false']])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-setup', 'blog', '--configure', '--set=blog.comments=false']);
    }

    public function test_a_failed_require_stops_before_the_setup(): void
    {
        Process::fake(["'composer' *" => Process::result(errorOutput: 'not found', exitCode: 1)]);

        $this->artisan('saucebase:module-install', ['modules' => ['blog']])->assertFailed();

        Process::assertDidntRun(fn (PendingProcess $p) => in_array('saucebase:module-setup', $p->command, true));
    }

    /** Composer's own words, as it prints them to a pipe 80 columns wide: messages are cut mid-word. */
    #[DataProvider('composerFailures')]
    public function test_a_failed_require_says_why(string $stderr, string $reason): void
    {
        $columns = getenv('COLUMNS');
        putenv('COLUMNS=80');

        try {
            Process::fake(fn (PendingProcess $p) => $p->command[1] === 'require'
                ? Process::result(errorOutput: $stderr, exitCode: 1)
                : Process::result());

            $exit = Artisan::call('saucebase:module-install', ['modules' => ['ai-chat']]);
        } finally {
            putenv($columns === false ? 'COLUMNS' : "COLUMNS={$columns}");
        }

        $this->assertSame(1, $exit);
        // The error alone, after what Composer streamed.
        $error = Str::after(Artisan::output(), 'Composer could not install the modules.');
        $this->assertSame(trim("{$reason} Nothing was changed: composer.json, composer.lock and modules/ are back as they were."), trim($error));
    }

    /** @return array<string, array{string, string}> */
    public static function composerFailures(): array
    {
        $blank = str_repeat(' ', 79);
        $exception = fn (string $file, string ...$rows): string => "\nIn {$file} line 421:\n{$blank}\n"
            .implode('', array_map(fn (string $row): string => str_pad("  {$row}", 79)."\n", $rows))
            ."{$blank}\n\nrequire [--dev] [--dry-run] [--] [<packages>...]\n\n";
        $progress = "./composer.json has been updated\nRunning composer update saucebase/ai-chat\nLoading composer repositories with package information\nUpdating dependencies\n";

        return [
            'an exception thrown by a plugin' => [
                $progress."Package operations: 1 install, 0 updates, 0 removals\n".$exception('Installer.php',
                    "saucebase/ai-chat does not support react. Check the module's documentation ",
                    'for framework support.'),
                "saucebase/ai-chat does not support react. Check the module's documentation for framework support.",
            ],
            'an unknown package, cut mid-word' => [
                $exception('PackageDiscoveryTrait.php',
                    'Could not find a matching version of package saucebase/ai-chat. Check the p',
                    'ackage spelling and your version constraint'),
                'Could not find a matching version of package saucebase/ai-chat. Check the package spelling and your version constraint.',
            ],
            'colored output' => [
                "\n\e[33mIn Installer.php line 5:\e[39m\n\e[37;41m             \e[39;49m\n\e[37;41m  Not here.  \e[39;49m\n\e[37;41m             \e[39;49m\n\n\e[32mrequire [--dev]\e[39m\n",
                'Not here.',
            ],
            'a resolver conflict' => [
                $progress."Your requirements could not be resolved to an installable set of packages.\n\n  Problem 1\n    - Root composer.json requires saucebase/ai-chat ^9, found saucebase/ai-chat[1.0.0, 1.1.0] but it does not match the constraint.\n\n\nInstallation failed, reverting ./composer.json and ./composer.lock to their original content.\n",
                'Your requirements could not be resolved to an installable set of packages. Problem 1 - Root composer.json requires saucebase/ai-chat ^9, found saucebase/ai-chat[1.0.0, 1.1.0] but it does not match the constraint.',
            ],
            'a failed login, without its credentials' => [
                $exception('AuthHelper.php',
                    "The 'https://me:s3cret@repo.test/p.json?access_token=abc123&v=1' URL requir",
                    'ed authentication (HTTP 401).'),
                "The 'https://***@repo.test/p.json?access_token=***&v=1' URL required authentication (HTTP 401).",
            ],
            'anything else: its last lines' => [
                $progress."Generating autoload files\n> php artisan boom\nboom failed\nScript php artisan boom handling the post-autoload-dump event returned with error code 3\n",
                '> php artisan boom boom failed Script php artisan boom handling the post-autoload-dump event returned with error code 3.',
            ],
            'a PHP error in Composer, without its stack trace' => [
                "Fatal error: Cannot redeclare class Acme\\Plugin in PluginManager.php on line 1\nStack trace:\n#0 PluginManager.php(305): eval()\n#1 Factory.php(457): load()\n#2 composer.phar(29): require()\n#3 {main}\n",
                'Fatal error: Cannot redeclare class Acme\\Plugin in PluginManager.php on line 1.',
            ],
            'no output' => ['', ''],
        ];
    }

    /** What Composer says when the module needs a newer core than the locked one. */
    private const CORE_CONFLICT = "Loading composer repositories with package information\nUpdating dependencies\nYour requirements could not be resolved to an installable set of packages.\n\n  Problem 1\n    - Root composer.json requires saucebase/cookie-consent * -> satisfiable by saucebase/cookie-consent[dev-main, v0.1.0].\n    - saucebase/cookie-consent[dev-main, v0.1.0] require saucebase/core ^3.8 -> found saucebase/core[dev-dev, v3.8.0, v3.9.0, 3.x-dev] but the package is fixed to v3.7.1 (lock file version) by a partial update and that version does not match. Make sure you list it as an argument for the update command.\n\nUse the option --with-all-dependencies (-W) to allow upgrades, downgrades and removals for packages currently locked to specific versions.\n\nInstallation failed, reverting ./composer.json and ./composer.lock to their original content.\n";

    /** Fakes Composer refusing the module, and a core update that locks `$updated`. */
    private function fakeCoreConflict(string $updated = 'v3.9.0', int $updateExit = 0): void
    {
        $lock = fn (string $version): string => (string) json_encode(['packages' => [['name' => 'saucebase/core', 'version' => $version, 'type' => 'library']]]);
        $this->files->put($this->appPath.'/composer.lock', $lock('v3.7.1'));

        Process::fake(function (PendingProcess $p) use ($lock, $updated, $updateExit) {
            if ($p->command[1] === 'require') {
                return Process::result(errorOutput: self::CORE_CONFLICT, exitCode: 2);
            }
            if ($p->command[1] === 'update' && $updateExit === 0) {
                $this->files->put($this->appPath.'/composer.lock', $lock($updated));
            }

            return Process::result(exitCode: $p->command[1] === 'update' ? $updateExit : 0);
        });
    }

    public function test_a_module_that_needs_a_newer_core_offers_to_update_it_and_starts_again(): void
    {
        $this->fakeCoreConflict();

        $this->artisan('saucebase:module-install', ['modules' => ['cookie-consent'], '--state' => 'showcase', '--force' => true, '--set' => ['auth.a=b']])
            // Its own line: a prompt cuts its question at the terminal's width.
            ->expectsOutputToContain('saucebase/cookie-consent needs saucebase/core ^3.8, and this app has v3.7.1.')
            ->expectsConfirmation('Update core too?', 'yes')
            ->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'update', 'saucebase/core', '--with-all-dependencies', '--minimal-changes', '--no-interaction']);
        // A new process: this one has loaded the old core.
        Process::assertRan(fn (PendingProcess $p) => $p->command === [PHP_BINARY, 'artisan', 'saucebase:module-install', 'cookie-consent', '--state=showcase', '--force', '--set=auth.a=b']);
        Process::assertDidntRun(fn (PendingProcess $p) => in_array('saucebase:module-setup', $p->command, true));
    }

    public function test_declining_the_core_update_changes_nothing(): void
    {
        $this->fakeCoreConflict();

        $this->artisan('saucebase:module-install', ['modules' => ['cookie-consent']])
            ->expectsConfirmation('Update core too?', 'no')
            ->assertFailed();

        Process::assertRanTimes(fn () => true, 1);
    }

    /** Composer changed nothing, so there is nothing to reinstall, and its list of versions stays out. */
    public function test_without_a_terminal_it_says_how_to_update_core(): void
    {
        $this->fakeCoreConflict();

        $exit = Artisan::call('saucebase:module-install', ['modules' => ['cookie-consent'], '--no-interaction' => true]);
        $output = Str::squish(Artisan::output());

        $this->assertSame(1, $exit);
        $this->assertStringContainsString('saucebase/cookie-consent needs saucebase/core ^3.8, and this app has v3.7.1. Update core first: composer update saucebase/core --with-all-dependencies --minimal-changes', $output);
        $this->assertStringNotContainsString('Problem 1', $output);
        Process::assertRanTimes(fn () => true, 1);
    }

    public function test_a_core_that_cannot_be_updated_far_enough_stops(): void
    {
        // Not moved at all, and moved but still too old: asking again would not help.
        foreach (['v3.7.1', 'v3.7.2'] as $updated) {
            Process::swap(new Factory);
            $this->fakeCoreConflict(updated: $updated);

            $this->artisan('saucebase:module-install', ['modules' => ['cookie-consent']])
                ->expectsConfirmation('Update core too?', 'yes')
                ->expectsOutputToContain("{$updated} is the newest core")
                ->assertFailed();

            Process::assertDidntRun(fn (PendingProcess $p) => in_array('artisan', $p->command, true));
        }
    }

    /** A Composer script can hit a conflict of its own, after this run changed the packages. */
    public function test_a_conflict_after_the_packages_changed_puts_them_back(): void
    {
        $this->files->put($this->appPath.'/composer.lock', $original = $this->lock([]));
        Process::fake(function (PendingProcess $p) {
            if ($p->command[1] !== 'require') {
                return Process::result();
            }
            $this->files->put($this->appPath.'/composer.lock', $this->lock(['saucebase/cookie-consent']));

            return Process::result(errorOutput: self::CORE_CONFLICT, exitCode: 2);
        });

        $this->artisan('saucebase:module-install', ['modules' => ['cookie-consent']])->assertFailed();

        $this->assertSame($original, $this->files->get($this->appPath.'/composer.lock'));
        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'install', '--no-interaction']);
    }

    /** With no terminal and no -n, a prompt answers itself with its default: that must not update core. */
    public function test_an_unanswered_question_does_not_update_core(): void
    {
        $this->fakeCoreConflict();
        $input = new ArrayInput(['command' => 'saucebase:module-install', 'modules' => ['cookie-consent']]);
        $input->setStream($answers = fopen('php://memory', 'r+'));
        fwrite($answers, "\n");
        rewind($answers);

        $this->app->make(Kernel::class)->handle($input, $output = new BufferedOutput);

        $this->assertStringContainsString('composer update saucebase/core', Str::squish($output->fetch()));
        Process::assertRanTimes(fn () => true, 1);
    }

    public function test_a_core_update_that_fails_stops(): void
    {
        $this->fakeCoreConflict(updateExit: 1);

        $this->artisan('saucebase:module-install', ['modules' => ['cookie-consent']])
            ->expectsConfirmation('Update core too?', 'yes')
            ->expectsOutputToContain('Composer could not update saucebase/core.')
            ->assertFailed();

        Process::assertDidntRun(fn (PendingProcess $p) => in_array('artisan', $p->command, true));
    }

    /** Putting vendor/ back runs every Composer script again: 150 lines nobody needs, unless it fails. */
    public function test_putting_the_app_back_is_quiet_unless_it_fails(): void
    {
        $this->files->put($this->appPath.'/composer.lock', $this->lock([]));

        foreach ([0, 1] as $exitCode) {
            Process::swap(new Factory);
            $this->files->ensureDirectoryExists($this->appPath.'/bin');
            $this->files->put($this->appPath.'/bin/composer', "#!/bin/sh\n[ \"\$1\" = install ] && echo 'reinstall noise' && exit {$exitCode}\necho boom >&2; exit 1\n");
            chmod($this->appPath.'/bin/composer', 0755);
            $path = getenv('PATH');
            putenv("PATH={$this->appPath}/bin:{$path}");

            try {
                Artisan::call('saucebase:module-install', ['modules' => ['blog'], '--no-interaction' => true]);
            } finally {
                putenv("PATH={$path}");
            }

            $this->assertSame($exitCode === 1, str_contains(Artisan::output(), 'reinstall noise'));
        }
    }

    public function test_with_no_names_it_offers_the_modules_not_yet_installed(): void
    {
        Process::fake();
        $this->artisan('saucebase:module-install')
            ->expectsChoice('Which modules would you like to install?', ['blog'], [
                'billing' => 'Billing',
                'blog' => 'Blog',
            ])
            ->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'require', 'saucebase/blog', '--no-interaction']);
    }

    public function test_with_every_module_installed_it_says_so(): void
    {
        Process::fake();
        $this->files->put($this->appPath.'/composer.json', '{"require": {"saucebase/auth": "*", "saucebase/billing": "*", "saucebase/blog": "*"}}');

        $this->artisan('saucebase:module-install')
            ->expectsOutputToContain('Every available module is already installed.')
            ->assertSuccessful();

        Process::assertNothingRan();
    }

    public function test_with_no_names_and_no_interaction_it_fails(): void
    {
        Process::fake();
        $this->artisan('saucebase:module-install', ['--no-interaction' => true])->assertFailed();

        Process::assertNothingRan();
    }
}
