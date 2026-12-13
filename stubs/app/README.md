# My Saucebase App

Built with [Saucebase](https://github.com/saucebase-dev/saucebase), on Laravel and Inertia.

## Start

| Installed with | Open the app |
| --- | --- |
| Herd or Lerd | Herd serves `https://<folder>.test`. Lerd serves `https://<folder>.test` (`http://` if installed with `--ssl=no`; `lerd secure <folder>` adds HTTPS). With Lerd's DNS off it serves `http://<folder>.localhost`, without HTTPS. Run `npm run dev` for live reload. |
| Native | `composer dev` (app, queue, logs and Vite), then open the URL it prints. |
| Docker | `docker compose up -d`, then open `APP_URL` from `.env`. Logs: `docker compose logs -f`. Stop: `docker compose down`. |

**On Docker, run every `php artisan` and `composer` command inside the container:**
`docker compose exec app php artisan …`. Or use `task artisan -- …`, which adds the prefix for you.

## Sign in

With the showcase state, sign in as `chef@saucebase.dev`, a full admin. Every showcase account uses the
password saved in `.env` as `DEMO_PASSWORD`. The admin panel is at `/admin`.

Reload the showcase data with `task db:reset:showcase`.

## Modules

```bash
php artisan saucebase:module-install          # pick from the list
php artisan saucebase:module-install billing  # or name them
npm install && npm run build
```

## Tasks

[Task](https://taskfile.dev) runs the common commands. `task --list` shows them all, including each
installed module's own.

## Tests

```bash
php artisan test    # PHPUnit
npm run test:e2e    # Playwright
```

**`npm run test:e2e` runs on its own server and database**, from `.env.e2e`, so your app's data stays untouched. `saucebase:install` creates it, a copy of `.env` with its own SQLite database and port. Run `php artisan playwright:env` to create it again.

## Learn more

- [Saucebase](https://github.com/saucebase-dev/saucebase)
- [Modules](https://github.com/orgs/saucebase-dev/repositories)
