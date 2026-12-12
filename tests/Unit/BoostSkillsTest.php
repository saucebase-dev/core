<?php

namespace Saucebase\Core\Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Core's guidelines and skills reach every app through Boost, which installs only the
 * skills core ships. A skill they name that lives elsewhere (a checkout's own `.ai/`)
 * is one the agent never finds.
 */
class BoostSkillsTest extends TestCase
{
    public function test_every_skill_core_names_ships_with_core(): void
    {
        $boost = dirname(__DIR__, 2).'/resources/boost';
        $files = [...glob($boost.'/guidelines/*.md'), ...glob($boost.'/skills/*/SKILL.md')];

        $guidance = implode("\n", array_map(file_get_contents(...), $files));

        $this->assertStringNotContainsString('.ai/', $guidance, 'An app has no .ai/ folder of Saucebase files.');

        preg_match_all('/`(saucebase-[a-z-]+-development)`/', $guidance, $matches);
        // The skill a recipe writes into a new module, not one of core's.
        $skills = array_diff(array_unique($matches[1]), ['saucebase-example-development']);

        $this->assertNotEmpty($skills);

        foreach ($skills as $skill) {
            $this->assertFileExists("{$boost}/skills/{$skill}/SKILL.md", "Core names `{$skill}` but does not ship it.");
        }
    }
}
