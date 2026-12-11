import { ConfigService } from "@nestjs/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { solanaRpcProvider } from "./rpc.js";

describe("solanaRpcProvider", function () {
  // ConfigService also reads process.env: the shell of a run must not supply what a test leaves out
  beforeEach(function () {
    vi.stubEnv("SOLANA_RPC_URL", undefined);
  });

  afterEach(function () {
    vi.unstubAllEnvs();
  });

  it("builds the RPC from SOLANA_RPC_URL", function () {
    const rpc = solanaRpcProvider.useFactory(new ConfigService({ SOLANA_RPC_URL: "http://node.test:8899" }));

    expect(typeof rpc.getSlot).toEqual("function");
  });

  // a missing value must not turn into a localhost node
  it("fails when SOLANA_RPC_URL is not set", function () {
    const build = () => solanaRpcProvider.useFactory(new ConfigService({}));

    expect(build).toThrow("SOLANA_RPC_URL");
  });
});
