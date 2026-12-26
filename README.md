# Saucebase Core

[![Latest Version](https://img.shields.io/packagist/v/saucebase/core.svg)](https://packagist.org/packages/saucebase/core)
[![Downloads](https://img.shields.io/packagist/dt/saucebase/core.svg)](https://packagist.org/packages/saucebase/core)
[![Tests](https://github.com/saucebase-dev/core/actions/workflows/run-tests.yml/badge.svg)](https://github.com/saucebase-dev/core/actions/workflows/run-tests.yml)
[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=saucebase-dev_core&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=saucebase-dev_core)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> [!TIP]
> **Full documentation:** [docs.saucebase.dev](https://docs.saucebase.dev/) · **Guide for AI agents:** [for-agents.md](https://docs.saucebase.dev/for-agents.md)

The Laravel package every [Saucebase](https://github.com/saucebase-dev/saucebase) app runs on. Saucebase is the AI-ready Laravel SaaS kit: a Vue or React app with an admin panel, built from modules you add as you need them.

Core is the part every app shares. It installs the starter UI into your app, loads the modules, and gives them one place to plug into: navigation, settings, the sitemap, the admin panel and the AI agent's guidelines. A module adds a feature; core is what makes the modules fit together.

## What core ships

**The starter UI**, copied into your app by `saucebase:install` and yours from then on:

- Vue 3 or React 19 on Inertia.js, TypeScript, Tailwind CSS 4 and shadcn components
- Layouts, header, sidebar, footer, home, dashboard, terms, privacy and error pages
- Light and dark mode, a language selector, toasts and dialogs
- Storybook stories for the components, and a design system page for colours and type

**The module system**, on [internachi/modular](https://github.com/InterNACHI/modular):

- Modules are Composer packages that install into `modules/`, where their code is yours to change
- `saucebase:module-install` requires a module and sets it up: patches, migrations, seeders and its own install steps
- `saucebase:module-remove` takes one out again, and leaves its data in the database
- Each module's frontend loads with the app, on Vue or React

**Shared services modules plug into:**

| Service | What a module does with it |
| --- | --- |
| Navigation | Adds links to the landing header, the app sidebar and the user menu |
| Settings | Adds a panel to the user's settings modal (`SettingsSection`), or a site-wide page to the admin |
| Admin panel | Registers its Filament resources, pages and dashboard widgets |
| Sitemap | Adds its public URLs |
| Home | Decides where a user lands after signing in or registering |
| Toasts | Flashes a message from PHP that the UI shows |
| Translations | Ships its own strings, exported for the frontend |

**Site settings** in the admin panel: general, SEO and localization. Roles and permissions come from spatie/laravel-permission.

**Guidelines for AI agents.** Core and every module ship [Laravel Boost](https://github.com/laravel/boost) guidelines and skills. Run `boost:install`, `modules:boost`, then `boost:update`, and Claude Code, Cursor or any coding agent reads how each part works before it writes code. See [AI agents](https://docs.saucebase.dev/core/ai-agents/).

## Install

The quickest way is a new app with everything set up:

```bash
curl -fsSL https://install.saucebase.dev | bash
```

Into a new Laravel app:

```bash
composer config allow-plugins.saucebase/module-installer true
composer require saucebase/core
composer require --dev saucebase/laravel-playwright
php artisan saucebase:install vue   # or react
npm install && npm run build
php artisan migrate --seed
```

`saucebase:install` copies the starter UI and a few files into the app, which owns them from then on. It asks before replacing files unless you pass `--force`. Then add modules, starting with auth for the sign-in pages:

```bash
php artisan saucebase:module-install auth
```

### With an AI agent

Paste this into Claude Code, Cursor or any coding agent, from the root of a Laravel app:

```text
Add Saucebase to this Laravel app. Run
`composer config allow-plugins.saucebase/module-installer true`,
`composer require saucebase/core`,
`composer require --dev saucebase/laravel-playwright`,
`php artisan saucebase:install vue --force`, then
`npm install`, `npm run build` and `php artisan migrate --seed`.
Tell me if any step fails.
```

## Commands

| Command | What it does |
| --- | --- |
| `saucebase:install {vue\|react}` | Installs the starter UI into the app |
| `saucebase:module-install <module>` | Adds a module and sets it up |
| `saucebase:module-setup` | Applies patches, migrates and seeds installed modules |
| `saucebase:module-remove <module>` | Removes a module: reverses its patches and takes it out of Composer. Its tables stay |
| `saucebase:module-disable-updates <module>` | Keeps a module at its version when Composer updates. `saucebase:module-enable-updates` undoes it |
| `saucebase:recipe [module] [recipe]` | Creates a new module (recipe `basic`) or template (recipe `template`) |
| `modules:seed --state=<state>` | Seeds the installed modules, such as their demo data |
| `modules:demo-accounts` | Lists the demo accounts a state creates |
| `modules:boost` | Registers the modules' AI guidelines and skills with Laravel Boost |
| `saucebase:template-install <template>` | Installs a template into a new app: an app built from modules, with its own pages |
| `saucebase:template-capture [files...]` | Copies app files into the template you are building |

## Modules

| Module | What it does |
| --- | --- |
| [Auth](https://github.com/saucebase-dev/auth) | Login, registration, social login, passkeys, magic links and user admin |
| [Billing](https://github.com/saucebase-dev/billing) | Stripe checkout, subscriptions, trials, invoices and plan limits |
| [Blog](https://github.com/saucebase-dev/blog) | Posts, categories, tags, RSS and SEO |
| [Announcements](https://github.com/saucebase-dev/announcements) | Site-wide banners, scheduled and targeted |
| [Roadmap](https://github.com/saucebase-dev/roadmap) | A public roadmap with feature requests and upvotes |
| [Coming Soon](https://github.com/saucebase-dev/coming-soon) | A coming soon page while you build |
| [Themes](https://github.com/saucebase-dev/themes) | A visual theme editor with live preview |
| [AI Chat](https://github.com/saucebase-dev/ai-chat) | A streaming AI chat with web search, image generation and plan limits |

## Contributing

Work on core from the [contributor workspace](https://github.com/saucebase-dev/saucebase), which links this package into a full app. Setup is in its [CONTRIBUTING.md](https://github.com/saucebase-dev/saucebase/blob/main/CONTRIBUTING.md).

## License

MIT.
