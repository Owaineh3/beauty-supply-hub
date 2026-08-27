// Next.js calls this once per server process at startup. Used to fail fast on
// an unsafe production configuration rather than discovering it at runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertProductionConfig } = await import("@/lib/env");
    assertProductionConfig();
  }
}
