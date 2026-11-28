# Card Club

The actual existing Card Club ChatGPT Site source, exported on 28 November 2026.
Source commit: `9bf4ca1c0df1e6361c20c3b00588ea7a6064cffc`, matching saved Site version 12.
The application code has not been recreated. The live Site was not modified or redeployed.

## Run and develop

Requires Node.js >=22.13.0 and npm. Windows, macOS and Linux are supported.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_tiresome_skrulls.sql
npm run dev
```

Open the local URL printed by the development server (normally http://localhost:5173).
Apply the initial SQL only once per local database. Development and built previews share `.wrangler/state`.
Use `npm start` to preview the built Worker locally. Run `npm run build` after production code changes.

Game rules and state live in `game/`; the React interface is in `app/`; `worker/index.ts` routes multiplayer API requests to D1-backed room storage. `db/schema.ts` and `drizzle/` contain the database schema and migration. Assets, fonts and their licenses are in `public/`. Dependency versions are captured in `package.json` and `package-lock.json`.

```sh
node --test tests/engine.test.mjs tests/bridge.test.mjs tests/trio.test.mjs tests/invite.test.mjs
node tests/multiplayer.mjs
```

The multiplayer integration test requires installed dependencies and a successful build. It creates isolated test storage.

## Independent hosting

The existing backend targets Cloudflare Workers and D1. A static-only host cannot run multiplayer rooms. Independent hosting requires your own Cloudflare account and D1 database; it does not require redeploying the original ChatGPT Site.

1. Install dependencies and build with the commands above.
2. The tracked `wrangler.json` configures Worker `card-club` and the owner's independently created D1 database, bound as `DB`. Local development uses local D1 storage. To host a fork, replace the database ID with your own.
3. Authenticate your local Wrangler CLI with `npx wrangler login`.
4. Initialize your remote database once, unless you already created the `rooms` table in the dashboard:

```sh
npx wrangler d1 execute DB --remote --config wrangler.json --file drizzle/0000_tiresome_skrulls.sql
```

5. Deploy to your own account:

```sh
npx wrangler deploy --config dist/server/wrangler.json
```

For Cloudflare Workers Builds, import `b-ward/card-club` from GitHub. Set Worker name `card-club`, production branch `main`, root directory to the repository root, build command `npm run build`, and deploy command `npx wrangler deploy --config dist/server/wrangler.json`. Leave non-production branch builds disabled until a separate staging database is configured. The `.node-version` file selects Node 22.16.0. Cloudflare installs dependencies from the npm lockfile. The database schema must be initialized before playing multiplayer; deployment does not replay the initial SQL.

The `.openai/hosting.json` file is retained for provenance. Its project ID identifies the original Site and is not a credential. Independent Cloudflare configuration is now read from `wrangler.json`. Do not use Sites publishing commands against the original project ID.

ChatGPT's hosted identity injection, sign-in endpoints, connector dispatch, access controls and managed infrastructure are platform services, not application source. Their generic helper code is included, but these services do not transfer to an independent Worker. Card Club room access uses its own generated seat tokens; audit and replace platform integrations if you enable features that depend on them. Never trust visitor-supplied identity headers as authenticated identity on an independent host.

## Export scope and exclusions

Every tracked file at the source commit above was exported. The original starter documentation is preserved as `README.sites.md`. Subsequent independent-hosting changes add Wrangler configuration and a Node version file, and adapt Vite to use that configuration. Game rules and application behavior remain unchanged.

Included: frontend, backend Worker, game engines, local development and build helpers, database schema and SQL migration, tests, assets, dependency lockfile, and tracked configuration.

Not exported: live D1 database rows (active rooms and session state), browser-local saved state, deployed runtime secrets/environment values, credentials, platform-owned authentication/connector/hosting services, original Git history, and generated build/dependency directories. No live database export capability is exposed by the available Sites tools. Dependencies and build output are reproducible from the included lockfile and source; independent deployment has not been performed or verified by this export.

No environment files, API keys or credentials are needed for the ordinary local game setup. Configure any future secrets with your host's secret manager, never source control. See `README.sites.md` for the original detailed framework and development notes.
