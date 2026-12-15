import { Logger, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { createSolanaRpc } from "@solana/kit";
import type { Rpc, SolanaRpcApi } from "@solana/kit";

import type { ISolanaRouterModuleOptions } from "./interfaces/index.js";
import { SolanaRouterService } from "./solana-router.service.js";
import { SOLANA_RPC } from "./solana-router.constants.js";
import {
  ASYNC_OPTIONS_TYPE,
  ConfigurableModuleClass,
  MODULE_OPTIONS_TOKEN,
  OPTIONS_TYPE,
} from "./solana-router.module-definition.js";

// The router's own RPC, on the endpoint of its options; not exported, so it never meets an app's SOLANA_RPC
const routerRpcProvider = {
  provide: SOLANA_RPC,
  inject: [MODULE_OPTIONS_TOKEN],
  useFactory: ({ rpcUrl }: ISolanaRouterModuleOptions): Rpc<SolanaRpcApi> => {
    return createSolanaRpc(rpcUrl);
  },
};

// The options of forRoot / forRootAsync: global, so the one router core finds them from any module. Not through the
// builder's setExtras, which would copy the options: the router moves its cursor (fromSlot) in the object it was given.
@Module({})
class SolanaRouterOptionsModule extends ConfigurableModuleClass {}

const globalOptions = (definition: DynamicModule): DynamicModule => ({
  ...definition,
  global: true,
  exports: [MODULE_OPTIONS_TOKEN],
});

// The one router of the app: its RPC, service, block listener and registry. A static module, so every import of it,
// from forRoot and from each forFeature, is the same instance.
@Module({
  imports: [DiscoveryModule, ScheduleModule.forRoot()],
  providers: [routerRpcProvider, Logger, SolanaRouterService],
  exports: [SolanaRouterService],
})
class SolanaRouterCoreModule implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly solanaRouterService: SolanaRouterService) {}

  public onModuleInit(): void {
    return this.solanaRouterService.init();
  }

  public onModuleDestroy(): void {
    return this.solanaRouterService.destroy();
  }
}

// forRoot / forRootAsync once in the app's root module; forFeature in each module that injects SolanaRouterService
@Module({})
export class SolanaRouterModule {
  public static forRoot(options: typeof OPTIONS_TYPE): DynamicModule {
    return {
      module: SolanaRouterModule,
      imports: [globalOptions(SolanaRouterOptionsModule.forRoot(options)), SolanaRouterCoreModule],
      exports: [SolanaRouterCoreModule],
    };
  }

  public static forRootAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
    return {
      module: SolanaRouterModule,
      imports: [globalOptions(SolanaRouterOptionsModule.forRootAsync(options)), SolanaRouterCoreModule],
      exports: [SolanaRouterCoreModule],
    };
  }

  public static forFeature(): DynamicModule {
    return {
      module: SolanaRouterModule,
      imports: [SolanaRouterCoreModule],
      exports: [SolanaRouterCoreModule],
    };
  }
}
