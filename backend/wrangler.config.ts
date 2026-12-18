import { defineWranglerConfig } from "wrangler/experimental-config";

export default defineWranglerConfig((ctx) => ({
  // Production uploads the prebuilt bundle from `pnpm build:api` (`worker-build --release --locked`).
  ...(ctx.mode === "production" ? {} : { build: { command: "worker-build --release --locked" } }),
  types: { generate: false },
}));
