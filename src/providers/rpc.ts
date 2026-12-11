// The entry `@ethberry/nestjs-router-solana/providers`: the app's own RPC from SOLANA_RPC_URL through @nestjs/config. The
// router itself does not use it: it reads the `rpcUrl` of its options.
import { ConfigService } from "@nestjs/config";
import { createSolanaRpc } from "@solana/kit";
import type { Rpc, SolanaRpcApi } from "@solana/kit";

import { SOLANA_RPC } from "../solana-router.constants.js";

export const solanaRpcProvider = {
  provide: SOLANA_RPC,
  inject: [ConfigService],
  useFactory: (configService: ConfigService): Rpc<SolanaRpcApi> => {
    return createSolanaRpc(configService.getOrThrow<string>("SOLANA_RPC_URL"));
  },
};
