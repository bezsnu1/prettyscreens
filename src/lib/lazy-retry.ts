export const MODULE_RETRY_DELAYS_MS = [300, 1200] as const;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** One shared load with retries. A final failure is forgotten, so the next call starts again. */
export function createRetryingLoader<T>(
  load: () => Promise<T>,
  delays: readonly number[] = MODULE_RETRY_DELAYS_MS,
  wait: (ms: number) => Promise<void> = sleep,
): () => Promise<T> {
  let pending: Promise<T> | null = null;
  const run = async () => {
    for (let i = 0; ; i++) {
      try { return await load(); }
      catch (e) {
        if (i >= delays.length) throw e;
        await wait(delays[i]);
      }
    }
  };
  return () => (pending ??= run().catch((e) => { pending = null; throw e; }));
}
