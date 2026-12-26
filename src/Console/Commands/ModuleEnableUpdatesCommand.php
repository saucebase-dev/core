<?php

namespace Saucebase\Core\Console\Commands;

use Illuminate\Console\Command;
use Saucebase\Core\Console\Traits\InstallsSaucebasePackages;
use Saucebase\Core\ProjectConfig;

/** Undoes `saucebase:module-disable-updates`. The update itself is left to the developer. */
class ModuleEnableUpdatesCommand extends Command
{
    use InstallsSaucebasePackages;

    protected $signature = 'saucebase:module-enable-updates {modules* : Module names (billing)}';

    protected $description = 'Let Composer update Saucebase modules again';

    public function handle(ProjectConfig $config): int
    {
        $modules = $this->argument('modules');
        $locked = $this->lockedPackages();
        // A listed module that was removed since can still be taken off the list.
        $unknown = array_diff($modules, array_keys($locked), $config->skippedUpdates());

        if ($unknown !== []) {
            $this->components->error('Not installed: '.implode(', ', $unknown).'. Nothing was changed.');

            return self::FAILURE;
        }

        $config->setSkippedUpdates(array_diff($config->skippedUpdates(), $modules));

        $this->components->info('Updates are on again for: '.implode(', ', $modules).'.');

        if (($packages = array_column(array_intersect_key($locked, array_flip($modules)), 'name')) !== []) {
            $this->components->bulletList(['Get the newest version: composer update '.implode(' ', $packages)]);
        }

        return self::SUCCESS;
    }
}
