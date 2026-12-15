# Module setup: forRoot and forFeature

An app has one router: one RPC client, one `SolanaRouterService`, one block listener (cron job) and one registry. The
module API keeps it one, however many modules use it.

## Who calls what

- `SolanaRouterModule.forRoot(options)` or `forRootAsync({ imports, inject, useFactory })`: once, in the app's root
  module. It takes `ISolanaRouterModuleOptions` (README, "Configuration") and starts the router.
- `SolanaRouterModule.forFeature()`: in every module whose providers or controllers inject `SolanaRouterService`. It
  takes no options and gives the service of the one router.
- A controller with `@EventPattern` handlers needs no import: the router finds handlers in every module of the app.

## How it is built

- An inner options module (`ConfigurableModuleBuilder`, method `forRoot`) holds the options under `MODULE_OPTIONS_TOKEN`.
  It is the package's only global module, so the core finds its options from wherever it is imported.
- The core module is static: RPC, service, `DiscoveryModule`, `ScheduleModule`. It starts the cron job on init and
  stops it on destroy. Being static, every import of it (from forRoot and from each forFeature) is the same instance.
- `forRoot`, `forRootAsync` and `forFeature` return `SolanaRouterModule` importing and exporting the core.
- The options module is made global by the package itself, not through the builder's `setExtras`: `setExtras` hands the
  provider a copy of the options, and the router moves its cursor (`fromSlot`) in the object it was given.

## Errors and edge cases

- `forFeature()` without `forRoot` / `forRootAsync` anywhere in the app: the app fails at start, the core cannot resolve
  `MODULE_OPTIONS_TOKEN`.
- The router's RPC (`SOLANA_RPC` inside the core) is not exported: an app's own `SOLANA_RPC` provider never meets it.

## Tests

`solana-router.module.spec.ts` (no node): with `forRoot` and with `forRootAsync`, two feature modules that import
`forFeature()` get the same `SolanaRouterService`, an address registered through one is in the other's registry, and
the app has one cron job.
