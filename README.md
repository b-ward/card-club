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
2. Authenticate your local Wrangler CLI with `npx wrangler login`.
3. Create your own database with `npx wrangler d1 create card-club` and retain the returned database ID.
4. Copy the generated `dist/server/wrangler.json` to `dist/server/wrangler.independent.json`. Keep its generated entrypoint, asset settings and compatibility settings. Set a unique Worker `name` and replace the placeholder D1 entry with binding `DB`, your database name and database ID. Do not commit account-specific credentials. Recreate this independent configuration after rebuilding, or automate that step in your own deployment pipeline.
5. Initialize your new remote database:

```sh
npx wrangler d1 execute DB --remote --config dist/server/wrangler.independent.json --file drizzle/0000_tiresome_skrulls.sql
```

6. Deploy to your own account:

```sh
npx wrangler deploy --config dist/server/wrangler.independent.json
```

The `.openai/hosting.json` file is retained for provenance and the existing build integration. Its project ID identifies the original Site and is not a credential. Do not use Sites publishing commands against it when independently hosting.

ChatGPT's hosted identity injection, sign-in endpoints, connector dispatch, access controls and managed infrastructure are platform services, not application source. Their generic helper code is included, but these services do not transfer to an independent Worker. Card Club room access uses its own generated seat tokens; audit and replace platform integrations if you enable features that depend on them. Never trust visitor-supplied identity headers as authenticated identity on an independent host.

## Export scope and exclusions

Every tracked file at the source commit above is included. The original starter documentation is preserved as `README.sites.md`. This README and the export-directory ignore rule are the only export additions/changes.

Included: frontend, backend Worker, game engines, local development and build helpers, database schema and SQL migration, tests, assets, dependency lockfile, and tracked configuration.

Not exported: live D1 database rows (active rooms and session state), browser-local saved state, deployed runtime secrets/environment values, credentials, platform-owned authentication/connector/hosting services, original Git history, and generated build/dependency directories. No live database export capability is exposed by the available Sites tools. Dependencies and build output are reproducible from the included lockfile and source; independent deployment has not been performed or verified by this export.

No environment files, API keys or credentials are needed for the ordinary local game setup. Configure any future secrets with your host's secret manager, never source control. See `README.sites.md` for the original detailed framework and development notes.
