import { ensureEnvironments } from '../../data/edit';
import { isEphemeral } from '../../data/readiness';
import type { Environment } from '../../domain/types';
import type { Part } from './TeamsTab';

const KIND: Record<Environment['kind'], string> = { dev: 'Development', 'staging-uat': 'Staging and user acceptance testing', prod: 'Production' };

/**
 * How each environment is used: shared by every team, or ephemeral, where each change gets a
 * temporary copy of its own. This only records which it is; the app does not create environments.
 */
export function EnvironmentsTab({ ds, onCommit }: Part) {
  const full = ensureEnvironments(ds);
  const set = (env: Environment, ephemeral: boolean) =>
    onCommit(
      {
        ...full,
        environments: full.environments.map((e) => {
          if (e.id !== env.id) return e;
          const { ephemeral: _old, ...rest } = e;
          void _old;
          return ephemeral ? { ...rest, ephemeral: true } : rest;
        }),
      },
      `${env.name} is ${ephemeral ? 'ephemeral: each change gets its own copy' : 'shared between teams'}`,
    );

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        A <strong className="text-ink">shared</strong> environment holds one thing at a time, so the app flags two releases, or a release and a
        booking, that want it at once. An <strong className="text-ink">ephemeral</strong> environment is a temporary copy made for one change and
        thrown away afterwards. Nobody shares it, so there is nothing to clash and nothing to book.
      </p>
      <ul className="space-y-2" aria-label="Environments">
        {full.environments.map((e) => {
          const releases = ds.releases.filter((r) => r.environmentId === e.id && r.status !== 'cancelled');
          const own = releases.filter((r) => isEphemeral(ds, r)).length;
          return (
            <li key={e.id} className="rounded border border-rule p-3">
              <strong>{e.name}</strong>
              <span className="block text-ink-soft">
                {KIND[e.kind]} · {releases.length} release{releases.length === 1 ? '' : 's'}
                {e.kind !== 'prod' && !e.ephemeral && own > 0 ? `, ${own} using a temporary copy of their own` : ''}
              </span>
              {e.kind === 'prod' ? (
                <p className="mt-1 text-ink-soft">Always shared. There is one Production.</p>
              ) : (
                <label className="mt-1 flex min-h-[44px] items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 shrink-0" checked={!!e.ephemeral} onChange={(x) => set(e, x.target.checked)} />
                  Ephemeral: every change gets its own temporary {e.name} environment
                </label>
              )}
              {e.ephemeral && <p className="text-xs text-ink-soft">Releases and bookings here are not checked for double-booking. Bookings still show on the Environments view.</p>}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-soft">
        If only some teams have temporary environments, leave the environment shared and tick “It uses its own temporary (ephemeral) environment” on those releases
        instead.
      </p>
    </div>
  );
}
