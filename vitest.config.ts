import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Nest's parameter decorators (@Payload) and the decorator metadata its DI reads: vite's own transform has neither,
  // SWC compiles them as tsc does
  plugins: [swc.vite()],
  test: {
    include: ["src/**/*.spec.ts"],
    environment: "node",
    // the specs share the local node and its accounts: one file at a time
    fileParallelism: false,
    // the chain test waits for real blocks (the testing rule's exception for chain tests)
    testTimeout: 60000,
    // a line per test as it ends
    reporters: ["verbose"],
  },
});
