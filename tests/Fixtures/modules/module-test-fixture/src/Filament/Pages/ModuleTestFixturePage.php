<?php

namespace Modules\ModuleTestFixture\Filament\Pages;

use Filament\Pages\Page;

/** Found only if the module's plugin points discovery at this folder and namespace. */
class ModuleTestFixturePage extends Page
{
    protected static bool $shouldRegisterNavigation = false;
}
