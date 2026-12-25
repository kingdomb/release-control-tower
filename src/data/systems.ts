import type { Dataset, Id } from '../domain/types';

/** Every system that depends on `id`, directly or through others. Choosing one as its parent would make a circle. */
export function dependents(ds: Dataset, id: Id): Set<Id> {
  const out = new Set<Id>();
  for (const queue = [id]; queue.length; ) {
    const cur = queue.shift()!;
    for (const c of ds.configItems) {
      if (c.dependsOnId === cur && !out.has(c.id)) {
        out.add(c.id);
        queue.push(c.id);
      }
    }
  }
  return out;
}
