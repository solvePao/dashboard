# Cloudflare deployment

Production runs in the Solvepao Research account (`eb7edc81b33d5f40d1f026bfd37f3a49`).

| App | Worker | URL |
| --- | --- | --- |
| Frontend | dashboard-homehub | https://homehub.solvepao.com |
| Mobile web | dashboard-nest | https://nest.solvepao.com |
| API | backend-production | https://dashboard-api.solvepao.com |

## Tooling and local validation

Use Node 26, PNPM 12.30.1, and a stable Rust toolchain. Each application keeps its own dependency lockfile and workspace.

```sh
pnpm install --frozen-lockfile
pnpm --dir frontend install --frozen-lockfile
pnpm --dir mobile install --frozen-lockfile
rustup target add wasm32-unknown-unknown
cargo install worker-build --version 0.9.0 --locked
export VITE_API_URL=https://dashboard-api.solvepao.com
export VITE_GOOGLE_CLIENT_ID='<production client ID>'
pnpm build:frontend
pnpm build:mobile
pnpm build:api
pnpm validate:api
pnpm validate:frontend
pnpm validate:mobile
```

Production `cf` commands upload the prebuilt Build Output under `.cloudflare/output/`. Always build before a manual deploy. Local `cf dev` in `backend/` still runs `worker-build` automatically (configured in `backend/wrangler.config.ts`). Runtime secrets are never embedded into static assets.

## One-time account setup

1. In Google Cloud project `uday-yadav`, create the Web application OAuth client `Dashboard Production`, with JavaScript origin `https://homehub.solvepao.com`. No redirect URI is required for the existing Google Identity Services credential callback. Keep the existing development client intact. The OAuth audience must remain External / In production.
2. Set production Worker secrets using the explicit environment:

   ```sh
   pnpm exec cf workers secrets update GOOGLE_CLIENT_ID --worker backend-production
   pnpm exec cf workers secrets update JWT_SECRET --worker backend-production
   ```

   Use the same production client ID in the frontend and API. Generate the JWT secret using a cryptographically secure generator with at least 32 random bytes. Preserve it across releases. Do not commit secrets or reuse the development JWT secret.
3. Create a dedicated Cloudflare CI token restricted to the production account with Workers Scripts Edit, Workers Routes Edit, D1 Edit, Account Settings Read, and Zone Read for `solvepao.com`. Worker custom domains manage the requested DNS records; normal releases do not need general DNS Edit access.
4. Create the GitHub `production` environment and restrict deployment branches to `main`. Set its `CLOUDFLARE_API_TOKEN` secret and `CLOUDFLARE_ACCOUNT_ID` variable. Set the non-secret `GOOGLE_CLIENT_ID` repository variable as well, because the build job reads it before entering the production environment. Do not store the OAuth client secret or JWT secret in the workflow.
5. Before the first migration, export D1 into a private local backup:

   ```sh
   pnpm exec wrangler d1 export dashboard --remote --output /private/tmp/dashboard-before-production.sql
   ```

   Preserve the backup in private storage. It may contain user data and must never be committed or attached to public workflow output. The initial migration uses `CREATE ... IF NOT EXISTS` to preserve existing users while adding missing tables. Inspect existing table definitions before applying it; that clause does not repair incompatible schemas.

## Release pipeline

Public CI and production releases are separated:

1. **Public CI (`solvePao/dashboard`)**: `.github/workflows/cloudflare.yml` runs `pull_request` and `merge_group` builds on the repository-scoped ARC scale set `dashboard-public` in the existing K3s cluster. Every job runs in the digest-pinned `node:26-bookworm` container, with Rust, the wasm target, and pnpm prepared by the workflow. The image provides glibc 2.36+, which satisfies the prebuilt Cloudflare `workerd` runtime requirement. ARC Kubernetes mode creates an unprivileged job pod; Docker-in-Docker and Docker sockets are not used. Namespace network policy blocks private address space and other cluster workloads, and namespace quotas cap build resources. The runner App has access only to this repository and the build namespace contains no production secrets.
2. **Private release (`solvePao/solvepao-infra`)**: Pushes to `dashboard/main` trigger a signed GitHub repository webhook → Cloudflare Worker (Free plan) → `.github/workflows/dashboard-release.yml` on the trusted `solvepao-linux` scale set in India. Its release jobs use the same digest-pinned `node:26-bookworm` container and Kubernetes mode without DinD. The build job uses the same two-task install/build scheduling and pnpm/worker-build caches as public CI.

The private release workflow validates the requested commit SHA against `solvePao/dashboard` `refs/heads/main`, checks release state, reports status back to the dashboard commit via a dedicated Reporting GitHub App (`Checks: write`), rebuilds all three apps from the exact validated SHA with a SHA-256 artifact manifest, confirms India egress (`loc=IN`), applies pending D1 migrations, deploys `backend-production`, verifies API authentication and CORS from India, deploys `dashboard-homehub` and `dashboard-nest`, verifies HTTPS and SPA fallback, and records all three Worker version IDs.

The Cloudflare India-only rule remains in effect without any bypass key or header exception.

The local Proxmox UI at `https://10.1.1.97:8006` uses a self-signed certificate and Safari may display **Not Secure**. For this local deployment, the operator explicitly accepts the LAN endpoint as trusted; this is a documented operator assumption, not CA validation. No Proxmox API token is required for Dashboard CI provisioning because ARC and Kubernetes manage the runner resources. Keep the Proxmox UI LAN-only.

Custom domains and certificates are managed by the `domains` declarations in each `cloudflare.config.ts`. The apex site, mail records, and other Workers are independent of these three hostnames. Direct `workers.dev` and preview URLs are disabled for production.

For a manual local release after validation (from an allowed India egress IP):

```sh
pnpm db:migrate:production
pnpm deploy:api
pnpm verify:production --api-only
pnpm deploy:frontend
pnpm deploy:mobile
pnpm verify:production
```

For an operator-triggered private release, dispatch `.github/workflows/dashboard-release.yml` in `solvePao/solvepao-infra` on `main` with the exact 40-character `sha` of `solvePao/dashboard` `main`.

After the first deployment, visually inspect both UIs, sign in with Google, pair a mobile device, save a widget, observe its live update, and revoke the device. Public HTTP checks alone do not prove those authenticated flows. Widget providers remain external dependencies; check their browser requests for production CORS or availability errors.

## Recovery

List deployment versions and roll back the affected Worker to a recorded version:

```sh
pnpm exec cf workers deployments list --worker backend-production
pnpm exec cf workers deployments create --worker backend-production --versions '[{"version_id":"<version ID>","percentage":100}]'
pnpm exec cf workers deployments list --worker dashboard-homehub
pnpm exec cf workers deployments create --worker dashboard-homehub --versions '[{"version_id":"<version ID>","percentage":100}]'
pnpm exec cf workers deployments list --worker dashboard-nest
pnpm exec cf workers deployments create --worker dashboard-nest --versions '[{"version_id":"<version ID>","percentage":100}]'
```

Keep application and database changes backward-compatible. Worker rollback does not undo D1 schema changes, JWT rotation, DNS changes, or Durable Object migration history. Do not delete Durable Object classes to roll back. Inspect the impact and use the private backup or D1 recovery tools deliberately if database restoration is needed.

For runtime diagnosis, use `pnpm exec cf observability tail --worker backend-production`. Do not log authorization headers, device tokens, Google ID tokens, or JWT signing secrets.
