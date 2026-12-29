import { expect, test, type Page } from '@playwright/test';
import { NOW, open } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

/**
 * The folder picker is a native dialog a test cannot drive, so it is pointed at a folder in the
 * browser's private file system. That is a real FileSystemDirectoryHandle: everything after the
 * picker (writing, reading, fingerprints, the seal, remembering the folder) is the real thing.
 */
const useTestFolder = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('plans', { create: true });
  });

const readFile = (page: Page, path: string[]) =>
  page.evaluate(async (parts) => {
    // A read can land in the instant the app swaps a file in; try again rather than fail.
    for (let attempt = 0; ; attempt++) {
      try {
        let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('plans');
        for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p);
        return await (await (await dir.getFileHandle(parts.at(-1)!)).getFile()).text();
      } catch (e) {
        if (attempt >= 20) throw e;
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  }, path);

/** Edit a file the way a person with a text editor would: behind the app's back. */
const editFile = (page: Page, path: string[], from: string, to: string) =>
  page.evaluate(
    async ({ parts, from, to }) => {
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('plans');
      for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p);
      const handle = await dir.getFileHandle(parts.at(-1)!);
      const text = await (await handle.getFile()).text();
      if (!text.includes(from)) throw new Error(`"${from}" not in file`);
      const w = await handle.createWritable();
      await w.write(text.replace(from, to));
      await w.close();
    },
    { parts: path, from, to },
  );

const reopen = async (page: Page) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('');
};
const header = (page: Page, name: string) => page.getByRole('navigation', { name: 'Data actions' }).getByRole('button', { name, exact: true }).click();
const where = (page: Page) => page.locator('[data-storage]');

test('live data kept in a folder: saved in sub-folders, reopened, and protected from hand edits', async ({ page }) => {
  await open(page);
  await useTestFolder(page);
  await expect(where(page)).toHaveText('Kept in this browser');

  // Go live and add one release.
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();
  await page.getByRole('button', { name: 'Add a release' }).click();
  const fresh = page.getByRole('dialog', { name: 'New release' });
  await fresh.getByLabel('Title').fill('Orders API 2.4');
  await fresh.getByLabel('New team name').fill('Orders');
  await fresh.getByLabel('New product name').fill('Orders API');
  await fresh.getByLabel('Change class').selectOption('standard');
  await fresh.getByLabel('Begins').fill('2026-10-08T10:00');
  await fresh.getByLabel('Finishes').fill('2026-10-08T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();
  await page.getByRole('dialog', { name: 'Orders API 2.4' }).getByRole('button', { name: 'Close', exact: true }).click();

  // Move it into a folder.
  await header(page, 'Set up');
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Your data' }).click();
  await page.getByRole('button', { name: 'Keep my data in a folder…' }).click();
  await expect(where(page)).toHaveText('Saved in folder “plans”');

  // Each kind of data is in its own sub-folder, with a manifest of fingerprints and a backup.
  const manifest = JSON.parse(await readFile(page, ['manifest.json']));
  expect(Object.keys(manifest.files).sort()).toEqual([
    'dora/deployments.json', 'dora/settings.json', 'guardrails/bookings.json', 'guardrails/windows.json', 'milestones/milestones.json',
    'readiness/gates.json', 'readiness/reviews.json',
    'schedule/change-requests.json', 'schedule/dependencies.json', 'schedule/releases.json', 'setup/config-items.json',
    'setup/environments.json', 'setup/products.json', 'setup/settings.json', 'setup/teams.json', 'uat/journeys.json',
  ]);
  expect(manifest.seal).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.parse(await readFile(page, ['schedule', 'releases.json']))).toMatchObject([{ title: 'Orders API 2.4' }]);
  expect(JSON.parse(await readFile(page, ['setup', 'teams.json']))).toEqual([{ id: 'team-orders', name: 'Orders' }]);
  expect(await readFile(page, ['READ-ME.txt'])).toContain('do not edit');
  expect(JSON.parse(await readFile(page, ['backups', '2026-10-07.json'])).state.dataset.releases).toHaveLength(1);

  // A change on screen is written to the folder.
  await page.locator('.fc-daygrid-event', { hasText: 'Orders API 2.4' }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByLabel('Title').fill('Orders API 2.5');
  await drawer.getByRole('button', { name: 'Preview impact' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(async () => JSON.parse(await readFile(page, ['schedule', 'releases.json']))[0].title).toBe('Orders API 2.5');
  // Wait for the whole save to finish (the manifest is written last) before closing the page.
  await expect
    .poll(async () => {
      const text = await readFile(page, ['schedule', 'releases.json']);
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
      return JSON.parse(await readFile(page, ['manifest.json'])).files['schedule/releases.json'] === hash;
    })
    .toBe(true);

  // Closing and reopening the page loads from the folder.
  await open(page);
  await expect(where(page)).toHaveText('Saved in folder “plans”');
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 2.5' })).toBeVisible();

  // Someone edits a file by hand. The app will not load it, and says which file.
  await editFile(page, ['schedule', 'releases.json'], 'Orders API 2.5', 'Hacked by hand');
  await reopen(page);
  await expect(page.getByRole('heading', { name: 'This folder was changed outside the app' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Changed files' })).toContainText('schedule/releases.json');
  await page.screenshot({ path: 'qa-output/folder-changed.png' });

  // Restoring the backup puts back what the app last saved.
  await page.getByRole('button', { name: /^Restore the backup from .* \(1 releases\)$/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Restored the backup' })).toBeVisible();
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 2.5' })).toBeVisible();
  await expect(page.getByText('Hacked by hand')).toHaveCount(0);

  // Editing the fingerprint as well does not help: the manifest is sealed.
  await editFile(page, ['manifest.json'], '"isDemo": false', '"isDemo": true');
  await reopen(page);
  await expect(page.getByRole('list', { name: 'Changed files' })).toContainText('manifest.json');

  // A person can still choose to accept a hand edit; it is checked like an import, then sealed again.
  await page.getByRole('button', { name: /^Restore the backup/ }).click();
  await expect(where(page)).toHaveText('Saved in folder “plans”');
  await editFile(page, ['schedule', 'releases.json'], 'Orders API 2.5', 'Orders API 3.0');
  await reopen(page);
  await page.getByRole('button', { name: 'Accept the changed files' }).click();
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 3.0' })).toBeVisible();
  await open(page);
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 3.0' })).toBeVisible();

  // The scheduled copy to GitHub is a separate job. If it leaves a note that it failed, the app says so.
  await expect(page.locator('[data-sync-warning]')).toHaveCount(0);
  await page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('plans');
    const w = await (await dir.getFileHandle('.sync-status.json', { create: true })).createWritable();
    await w.write(JSON.stringify({ ok: false, at: '2026-10-07T11:00:00.000Z', message: 'Node.js was not found on this computer. Install Node.js 20.19 or later.' }));
    await w.close();
  });
  await open(page);
  const warning = page.locator('[data-sync-warning]');
  await expect(warning).toContainText('The copy to GitHub is not working.');
  await expect(warning).toContainText('Node.js was not found on this computer.');
  await expect(warning).toContainText('Your data here is safe');
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 3.0' })).toBeVisible();
  await page.screenshot({ path: 'qa-output/sync-warning.png' });

  // Going back to browser storage takes the data along.
  await header(page, 'Set up');
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Your data' }).click();
  await page.getByRole('button', { name: 'Stop using this folder' }).click();
  await expect(where(page)).toHaveText('Kept in this browser');
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 3.0' })).toBeVisible();
});

test('a second window saving to the same folder is noticed instead of overwritten', async ({ page, context }) => {
  await open(page);
  await useTestFolder(page);
  await header(page, 'Set up');
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Your data' }).click();
  await page.getByRole('button', { name: 'Keep my data in a folder…' }).click();
  await expect(where(page)).toHaveText('Saved in folder “plans”');

  // The same folder in another tab, where a milestone is added.
  const other = await context.newPage();
  await open(other);
  await expect(where(other)).toHaveText('Saved in folder “plans”');
  await header(other, 'Milestones');
  await other.getByRole('dialog', { name: 'Milestones' }).getByLabel('Name').fill('From the other window');
  await other.getByRole('dialog', { name: 'Milestones' }).getByLabel('Due').fill('2026-12-01T18:00');
  await other.getByRole('button', { name: 'Add milestone' }).click();
  await expect(where(other)).toHaveText('Saved in folder “plans”');
  await expect.poll(async () => readFile(other, ['milestones', 'milestones.json'])).toContain('From the other window');

  // Back in the first tab, the next save is held back.
  await header(page, 'Milestones');
  await page.getByRole('dialog', { name: 'Milestones' }).getByLabel('Name').fill('From the first window');
  await page.getByRole('dialog', { name: 'Milestones' }).getByLabel('Due').fill('2026-12-02T18:00');
  await page.getByRole('button', { name: 'Add milestone' }).click();
  await page.getByRole('dialog', { name: 'Milestones' }).getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('alert')).toContainText('Not saved.');
  await expect(where(page)).toHaveText('Not saved to folder “plans”');
  expect(await readFile(page, ['milestones', 'milestones.json'])).not.toContain('From the first window');

  // Loading the folder shows the other window's work.
  await page.getByRole('button', { name: 'Load what is in the folder' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await header(page, 'Milestones');
  await expect(page.getByRole('dialog', { name: 'Milestones' })).toContainText('From the other window');
});
