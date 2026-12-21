# Gateway lifecycle regression

Run `pnpm test:gateway` from the repository root. The command builds the backend Worker, then loads it into Miniflare, exercises a WebSocket close, and invokes the error callback with a simulated error. It uses local runtime state only and requires the Rust WebAssembly target and `worker-build` used by `pnpm build:api`.
