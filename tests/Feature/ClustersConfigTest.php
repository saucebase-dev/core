<?php

namespace Saucebase\Core\Tests\Feature;

use Saucebase\Core\Tests\TestCase;

/**
 * Core turns module clusters on by default; an app that sets
 * `filament.modules.clusters` in its own config keeps its value.
 */
class ClustersConfigTest extends TestCase
{
    protected function defineEnvironment($app): void
    {
        parent::defineEnvironment($app);

        $app['config']->set('filament.modules.clusters.enabled', false);
    }

    public function test_the_app_can_turn_clusters_off(): void
    {
        $this->assertFalse(config('filament.modules.clusters.enabled'));
        $this->assertFalse(config('filament.modules.clusters.use-top-navigation'));
    }
}
