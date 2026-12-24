import type { Dependency, Id } from '../domain/types';

/**
 * Circular dependencies among `ids`: groups of releases that (directly or through others)
 * wait on each other, plus any release that waits on itself. Each group is returned as a walk
 * "a waits for b waits for c (waits for a)", starting from its smallest id so the result is stable.
 */
export function findCycles(ids: Iterable<Id>, dependencies: Dependency[]): Id[][] {
  const nodes = new Set(ids);
  const waitsFor = new Map<Id, Id[]>();
  for (const d of dependencies) {
    if (!nodes.has(d.releaseId) || !nodes.has(d.dependsOnReleaseId)) continue;
    waitsFor.set(d.releaseId, [...(waitsFor.get(d.releaseId) ?? []), d.dependsOnReleaseId]);
  }

  // Tarjan's strongly connected components, iterative so a long chain cannot overflow the stack.
  const index = new Map<Id, number>();
  const low = new Map<Id, number>();
  const onStack = new Set<Id>();
  const stack: Id[] = [];
  const groups: Id[][] = [];
  let counter = 0;

  for (const root of nodes) {
    if (index.has(root)) continue;
    const work: { id: Id; next: number }[] = [{ id: root, next: 0 }];
    index.set(root, counter);
    low.set(root, counter++);
    stack.push(root);
    onStack.add(root);
    while (work.length) {
      const frame = work[work.length - 1]!;
      const edges = waitsFor.get(frame.id) ?? [];
      if (frame.next < edges.length) {
        const to = edges[frame.next++]!;
        if (!index.has(to)) {
          index.set(to, counter);
          low.set(to, counter++);
          stack.push(to);
          onStack.add(to);
          work.push({ id: to, next: 0 });
        } else if (onStack.has(to)) {
          low.set(frame.id, Math.min(low.get(frame.id)!, index.get(to)!));
        }
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.id, Math.min(low.get(parent.id)!, low.get(frame.id)!));
      if (low.get(frame.id) === index.get(frame.id)) {
        const group: Id[] = [];
        for (;;) {
          const id = stack.pop()!;
          onStack.delete(id);
          group.push(id);
          if (id === frame.id) break;
        }
        const selfLoop = group.length === 1 && (waitsFor.get(group[0]!) ?? []).includes(group[0]!);
        if (group.length > 1 || selfLoop) groups.push(group);
      }
    }
  }

  return groups
    .map((group) => {
      const members = new Set(group);
      const start = [...group].sort()[0]!;
      const walk = [start];
      const seen = new Set(walk);
      for (let cur = start; ; ) {
        const next = (waitsFor.get(cur) ?? []).filter((id) => members.has(id) && !seen.has(id)).sort()[0];
        if (!next) break;
        walk.push(next);
        seen.add(next);
        cur = next;
      }
      // Members off the main walk (a figure-of-eight) are still part of the problem.
      return [...walk, ...[...group].filter((id) => !seen.has(id)).sort()];
    })
    .sort((a, b) => a[0]!.localeCompare(b[0]!));
}
