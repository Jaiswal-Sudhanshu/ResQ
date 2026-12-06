import { createHash } from "node:crypto";

export function sha256Hex(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export async function measureLatency<T>(
  operation: () => Promise<T>,
): Promise<{ result: T; latencyMs: number }> {
  const start = performance.now();
  const result = await operation();
  const latencyMs = Math.max(0, Math.round(performance.now() - start));
  return { result, latencyMs };
}
