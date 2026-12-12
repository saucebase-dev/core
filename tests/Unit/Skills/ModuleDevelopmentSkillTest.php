<?php

namespace Saucebase\Core\Tests\Unit\Skills;

use PHPUnit\Framework\TestCase;

/**
 * Agents copy the skill's examples as they are. The middleware prefixes a crumb's
 * title with `breadcrumbs.` and the layout translates it, so a translated title
 * renders as a raw key like `breadcrumbs.Roadmap`.
 */
class ModuleDevelopmentSkillTest extends TestCase
{
    public function test_the_breadcrumb_example_pushes_a_translation_key_and_shows_its_lang_file(): void
    {
        $skill = (string) file_get_contents(__DIR__.'/../../../resources/boost/skills/saucebase-module-development/SKILL.md');

        $this->assertStringNotContainsString("push(__('Roadmap')", $skill);
        $this->assertStringContainsString("\$trail->push('roadmap', route('roadmap.index'));", $skill);
        $this->assertStringContainsString('lang/en/breadcrumbs.php', $skill);
        $this->assertStringContainsString("'roadmap' => 'Roadmap',", $skill);
    }
}
