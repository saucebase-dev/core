<?php

namespace Saucebase\Core\Console\Commands;

use Dotenv\Dotenv;
use Illuminate\Console\Command;
use Illuminate\Console\ConfirmableTrait;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use InterNACHI\Modular\Support\ModuleRegistry;
use ReflectionAttribute;
use ReflectionClass;
use Saucebase\Core\Attributes\SeedAfter;
use Saucebase\Core\Console\Traits\FindsModuleSeeders;
use Saucebase\Core\Support\DependencyOrder;

class SeedModulesCommand extends Command
{
    use ConfirmableTrait;
    use FindsModuleSeeders;

    protected $signature = 'modules:seed
        {--module=* : Seed specific modules (case-insensitive), together. Omit to seed all.}
        {--state= : Also run each module\'s seeder for this state, e.g. showcase runs ShowcaseBlogDatabaseSeeder, then the app\'s (Database\\Seeders\\ShowcaseDatabaseSeeder)}
        {--force : Seed in production without asking}';

    protected $description = 'Seed all installed modules that have a DatabaseSeeder';

    public function handle(ModuleRegistry $registry): int
    {
        $state = $this->option('state') ? Str::studly($this->option('state')) : null;

        // Asked once here rather than by db:seed for every module. A state creates sample
        // accounts and content: never in production by accident.
        if (! $this->confirmToProceed()) {
            return self::FAILURE;
        }

        $modules = $registry->modules();

        // A string when another command calls this with one name.
        $names = (array) $this->option('module');

        if ($names !== []) {
            $named = collect();

            foreach ($names as $name) {
                $filter = strtolower($name);
                $module = $modules->first(fn ($m) => strtolower($m->name) === $filter);

                if ($module === null) {
                    $this->components->error("Module \"{$filter}\" not found.");

                    return self::FAILURE;
                }

                $named->push($module);
            }

            $modules = $named;
        }

        $required = $this->seeders($modules, fn (string $studly) => 'DatabaseSeeder');
        $stated = $state === null ? collect() : $this->seeders($modules, fn (string $studly) => "{$state}{$studly}DatabaseSeeder");

        // The app's own state runs last, over everything the modules made. Naming modules
        // limits the run to them, and the app is not one.
        $app = $state === null || $names !== [] ? collect() : $this->appSeeder($state);

        if ($state !== null && $stated->isEmpty() && $app->isEmpty()) {
            $this->components->error("No module has a \"{$this->option('state')}\" state.".($names === [] ? " Nor does the app (Database\\Seeders\\{$state}DatabaseSeeder)." : ''));

            return self::FAILURE;
        }

        // A module's state may create accounts, so it gets a password. A state only the app
        // has gets one when it declares accounts: content alone leaves .env untouched.
        $accounts = $stated->isNotEmpty() || $this->demoAccounts($app) !== [];

        if ($accounts && blank(config('saucebase.demo_password'))) {
            $this->makeDemoPassword();
        }

        // Every module's required data exists before any state refers to it.
        if (! $this->seed($required) || ! $this->seed($stated) || ! $this->seed($app)) {
            return self::FAILURE;
        }

        $featured = collect($this->demoAccounts($stated->union($app)))->where('featured', true)
            ->map(fn (array $account): string => "{$account['email']} ({$account['description']})");

        if ($featured->isNotEmpty()) {
            $this->components->info('Sign in as '.$featured->implode(' or ').' with DEMO_PASSWORD. All of them: php artisan modules:demo-accounts --state='.$this->option('state'));
        }

        return self::SUCCESS;
    }

    /**
     * Every account a state creates signs in with DEMO_PASSWORD. Without one, a random one
     * (as the installer makes) is saved in .env and shown, never a guessable default.
     */
    private function makeDemoPassword(): void
    {
        $env = $this->laravel->environmentFilePath();
        $saved = is_file($env) ? (Dotenv::parse((string) file_get_contents($env))['DEMO_PASSWORD'] ?? '') : '';

        // Set in .env but hidden by a cached config: use it, or every run would replace it.
        // Laravel reads these spellings as unset (Env::get), so they are not a password.
        if (! in_array(strtolower(trim($saved)), ['', 'null', '(null)', 'empty', '(empty)'], true)) {
            config(['saucebase.demo_password' => $saved]);

            return;
        }

        $password = Str::password(10, symbols: false);
        config(['saucebase.demo_password' => $password]);

        if (! is_file($env)) {
            $this->components->warn("No .env file: the demo accounts use the password {$password} for this run, not saved. Set DEMO_PASSWORD to keep one.");

            return;
        }

        $contents = (string) file_get_contents($env);
        $line = "DEMO_PASSWORD={$password}";
        // The whole value: a quoted one may span lines.
        $assignment = '/^DEMO_PASSWORD=(?:"(?:\\\\.|[^"\\\\])*"|\'[^\']*\'|[^\n]*)/m';
        $contents = preg_match($assignment, $contents)
            ? preg_replace($assignment, $line, $contents)
            : rtrim($contents, "\n").($contents === '' ? '' : "\n")."{$line}\n";

        file_put_contents($env, $contents);

        $this->components->warn("DEMO_PASSWORD was not set. The demo accounts use {$password}, now saved in .env.");
    }

    /** @param  Collection<array-key, class-string>  $seeders */
    private function seed(Collection $seeders): bool
    {
        $after = $seeders->map(
            fn (string $seeder): array => collect((new ReflectionClass($seeder))
                ->getAttributes(SeedAfter::class))
                ->flatMap(fn (ReflectionAttribute $attribute): array => $attribute->newInstance()->modules)
                ->all()
        );

        foreach (DependencyOrder::sort($seeders->keys()->all(), $after->all()) as $name) {
            $seeder = $seeders[$name];

            $seeded = false;

            $this->components->task(
                "{$name} ".class_basename($seeder),
                function () use ($seeder, &$seeded): bool {
                    // Asked once above; db:seed would ask again for every module.
                    return $seeded = $this->call('db:seed', ['--class' => $seeder, '--force' => true]) === self::SUCCESS;
                },
            );

            // The modules after this one may build on its data.
            if (! $seeded) {
                return false;
            }
        }

        return true;
    }
}
