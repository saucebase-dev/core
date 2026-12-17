<?php

namespace Saucebase\Core\Tests\Unit\Stubs;

use PHPUnit\Framework\TestCase;

/**
 * Text colours come from the theme, whole. Each theme's token pairs reach 4.5:1 (the
 * themes module tests them); fading one (`text-primary/70`) or swapping in a fixed palette
 * colour (`text-yellow-600`) into navigation undoes that on some theme or mode.
 */
class ThemeContrastTest extends TestCase
{
    public function test_stubs_draw_text_in_whole_theme_colours(): void
    {
        $stubs = dirname(__DIR__, 3).'/stubs';
        $files = ["{$stubs}/app/routes/navigation.php"];
        foreach (['vue', 'react'] as $stack) {
            $tree = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator("{$stubs}/stack/{$stack}/js", \FilesystemIterator::SKIP_DOTS));
            foreach ($tree as $file) {
                if (preg_match('/(?<!\.stories)\.(vue|tsx)$/', $file->getFilename()) && ! str_contains($file->getPathname(), '/node_modules/')) {
                    $files[] = $file->getPathname();
                }
            }
        }

        $offending = [];
        foreach ($files as $file) {
            // Navigation items have no per-mode pair, so they take theme colours only.
            $pattern = str_ends_with($file, 'navigation.php')
                ? '/\btext-(?:primary|primary-foreground|sidebar-foreground|link)\/\d+|\btext-[a-z]+-\d{2,3}\b/'
                : '/\btext-(?:primary|primary-foreground|sidebar-foreground|link)\/\d+/';
            if (preg_match_all($pattern, file_get_contents($file), $m)) {
                $offending[str_replace($stubs.'/', '', $file)] = array_values(array_unique($m[0]));
            }
        }

        $this->assertSame([], $offending);
    }
}
