<?php

namespace Saucebase\Core\Tests\Unit\Stubs;

use PHPUnit\Framework\TestCase;

/**
 * The app shell paints the page before the stylesheet loads. Its colours copy the
 * theme's `--background`, so a theme change that misses them flashes the old one.
 */
class AppShellBackgroundTest extends TestCase
{
    public function test_the_shell_paints_the_themes_background_before_css_loads(): void
    {
        $stubs = dirname(__DIR__, 3).'/stubs/stack';
        preg_match_all('/--background:\s*([^;]+);/', file_get_contents($stubs.'/css/theme.css'), $theme);
        [$light, $dark] = $theme[1];

        foreach (['vue', 'react'] as $stack) {
            $shell = file_get_contents("{$stubs}/{$stack}/views/app.blade.php");

            $this->assertStringContainsString("html { background-color: {$light}; }", $shell, $stack);
            $this->assertStringContainsString("html.dark { background-color: {$dark}; }", $shell, $stack);
        }
    }
}
