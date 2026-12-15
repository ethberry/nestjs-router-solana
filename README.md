# @ethberry/nestjs-router-solana

Reads Solana slot by slot and hands the transfers of watched addresses to Nest controllers, the way `@ethberry/nestjs-router-eth` hands EVM logs.

## Peers

`@nestjs/common`, `@nestjs/core`, `@nestjs/microservices`, `@nestjs/schedule`, `cron`, `@solana/kit`, `rxjs`. `@nestjs/config` is an optional peer: only the `/providers` entry needs it.

## Exports

`@ethberry/nestjs-router-solana` (no `@nestjs/config`):

- `SolanaRouterModule`: `forRoot` / `forRootAsync` (with `ISolanaRouterModuleOptions`) once, in the app's root module; `forFeature()` in each module that injects `SolanaRouterService`. The app has one router (RPC, service, block listener, registry), however many modules import `forFeature()`. No module of the package is global except the inner one that holds the options.
- `SolanaRouterService`.
- `SolanaRouterService`: `updateRegistry({ contractType, contractAddress })`, `getRegistry()`, `getLastProcessedSlot()`, `listen()` (one run; the cron calls it).
- `SolanaEventType.TRANSFER`, `BLOCK_EVENT`, `NATIVE`, `SOLANA_RPC` (the RPC token), `getTransfers(tx)`.
- Types: `ITransfer`, `IBlockEvent`, `ILogEvent`, `IContractOptions`, `ISolanaTransaction`, `ISolanaRouterModuleOptions`.

`@ethberry/nestjs-router-solana/providers`: `solanaRpcProvider` (`SOLANA_RPC`, the app's own RPC from `SOLANA_RPC_URL` through `ConfigService`; required, a missing one fails at start). The router does not use it.

## Configuration

- Module options (`ISolanaRouterModuleOptions`): `rpcUrl` (the JSON-RPC endpoint the router reads; its own RPC, not exported), `fromSlot` (where to start), `commitment` (`finalized` by default), `chunkSize` (slots per run, default 100; also the most a failed run reads again), `cron`, `debug`. After a failed run the next cron ticks are skipped, doubling up to 15.

## Example

```ts
// once, in the app's root module
@Module({
  imports: [
    SolanaRouterModule.forRootAsync({
      imports: [ConfigModule, SettingsModule],
      inject: [ConfigService, SettingsService],
      useFactory: async (config: ConfigService, settings: SettingsService) => ({
        rpcUrl: config.getOrThrow<string>("SOLANA_RPC_URL"),
        fromSlot: BigInt(await settings.retrieveByKey("SOLANA_SLOT")) + 1n,
        cron: CronExpression.EVERY_10_SECONDS,
        debug: false,
      }),
    }),
    PaymentModule,
  ],
})
export class AppModule {}

// in each module that injects SolanaRouterService
@Module({
  imports: [SolanaRouterModule.forFeature(), SettingsModule],
  controllers: [PaymentController],
})
export class PaymentModule {}

@Controller()
export class PaymentController {
  constructor(private readonly solanaRouterService: SolanaRouterService, private readonly settings: SettingsService) {}

  public onModuleInit() {
    this.solanaRouterService.updateRegistry({ contractType: "MERCHANT", contractAddress: [merchantWallet] });
  }

  @EventPattern({ contractType: "MERCHANT", eventName: SolanaEventType.TRANSFER })
  public transfer(@Payload() event: ILogEvent<ITransfer>, @Ctx() tx: ISolanaTransaction) {
    // event.args: { slot, signature, owner, asset ("native" or the mint), amount (signed), decimals, memo }
  }

  // after every handler of the range has finished: save the cursor
  @EventPattern({ eventName: BLOCK_EVENT })
  public block(@Payload() event: ILogEvent<IBlockEvent>) {
    return this.settings.update("SOLANA_SLOT", event.args.slot.toString());
  }
}
```

## Writing handlers

- **Each event once.** A handler that throws or rejects is logged and skipped; its event is not delivered again. Handle your own failures (retry inside the handler, an outbox). After a restart before the cursor was saved, the range since the last save comes again: record a payment once per `signature`.
- A watched address (a wallet, or a Solana Pay reference) makes the reader hand over **every** balance change of each transaction that names it: one `Transfer` per change (the payer's minus, the receiver's plus, the rent of a token account created on the way). For a payment to a merchant, keep `owner === merchant` and the expected `asset`; the same transaction comes as several events.
- A token payment names the merchant's token account, not always the merchant's wallet; the reader still routes it, because it also matches the owner of a changed token balance.
- The reference of a payment: the second handler argument is the transaction as `getBlock` returned it; its keys are `transaction.message.accountKeys[].pubkey`. Register the merchants' wallets (few, stable), not one reference per payment.
- A failed transaction (`meta.err` set) never gives a `Transfer`; a transaction whose RPC left `err` out counts as successful.
- Amounts are signed base units; `decimals` is 9 for SOL and the mint's for a token. The fee payer's native amount excludes the fee.
- Save the cursor in the `block` handler: it runs after every transfer handler of the range has finished.
- When the cursor is older than the node's history, the reader stops with an error instead of skipping slots.

How it works, in full: [docs/block-reader.md](docs/block-reader.md).
