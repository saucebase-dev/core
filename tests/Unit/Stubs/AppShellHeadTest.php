<?php

namespace Saucebase\Core\Tests\Unit\Stubs;

use PHPUnit\Framework\TestCase;

/**
 * A link crawler may read only the start of a page, and the route list that `@routes`
 * prints grows with the app (30 KB on saucebase.dev): the share tags go above it.
 */
class AppShellHeadTest extends TestCase
{
    public function test_the_head_tags_come_before_the_route_list(): void
    {
        foreach (['vue', 'react'] as $stack) {
            $shell = file_get_contents(dirname(__DIR__, 3)."/stubs/stack/{$stack}/views/app.blade.php");

            $this->assertMatchesRegularExpression('/<x-inertia::head>.*^\s*@routes$/ms', $shell, $stack);
        }
    }
}
