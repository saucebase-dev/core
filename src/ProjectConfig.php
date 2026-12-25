<?php

namespace Saucebase\Core;

class ProjectConfig
{
    /** @var array<string, mixed>|null */
    private ?array $data = null;

    public function getFramework(): ?string
    {
        return $this->load()['framework'] ?? null;
    }

    /** A checkout of Saucebase itself: both frameworks side by side, the UI read from core. */
    public function isContributor(): bool
    {
        return ($this->load()['contributor'] ?? false) === true;
    }

    /** The template a template workspace develops (its folder under modules/). */
    public function template(): ?string
    {
        return $this->load()['template'] ?? null;
    }

    /** Names the template this app builds, in saucebase.json. */
    public function setTemplate(string $template): void
    {
        $this->save([...$this->load(), 'template' => $template]);
    }

    /** @return list<string> Modules (folder names) `composer update` leaves alone: the module installer reads the same list. */
    public function skippedUpdates(): array
    {
        return array_values(array_filter((array) ($this->load()['skip-updates'] ?? []), is_string(...)));
    }

    /** @param  string[]  $modules */
    public function setSkippedUpdates(array $modules): void
    {
        $modules = array_values(array_unique($modules));
        sort($modules);

        $data = $this->load();
        unset($data['skip-updates']);

        $this->save($modules === [] ? $data : [...$data, 'skip-updates' => $modules]);
    }

    /** Whether pages may render on the server. On unless the project turned it off. */
    public function ssr(): bool
    {
        return ($this->load()['ssr'] ?? true) !== false;
    }

    /** @param  array<string, mixed>  $data */
    private function save(array $data): void
    {
        $path = base_path('saucebase.json');

        // Reading treats a malformed file as empty; writing over it would lose the settings in it.
        if (is_file($path) && ! json_validate((string) file_get_contents($path))) {
            throw new \RuntimeException('saucebase.json is not valid JSON. Fix it, then run this again.');
        }

        $json = json_encode((object) $data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);

        $this->data = $data;

        file_put_contents($path, $json."\n");
    }

    /** @return array<string, mixed> */
    private function load(): array
    {
        if ($this->data === null) {
            $this->data = @json_decode((string) @file_get_contents(base_path('saucebase.json')), true) ?? [];
        }

        return $this->data;
    }
}
