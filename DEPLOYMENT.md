# Dashboard Deployment

Production CI/CD, release workflows, webhook receiver config, GitHub environment settings, D1 backups, and rollback instructions are consolidated in **`solvePao/solvepao-infra`**:

- Unified runbook: [`solvepao-infra/docs/DEPLOYMENT.md`](../solvepao-infra/docs/DEPLOYMENT.md)
- Release workflow: `solvePao/solvepao-infra/.github/workflows/dashboard-release.yml`
- Webhook receiver: `solvePao/solvepao-infra/webhook-receivers/dashboard/`

## App-Local Config & Commands

- Frontend (`dashboard-homehub`, `homehub.solvepao.com`): [frontend/cloudflare.config.ts](frontend/cloudflare.config.ts)
- Mobile (`dashboard-nest`, `nest.solvepao.com`): [mobile/cloudflare.config.ts](mobile/cloudflare.config.ts)
- Backend API (`backend-production`, `dashboard-api.solvepao.com`, D1 `dashboard`): [backend/cloudflare.config.ts](backend/cloudflare.config.ts) & [backend/wrangler.config.ts](backend/wrangler.config.ts)
- Untrusted CI: [.github/workflows/cloudflare.yml](.github/workflows/cloudflare.yml) (runs on `solvepao-ci` in isolated K3s `runners-ci` namespace using parallel official `rust:1-bookworm` `build-api` ‖ `node:26-bookworm` `build-web` → `validate-api`). Uses repo variable `GOOGLE_CLIENT_ID`.

```sh
pnpm install --frozen-lockfile
pnpm --dir frontend install --frozen-lockfile
pnpm --dir mobile install --frozen-lockfile
export VITE_API_URL=https://dashboard-api.solvepao.com
export VITE_GOOGLE_CLIENT_ID='<production client ID>'
pnpm build:frontend && pnpm build:mobile && pnpm build:api
pnpm validate:api && pnpm validate:frontend && pnpm validate:mobile
```
