# nestjs-router-solana

`@ethberry/nestjs-router-solana`: a NestJS module that reads Solana block by block and routes the transfers of watched addresses to controllers (`@EventPattern`), the way `@ethberry/nestjs-router-eth` routes EVM logs. A single package, not a monorepo.

## Place in the package levels

Level 1: no dependencies on other `@ethberry/*` runtime packages.

## Commands

- Base branch: `main`.
- Install: `npm ci` (the lockfile is committed).
- Build: `npm run build` (`tsc`). Lint: `npm run lint`. Typecheck: `npm run typecheck`.
- Test: `npm run test`. It needs the local node: `docker compose up -d --wait` (container `nestjs-solana-node`, JSON-RPC 8999, WebSocket 9000).
- CI (`ci-test.yml`): by hand only; starts the node, then install, lint, build, test.

## Gotchas

- ESM only (`nodenext`, `.js` in relative imports).
- Tests run on Vitest (`vitest.config.ts`). `unplugin-swc` compiles the specs, because vite's own transform cannot read Nest's parameter decorators (`@Payload`) or emit the decorator metadata Nest's DI needs. Files run one at a time: they share the local node and its accounts.
- `@solana/kit` and `@nestjs/*` are peers: one copy per app.
- The test that reads at `finalized` waits about 32 slots for its transfer to finalize: only that test has a longer timeout (the testing rule's exception for chain tests); every other test runs on Vitest's default.
- The container name and ports are this repository's own, so the node runs next to other EthBerry stands. Never `docker rm`; use `docker stop` / `docker start`. The ledger lives in the container (no volume): a restart keeps it, only a recreated container starts a new one. A ledger whose snapshot was cut by a stop (`failed to load bank: … incomplete frame`) does not start again; it needs a recreated container, which is the user's call.

## Docs

Usage is in `README.md`; how the reader works is in [docs/](docs/README.md). Rules are in `.claude/rules/`, synced from the shared agent kit.
