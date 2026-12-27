import type { Dataset, Environment, EnvironmentKind, Id, Product, Team } from '../domain/types';

/**
 * Small, pure edits used by the on-screen forms. Each returns a new dataset.
 */
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';

/** `prefix`, or `prefix-2`, `prefix-3`, ... whichever is not taken yet. */
export function uniqueId(prefix: string, taken: Iterable<Id>): Id {
  const used = new Set(taken);
  let id = prefix;
  for (let i = 2; used.has(id); i++) id = `${prefix}-${i}`;
  return id;
}

export const ENV_NAMES: Record<EnvironmentKind, string> = { dev: 'Dev', 'staging-uat': 'Staging/UAT', prod: 'Production' };
export const ENV_KINDS: EnvironmentKind[] = ['dev', 'staging-uat', 'prod'];

/** The environment of this kind, created with its standard name if the dataset has none. */
export function ensureEnvironment(ds: Dataset, kind: EnvironmentKind): { ds: Dataset; environment: Environment } {
  const found = ds.environments.find((e) => e.kind === kind);
  if (found) return { ds, environment: found };
  const environment: Environment = { id: uniqueId(`env-${kind}`, ds.environments.map((e) => e.id)), name: ENV_NAMES[kind], kind };
  // Keep the usual order: Dev, Staging/UAT, Production.
  const environments = [...ds.environments, environment].sort((a, b) => ENV_KINDS.indexOf(a.kind) - ENV_KINDS.indexOf(b.kind));
  return { ds: { ...ds, environments }, environment };
}

/** All three standard environments, so every lane and scope list is complete. */
export function ensureEnvironments(ds: Dataset): Dataset {
  return ENV_KINDS.reduce((acc, kind) => ensureEnvironment(acc, kind).ds, ds);
}

/** The team with this name (any letter case), created if new. */
export function ensureTeam(ds: Dataset, name: string): { ds: Dataset; team: Team } {
  const clean = name.trim();
  const found = ds.teams.find((t) => t.name.toLowerCase() === clean.toLowerCase());
  if (found) return { ds, team: found };
  const team: Team = { id: uniqueId(`team-${slug(clean)}`, ds.teams.map((t) => t.id)), name: clean };
  return { ds: { ...ds, teams: [...ds.teams, team] }, team };
}

/** The product with this name in this team, created if new. */
export function ensureProduct(ds: Dataset, name: string, teamId: Id): { ds: Dataset; product: Product } {
  const clean = name.trim();
  const found = ds.products.find((p) => p.teamId === teamId && p.name.toLowerCase() === clean.toLowerCase());
  if (found) return { ds, product: found };
  const product: Product = { id: uniqueId(slug(clean), ds.products.map((p) => p.id)), name: clean, teamId };
  return { ds: { ...ds, products: [...ds.products, product] }, product };
}

/** Remove a release and everything that only exists because of it. */
export function removeRelease(ds: Dataset, releaseId: Id): Dataset {
  return {
    ...ds,
    releases: ds.releases.filter((r) => r.id !== releaseId),
    dependencies: ds.dependencies.filter((d) => d.releaseId !== releaseId && d.dependsOnReleaseId !== releaseId),
    changeRequests: ds.changeRequests.filter((c) => c.releaseId !== releaseId),
    uatJourneys: (ds.uatJourneys ?? []).filter((j) => j.releaseId !== releaseId),
  };
}

/** A team can go once it owns no product; a product once no release uses it. */
export const teamInUse = (ds: Dataset, teamId: Id) => ds.products.some((p) => p.teamId === teamId);
export const productInUse = (ds: Dataset, productId: Id) => ds.releases.some((r) => r.productId === productId);
