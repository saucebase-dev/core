<?php

namespace Saucebase\Core\Tests\Unit\Filament;

use Filament\Facades\Filament;
use Filament\Panel;
use Modules\ModuleTestFixture\Filament\ModuleTestFixturePlugin;
use Modules\ModuleTestFixture\Filament\Pages\ModuleTestFixturePage;
use Saucebase\Core\Tests\Concerns\InteractsWithFixtureModules;
use Saucebase\Core\Tests\TestCase;

/**
 * A module plugin points Filament discovery at the module's own folders and namespace.
 * A wrong path or namespace registers nothing and fails silently, so both are asserted.
 *
 * The fixture's name is two words: its folder (`module-test-fixture`) and its namespace
 * (`ModuleTestFixture`) differ, so neither can be derived from the other by casing alone.
 */
class ModulePluginTest extends TestCase
{
    use InteractsWithFixtureModules;

    public function test_pages_resources_and_widgets_are_discovered_in_the_module(): void
    {
        $panel = $this->registerPlugin();
        $src = module_path('module-test-fixture', 'src').DIRECTORY_SEPARATOR.'Filament'.DIRECTORY_SEPARATOR;

        $this->assertSame([$src.'Pages'], $panel->getPageDirectories());
        $this->assertSame(['Modules\\ModuleTestFixture\\Filament\\Pages'], $panel->getPageNamespaces());
        $this->assertSame([$src.'Resources'], $panel->getResourceDirectories());
        $this->assertSame(['Modules\\ModuleTestFixture\\Filament\\Resources'], $panel->getResourceNamespaces());
        $this->assertSame([$src.'Widgets'], $panel->getWidgetDirectories());
        $this->assertSame(['Modules\\ModuleTestFixture\\Filament\\Widgets'], $panel->getWidgetNamespaces());
    }

    public function test_the_admin_panel_has_the_modules_pages(): void
    {
        $this->assertContains(ModuleTestFixturePage::class, Filament::getPanel('admin')->getPages());
    }

    public function test_clusters_are_not_discovered_when_the_setting_is_missing(): void
    {
        config(['filament.modules.clusters' => []]);

        $this->assertSame([], $this->registerPlugin()->getClusterDirectories());
    }

    public function test_clusters_are_discovered_when_enabled(): void
    {
        config(['filament.modules.clusters.enabled' => true]);

        $panel = $this->registerPlugin();

        $this->assertSame(
            [module_path('module-test-fixture', 'src').DIRECTORY_SEPARATOR.'Filament'.DIRECTORY_SEPARATOR.'Clusters'],
            $panel->getClusterDirectories(),
        );
        $this->assertSame(['Modules\\ModuleTestFixture\\Filament\\Clusters'], $panel->getClusterNamespaces());
    }

    public function test_the_after_register_hook_runs(): void
    {
        $plugin = $this->plugin();
        $panel = Panel::make()->id('test');

        $plugin->register($panel);

        $this->assertSame($panel, $plugin->registeredOn);
    }

    private function registerPlugin(): Panel
    {
        $panel = Panel::make()->id('test');
        $this->plugin()->register($panel);

        return $panel;
    }

    /** Named after its parent, so the registry still finds its module. */
    private function plugin(): ModuleTestFixturePlugin
    {
        return new class extends ModuleTestFixturePlugin
        {
            public ?Panel $registeredOn = null;

            public function afterRegister(Panel $panel)
            {
                $this->registeredOn = $panel;
            }
        };
    }
}
