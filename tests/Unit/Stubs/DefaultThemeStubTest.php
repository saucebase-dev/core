<?php

namespace Saucebase\Core\Tests\Unit\Stubs;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * New apps start from the Themes module's `default` theme, the website's theme, with
 * its contrast fixed to WCAG AA. These are the values that fix set, per selector.
 */
class DefaultThemeStubTest extends TestCase
{
    private const string CSS = __DIR__.'/../../../stubs/stack/css/';

    /** @return array<string, array{string, string, string}> */
    public static function tokens(): array
    {
        return [
            'light primary' => [':root', '--primary', 'oklch(0.5068 0.1679 286.902)'],
            'light muted text' => [':root', '--muted-foreground', 'oklch(0.4935 0.0234 264.3637)'],
            'light destructive' => [':root', '--destructive', 'oklch(0.5443 0.2078 25.3313)'],
            'light input' => [':root', '--input', 'oklch(0.6131 0.00889 264.603)'],
            'light sidebar text' => [':root', '--sidebar-foreground', 'oklch(0.2911 0 0)'],
            'light radius' => [':root', '--radius', '0.5rem'],
            'light radius-lg' => [':root', '--radius-lg', '0.5rem'],
            'sans font' => [':root', '--font-sans', '"Outfit", "Outfit Fallback", sans-serif'],
            'serif font' => [':root', '--font-serif', '"Source Serif 4", "Source Serif 4 Fallback", serif'],
            'dark card' => ['.dark', '--card', 'oklch(0.2850 0.0301 268.6365)'],
            'dark muted text' => ['.dark', '--muted-foreground', 'oklch(0.7905 0 0)'],
            'dark primary' => ['.dark', '--primary', 'oklch(0.7643 0.1679 286.902)'],
            'dark primary text' => ['.dark', '--primary-foreground', 'oklch(0.2598 0.0306 262.6666)'],
            'dark destructive' => ['.dark', '--destructive', 'oklch(0.7550 0.1378 25.3313)'],
            'dark destructive text' => ['.dark', '--destructive-foreground', 'oklch(0.2598 0.0306 262.6666)'],
            'dark input' => ['.dark', '--input', 'oklch(0.5443 0.0301 269.7337)'],
            'dark ring' => ['.dark', '--ring', 'oklch(0.5505 0.1656 267.8352)'],
            'dark sidebar ring' => ['.dark', '--sidebar-ring', 'oklch(0.5505 0.1656 267.8352)'],
        ];
    }

    #[DataProvider('tokens')]
    public function test_the_theme_sets_the_default_themes_value(string $selector, string $token, string $value): void
    {
        $this->assertSame($value, $this->tokensOf($selector)[$token] ?? null);
    }

    public function test_no_token_keeps_the_old_radius(): void
    {
        $this->assertStringNotContainsString('1.225rem', (string) file_get_contents(self::CSS.'theme.css'));
    }

    public function test_the_app_declares_the_size_matched_fallback_fonts(): void
    {
        $css = (string) file_get_contents(self::CSS.'app.css');

        $this->assertMatchesRegularExpression("/font-family: 'Outfit Fallback';\s*src: local\('Arial'\);/", $css);
        $this->assertMatchesRegularExpression("/font-family: 'Source Serif 4 Fallback';\s*src: local\('Georgia'\);/", $css);
    }

    /** @return array<string, string> */
    private function tokensOf(string $selector): array
    {
        $css = (string) file_get_contents(self::CSS.'theme.css');
        preg_match('/^'.preg_quote($selector, '/').'\s*\{(.*?)^\}/ms', $css, $block);
        preg_match_all('/^\s*(--[\w-]+):\s*(.+?);\s*$/m', $block[1] ?? '', $pairs, PREG_SET_ORDER);

        return array_column($pairs, 2, 1);
    }
}
