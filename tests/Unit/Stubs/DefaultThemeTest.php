<?php

namespace Saucebase\Core\Tests\Unit\Stubs;

use PHPUnit\Framework\TestCase;

/**
 * The themes module's "Default" theme and this stylesheet are the same theme: production serves
 * only the stylesheet, so a value missing here shows in development and not to users.
 */
class DefaultThemeTest extends TestCase
{
    public function test_the_default_theme_raises_its_buttons(): void
    {
        $css = file_get_contents(dirname(__DIR__, 3).'/stubs/stack/css/theme.css');
        preg_match('/^:root \{(.*?)^\}/ms', $css, $root);

        $this->assertStringContainsString('--button-edge: 3px;', $root[1]);
    }
}
