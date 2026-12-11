import { Logger, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { createSolanaRpc } from "@solana/kit";
import type { Rpc, SolanaRpcApi } from "@solana/kit";

import type { ISolanaRouterModuleOptions } from "./interfaces/index.js";
import { SolanaRouterService } from "./solana-router.service.js";
import { SOLANA_RPC } from "./solana-router.constants.js";
import { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } from "./solana-router.module-definition.js";

// The router's own RPC, on the endpoint of its options; not exported, so it never meets an app's SOLANA_RPC
const routerRpcProvider = {
  provide: SOLANA_RPC,
  inject: [MODULE_OPTIONS_TOKEN],
  useFactory: ({ rpcUrl }: ISolanaRouterModuleOptions): Rpc<SolanaRpcApi> => {
    return createSolanaRpc(rpcUrl);
  },
};

@Module({
  imports: [DiscoveryModule, ScheduleModule.forRoot()],
  providers: [routerRpcProvider, Logger, SolanaRouterService],
  exports: [SolanaRouterService],
})
export class SolanaRouterModule extends ConfigurableModuleClass implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly solanaRouterService: SolanaRouterService) {
    super();
  }

  public onModuleInit(): void {
    return this.solanaRouterService.init();
  }

  public onModuleDestroy(): void {
    return this.solanaRouterService.destroy();
  }
}
