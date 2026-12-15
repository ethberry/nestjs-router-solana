import { Injectable, Module } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { CronExpression, SchedulerRegistry } from "@nestjs/schedule";
import { afterEach, describe, expect, it } from "vitest";

import type { ISolanaRouterModuleOptions } from "./interfaces/index.js";
import { SolanaRouterModule } from "./solana-router.module.js";
import { SolanaRouterService } from "./solana-router.service.js";

// forRoot / forRootAsync once, forFeature in many modules: still one router (one service, one block listener, one
// registry). No node: nothing here reads a slot.

const options: ISolanaRouterModuleOptions = {
  // the RPC is never asked: the cron job is not run
  rpcUrl: "http://localhost:8999",
  fromSlot: 1n,
  debug: false,
  cron: CronExpression.EVERY_HOUR,
};

const contract = { contractType: "MERCHANT", contractAddress: ["11111111111111111111111111111111"] };

@Injectable()
class FirstFeatureService {
  constructor(public readonly solanaRouterService: SolanaRouterService) {}
}

@Module({ imports: [SolanaRouterModule.forFeature()], providers: [FirstFeatureService] })
class FirstFeatureModule {}

@Injectable()
class SecondFeatureService {
  constructor(public readonly solanaRouterService: SolanaRouterService) {}
}

@Module({ imports: [SolanaRouterModule.forFeature()], providers: [SecondFeatureService] })
class SecondFeatureModule {}

async function createApp(root: DynamicModule): Promise<TestingModule> {
  const moduleRef = await Test.createTestingModule({
    imports: [root, FirstFeatureModule, SecondFeatureModule],
  }).compile();
  await moduleRef.init();
  return moduleRef;
}

describe("SolanaRouterModule", function () {
  const modules: TestingModule[] = [];

  afterEach(async function () {
    await Promise.all(modules.splice(0).map(moduleRef => moduleRef.close()));
  });

  it.each([
    ["forRoot", () => SolanaRouterModule.forRoot(options)],
    ["forRootAsync", () => SolanaRouterModule.forRootAsync({ useFactory: () => options })],
  ])("%s with forFeature in two modules makes one router", async function (_, root) {
    const moduleRef = await createApp(root());
    modules.push(moduleRef);
    const first = moduleRef.get(FirstFeatureService).solanaRouterService;
    const second = moduleRef.get(SecondFeatureService).solanaRouterService;

    first.updateRegistry(contract);

    expect(second).toBe(first);
    expect(second.getRegistry()).toEqual([contract]);
    expect(moduleRef.get(SchedulerRegistry).getCronJobs().size).toEqual(1);
  });
});
