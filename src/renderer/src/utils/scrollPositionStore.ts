// Keep the same stores when a development module is replaced. There is no
// entry-count limit, and the stores live only for this renderer session.
type ScrollStores = Map<string, Map<string, number | boolean>>;
const runtime = globalThis as typeof globalThis & { __noraxScrollStores?: ScrollStores };
const stores = (runtime.__noraxScrollStores ??= new Map());

export function getScrollPositionStore<T extends number | boolean = number>(scope: string) {
  if (!stores.has(scope)) stores.set(scope, new Map());
  return stores.get(scope)! as Map<string, T>;
}
