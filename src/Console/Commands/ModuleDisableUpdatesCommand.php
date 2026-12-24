<?php

namespace Saucebase\Core\Console\Commands;

use Illuminate\Console\Command;
use Saucebase\Core\Console\Traits\InstallsSaucebasePackages;
use Saucebase\Core\ProjectConfig;

/** Lists modules under `skip-updates` in saucebase.json. The module installer plugin keeps those at their version. */
class ModuleDisableUpdatesCommand extends Command
{
    use InstallsSaucebasePackages;

    protected $signature = 'saucebase:module-disable-updates {modules* : Module names (billing)}';

    protected $description = 'Keep Saucebase modules at their current version when Composer updates';

    public function handle(ProjectConfig $config): int
    {
        $modules = $this->argument('modules');
        $locked = $this->lockedPackages();
        $unknown = array_diff($modules, array_keys($locked));

        if ($unknown !== []) {
            $this->components->error('Not installed: '.implode(', ', $unknown).'. Nothing was changed.');

            return self::FAILURE;
        }

        $config->setSkippedUpdates([...$config->skippedUpdates(), ...$modules]);

        foreach ($modules as $module) {
            $this->components->info("{$module} stays at {$locked[$module]['version']}.");
        }

        $this->components->warn('That includes security fixes. To update again: php artisan saucebase:module-enable-updates '.implode(' ', $modules));

        return self::SUCCESS;
    }
}
