import Papa from 'papaparse';
import { isValidTimed } from '../../domain/time';
import type { Dataset } from '../../domain/types';
import { defaultSettings, emptyDataset } from '../../domain/types';
import { upgradeDataset } from '../upgrade';
import { autoMap, CSV_TEMPLATE } from './fields';
import { importRows, type RowError } from './rows';

export type ParsedFile =
  | { kind: 'rows'; headers: string[]; rows: Record<string, string>[]; errors: RowError[] }
  | { kind: 'dataset'; dataset: Dataset; errors: string[] }
  | { kind: 'error'; message: string };

export function parseCsv(text: string): ParsedFile {
  const res = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ''), {
    header: true,
    // Keep blank lines so row numbers match the spreadsheet; the importer skips empty rows.
    skipEmptyLines: false,
    transformHeader: (h) => h.trim(),
  });
  const headers = (res.meta.fields ?? []).filter(Boolean);
  if (!headers.length) return { kind: 'error', message: 'The file has no header row. The first line must name the columns.' };
  const errors = res.errors
    // Short rows are reported by the importer as the specific fields that are empty.
    .filter((e) => e.code !== 'UndetectableDelimiter' && e.code !== 'TooFewFields')
    .map((e) => ({ line: (e.row ?? 0) + 2, message: `Row ${(e.row ?? 0) + 2}: ${e.message}.` }));
  return { kind: 'rows', headers, rows: res.data, errors };
}

export function parseJson(text: string): ParsedFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { kind: 'error', message: `This is not valid JSON: ${(e as Error).message}` };
  }
  if (Array.isArray(data)) {
    if (!data.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
      return { kind: 'error', message: 'A JSON array must contain one object per release.' };
    }
    const rows = (data as Record<string, unknown>[]).map((o) =>
      Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v)])),
    );
    const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    return { kind: 'rows', headers, rows, errors: [] };
  }
  if (data && typeof data === 'object' && Array.isArray((data as Dataset).releases)) {
    return validateDataset(data as Partial<Dataset>);
  }
  return { kind: 'error', message: 'Expected either an array of releases or a dataset object with a "releases" list.' };
}

export function parseFile(name: string, text: string): ParsedFile {
  if (/\.json$/i.test(name)) return parseJson(text);
  if (/\.(csv|txt)$/i.test(name)) return parseCsv(text);
  return { kind: 'error', message: `"${name}" is not a .csv or .json file.` };
}

/** Structural and referential checks for a full dataset. Bad releases are dropped with a reason. */
export function validateDataset(input: Partial<Dataset>): ParsedFile {
  // A backup made by an earlier version is brought up to date first.
  const ds: Dataset = upgradeDataset(input);
  for (const key of Object.keys(emptyDataset()) as (keyof Dataset)[]) {
    if (key !== 'dora' && key !== 'settings' && !Array.isArray(ds[key])) return { kind: 'error', message: `"${key}" must be a list.` };
  }
  const errors: string[] = [];
  const deployments = ds.deployments.filter((d, i) => {
    const ok =
      !!d && typeof d === 'object' && !!d.id && typeof d.at === 'string' && !Number.isNaN(Date.parse(d.at)) && typeof d.failed === 'boolean' &&
      (d.leadTimeHours === null || (typeof d.leadTimeHours === 'number' && d.leadTimeHours >= 0)) &&
      (d.restoreHours === undefined || (typeof d.restoreHours === 'number' && d.restoreHours >= 0));
    if (!ok) errors.push(`deployments[${i}] ("${d?.id ?? '?'}") needs an id, a valid "at" date-time, failed true or false, and leadTimeHours as a number or null.`);
    return ok;
  });
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const wt = (ds.settings as Partial<Dataset['settings']> | undefined)?.workingTime;
  const hour = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 24;
  const settings =
    wt && typeof wt.enabled === 'boolean' && Array.isArray(wt.days) && wt.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) && hour(wt.startHour) && hour(wt.endHour) && wt.endHour > wt.startHour
      ? { workingTime: { enabled: wt.enabled, days: wt.days, startHour: wt.startHour, endHour: wt.endHour } }
      : defaultSettings();
  const base = ds.dora?.baseline;
  const dora = {
    trackingStart: typeof ds.dora?.trackingStart === 'string' && !Number.isNaN(Date.parse(ds.dora.trackingStart)) ? ds.dora.trackingStart : null,
    baseline: base && num(base.frequency) && num(base.leadTimeHours) && num(base.failureRate) && base.failureRate <= 1 && num(base.mttrHours) ? base : null,
  };
  const products = new Set(ds.products.map((p) => p.id));
  const envs = new Set(ds.environments.map((e) => e.id));
  const teams = new Set(ds.teams.map((t) => t.id));
  for (const p of ds.products) if (!teams.has(p.teamId)) errors.push(`Product "${p.name}" refers to unknown team "${p.teamId}".`);
  for (const e of ds.environments) {
    if (!['dev', 'staging-uat', 'prod'].includes(e.kind)) errors.push(`Environment "${e.name}" has kind "${e.kind}"; use dev, staging-uat, or prod.`);
  }
  const milestoneIds = new Set<string>();
  const milestones = ds.milestones.filter((m, i) => {
    const ok = !!m && typeof m === 'object' && !!m.id && !!m.name && typeof m.dueAt === 'string' && !Number.isNaN(Date.parse(m.dueAt)) && !milestoneIds.has(m.id);
    if (!ok) errors.push(`milestones[${i}] ("${m?.id ?? '?'}") needs a unique id, a name, and a valid dueAt date-time.`);
    else milestoneIds.add(m.id);
    return ok;
  });
  const ids = new Set<string>();
  const releases = ds.releases.filter((r, i) => {
    const where = `releases[${i}]${r?.id ? ` ("${r.id}")` : ''}`;
    const problems: string[] = [];
    if (!r || typeof r !== 'object') problems.push('is not an object');
    else {
      if (!r.id) problems.push('has no id');
      else if (ids.has(r.id)) problems.push('repeats an id');
      if (!r.title) problems.push('has no title');
      if (!products.has(r.productId)) problems.push(`refers to unknown product "${r.productId}"`);
      if (!envs.has(r.environmentId)) problems.push(`refers to unknown environment "${r.environmentId}"`);
      if (!['standard', 'normal', 'emergency'].includes(r.changeClass)) problems.push(`has change class "${r.changeClass}"`);
      if (!['planned', 'approved', 'in-progress', 'completed', 'cancelled'].includes(r.status)) problems.push(`has status "${r.status}"`);
      if (typeof r.startAt !== 'string' || typeof r.endAt !== 'string' || !isValidTimed(r)) problems.push('has an invalid or empty time range');
    }
    if (problems.length) {
      errors.push(`${where} ${problems.join(', ')}.`);
      return false;
    }
    ids.add(r.id);
    if (r.milestoneId && !milestoneIds.has(r.milestoneId)) {
      errors.push(`${where} refers to unknown milestone "${r.milestoneId}"; the link was dropped.`);
      delete r.milestoneId;
    }
    return true;
  });
  const windows = ds.windows.filter((w, i) => {
    if (!['blackout', 'freeze', 'maintenance'].includes(w.kind) || !isValidTimed(w)) {
      errors.push(`windows[${i}] ("${w.id ?? '?'}") needs kind blackout, freeze, or maintenance and a valid time range.`);
      return false;
    }
    if (!w.scope) w.scope = {};
    return true;
  });
  const dependencies = ds.dependencies.filter((d) => {
    const ok = ids.has(d.releaseId) && ids.has(d.dependsOnReleaseId);
    if (!ok) errors.push(`Dependency ${d.releaseId} → ${d.dependsOnReleaseId} refers to a missing release.`);
    return ok;
  });
  const results = ['pass', 'fail', 'blocked', 'not-run'];
  const uatJourneys = ds.uatJourneys.filter((j, i) => {
    const ok = !!j && typeof j === 'object' && !!j.id && !!j.name && ids.has(j.releaseId) && results.includes(j.result);
    if (!ok) errors.push(`uatJourneys[${i}] ("${j?.id ?? '?'}") needs an id, a name, a release in the file, and a result of pass, fail, blocked or not-run.`);
    return ok;
  });
  const gates = ds.gates.filter((g, i) => {
    const ok = !!g && typeof g === 'object' && !!g.id && !!g.name;
    if (!ok) errors.push(`gates[${i}] needs an id and a name.`);
    return ok;
  });
  const decisions = ['go', 'no-go', 'delay'];
  const readinessReviews = ds.readinessReviews.filter((v, i) => {
    const ok = !!v && typeof v === 'object' && !!v.id && decisions.includes(v.decision) && typeof v.decidedAt === 'string' && !Number.isNaN(Date.parse(v.decidedAt)) && Array.isArray(v.criteria) && !!v.summary;
    if (!ok) errors.push(`readinessReviews[${i}] needs an id, a decision of go, no-go or delay, a decidedAt date-time, criteria and a summary.`);
    return ok;
  });
  return {
    kind: 'dataset',
    dataset: { ...ds, releases, windows, dependencies, milestones, deployments: deployments.map((d) => {
        // A product that no longer exists is dropped from the record; the deployment itself still counts.
        if (d.productId && !products.has(d.productId)) delete d.productId;
        return d;
      }), dora, settings, uatJourneys, gates, readinessReviews, changeRequests: ds.changeRequests.filter((c) => ids.has(c.releaseId)) },
    errors,
  };
}

/** The CSV template converted to a full dataset, plus example guardrail windows. */
export function jsonTemplate(): Dataset {
  const parsed = parseCsv(CSV_TEMPLATE);
  if (parsed.kind !== 'rows') throw new Error('template');
  const { dataset } = importRows(parsed.rows, autoMap(parsed.headers), emptyDataset(), { timeZone: 'UTC', mode: 'replace' });
  const prod = dataset.environments.find((e) => e.kind === 'prod')!.id;
  dataset.windows = [
    { id: 'win-maint-1', kind: 'maintenance', name: 'Saturday maintenance', scope: { environmentIds: [prod] }, startAt: '2026-03-14T13:00:00.000Z', endAt: '2026-03-14T21:00:00.000Z' },
    { id: 'win-freeze-1', kind: 'freeze', name: 'Code freeze', scope: {}, allDay: true, startAt: '2026-03-23', endAt: '2026-03-25' },
    { id: 'win-blackout-1', kind: 'blackout', name: 'Month-end close', scope: { environmentIds: [prod] }, allDay: true, startAt: '2026-03-30', endAt: '2026-04-01' },
  ];
  return dataset;
}
