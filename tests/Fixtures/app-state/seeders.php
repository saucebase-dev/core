<?php

// The app's own state seeders, for SeedModulesCommandTest and DemoAccountsCommandTest. Their
// states (`launch`, `tour`) are no fixture module's, so loading this file changes no other test.

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Saucebase\Core\Attributes\DemoAccount;
use Saucebase\Core\Tests\Feature\SeedModulesCommandTest;

/** The `launch` state: only the app has it, and it creates no account. */
class LaunchDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        SeedModulesCommandTest::$ran[] = 'app launch';
    }
}

/** The `tour` state: the app's and a module's, with an account to sign in with. */
#[DemoAccount('tour@example.com', 'the whole app', featured: true)]
class TourDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        SeedModulesCommandTest::$ran[] = 'app tour';
    }
}

namespace Modules\Omega\Database\Seeders;

use Illuminate\Database\Seeder;
use Saucebase\Core\Tests\Feature\SeedModulesCommandTest;

class TourOmegaDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        SeedModulesCommandTest::$ran[] = 'omega tour';
    }
}
