# SEIKO System V2

**SEIKO Uniforms and Tailors** manages orders, garment specifications, production handoffs, labels, deliveries and billing.

[Application](https://seiko-system-v2-app.jinampanc.workers.dev/?business=seiko) · [CI checks](https://github.com/jinampanc-pixel/SEIKO-System-V2/actions/workflows/ci.yml) · [Production deployment](https://github.com/jinampanc-pixel/SEIKO-System-V2/actions/workflows/deploy-cloudflare.yml) · [Cloud backup](https://github.com/jinampanc-pixel/SEIKO-System-V2/actions/workflows/business-backup.yml)

## Project guide

| Area | Location |
| --- | --- |
| Application and business rules | [App](app/) · [Domain logic](app/lib/) |
| Production storage | [D1 migrations](migrations/) · [Storage guide](docs/STAGE_2_STORAGE.md) |
| Releases and maintenance | [Scripts](scripts/) · [Workflows](.github/workflows/) |
| Verification | [Tests](tests/) |
| Design and history | [Architecture](docs/architecture/) · [Documentation](docs/) |
| Development guidelines | [Working agreement](AGENTS.md) |

## Technology

- React 19
- Vinext
- Vite 8
- Cloudflare Workers / Wrangler
- Node.js `>=22.13.0`

## Local development

Install exactly from the committed lockfile and start the development server:

```bash
npm ci
npm run dev
```

If a generated Vite RSC cache file under `.vite-cache/deps_rsc/` fails to parse, stop the dev server and clear generated caches before changing application source. Do not edit generated cache files.

## Validation

Before a change is considered ready:

```bash
npm run lint
npm test
```

Linting enforces TypeScript, React, React Hooks, accessibility and Next.js rules. The test script runs repository contract tests, performs the production build, and then validates rendered HTML routes.

Stage the intended changes and run `node scripts/check-changes.mjs --staged` to check whitespace and parse only staged JavaScript and TypeScript using the installed compiler. Use `--check` for the working tree. These checks do not run builds or test suites. GitHub runs validation after push and reuses the Playwright download for the same lockfile, OS and architecture. CI uses focused checks for navigation and selected order, catalog and production interface files. Application changes still run lint, a production build and rendered-page checks. Documentation-only edits skip installation and browser tests. Changes to data, billing logic, workflows, dependencies, unfamiliar paths or more than two areas run the full suite. A missing or unsuccessful parent CI run also forces the full suite.

The release workflow still requires successful CI on the exact current main commit. Daily encrypted backups run independently.

## Architecture discipline

Application state and business rules belong in the owning React/domain module. Small DOM enhancement adapters are mounted centrally by `app/app-enhancements.tsx`; shared mutation scheduling lives in `app/lib/dom-enhancement.ts`. New business logic should not be added as another global DOM patch.

Browser state that belongs to one business must remain partitioned by business. Existing helpers such as `businessStorageKey()` and `orderStoreKey()` are preferred over ad-hoc local-storage keys.

The existing layered CSS around Orders and Labels should only be consolidated when equivalent visual-regression coverage exists. Functional refactors must not silently change label geometry, printing dimensions, workspace behavior, or navigation.

## Cloudflare deployment

The Cloudflare Worker configuration is in `wrangler.jsonc` and the application provides:

```bash
npm run deploy:cloudflare
```

A manual GitHub Actions production workflow is available at `.github/workflows/deploy-cloudflare.yml`.

The workflow requires these GitHub repository secrets:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Once those secrets exist, run the **Deploy SEIKO to Cloudflare** workflow from GitHub Actions. It verifies that the exact commit passed CI on main, installs locked dependencies and builds once. It checks main again before the D1 export, migrations and Worker deployment. Wait for deployment to finish before updating main.

Do not commit Cloudflare credentials or local `.env` values.

## ChatGPT Sites project

The repository also carries `.openai/hosting.json` for the linked ChatGPT Sites project. That project metadata is separate from the Cloudflare Worker production deployment and should not be treated as a replacement for GitHub `main` as the source of truth.
