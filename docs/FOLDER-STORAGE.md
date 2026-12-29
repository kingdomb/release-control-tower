# Keeping live data in a folder

By default the app keeps your schedule inside the browser. In Chrome, Edge and other Chromium browsers it can keep it in a folder on your computer instead. No server is involved: the page writes the files itself.

Turn it on from **Set up → Your data → Keep my data in a folder…**. The header then reads *Saved in folder "…"*.

## What is in the folder

```
your-folder/
  manifest.json      what was saved, a fingerprint of every file, and a seal
  READ-ME.txt        a note asking people not to edit the folder by hand
  schedule/          releases.json, dependencies.json, change-requests.json
  setup/             teams.json, products.json, environments.json, config-items.json, settings.json
  guardrails/        windows.json, bookings.json
  milestones/        milestones.json
  uat/               journeys.json
  readiness/         gates.json, reviews.json
  dora/              deployments.json, settings.json
  backups/           one full copy per day (YYYY-MM-DD.json), newest 14 kept
```

The app saves after every change. Only the files that changed are rewritten. Each file is written to a temporary file and swapped in, so a file is never left half-written.

## How changes made outside the app are caught

A web page cannot lock a file on your disk, so it cannot *stop* someone opening `releases.json` in a text editor. It can *notice*, and refuse to carry on as if nothing happened.

1. **Fingerprints.** `manifest.json` holds the SHA-256 fingerprint of every data file. Change one character in a file and its fingerprint no longer matches.
2. **A seal.** Someone could edit a file *and* update its fingerprint. So the manifest itself is sealed (HMAC-SHA-256) with a key that is created inside your browser and can never be read out of it. Without that key the seal cannot be redone.
3. **Checked every time.** When the app opens, it checks every fingerprint and the seal before loading anything.

If a check fails, the app shows **This folder was changed outside the app**, lists the files, and loads nothing. You choose:

- **Restore the backup** – put back the newest daily copy in the folder's own `backups` that is itself intact. No terminal needed.
- **Accept the changed files** – load them as they are now. They go through the same checks as an imported file, so broken records are dropped and reported. Then they are sealed again.
- **Use browser storage instead** – leave the folder alone.

Two more cases:

- **Saved by another browser.** The seal key lives in one browser profile. Open the folder from a different browser, profile or computer and the fingerprints can be checked but the seal cannot. The app says so and asks whether to trust the folder.
- **Changed while the app is open.** Before each save the app checks that the manifest is still the one it last saw. If another window, another person or a hand edit got there first, the save is held back and a red bar offers **Load what is in the folder** or **Keep mine and overwrite the folder**.

## What this does not protect against

- **It detects; it does not prevent.** Anyone who can write to the folder can still change or delete files. The app will notice, and the daily backups let you undo it, but the backups are in the same folder.
- **Someone using your browser profile** can change the data through the app, and it will be sealed as genuine.
- **Reading.** The files are plain, readable JSON. Nothing is encrypted.
- **Clearing the browser's site data** deletes the seal key. The folder then shows as "saved by another browser"; choose **Trust this folder** and it is sealed with a new key.
- **Two people saving at once.** The second save is caught, not merged. One of them has to reload.

## Locking the folder down on Linux

The browser runs as *you*, and it must be able to write to the folder. So the folder cannot be made read-only for your own account while the app is in use. What the operating system can do is keep *other* accounts out, keep a copy you cannot alter by accident, and record who touched what. These are commands to run yourself, in a terminal; adjust the path. (They are Linux only. For Windows, see [Running a live copy](LIVE-INSTANCE.md).)

### 1. Keep other accounts out

Put the folder somewhere of its own and make it private to your account:

```bash
mkdir -p ~/release-control-tower-data
chmod 700 ~/release-control-tower-data
```

`700` means only your account can list, read or write it. Choose this folder in the app.

### 2. Keep a copy that your own account cannot change

A copy owned by `root` (the administrator account) cannot be edited or deleted without `sudo`, so a slip of the hand, or a program running as you, cannot touch it. The repository has a script that takes one dated copy a day, and one that puts a copy back.

Install, from the repository folder:

```bash
sudo mkdir -p /etc/release-control-tower
sudo cp scripts/linux/backup.conf.example /etc/release-control-tower/backup.conf
sudo cp scripts/linux/rct-backup  /etc/cron.daily/release-control-tower-backup
sudo cp scripts/linux/rct-restore /usr/local/sbin/rct-restore
sudo chmod 755 /etc/cron.daily/release-control-tower-backup /usr/local/sbin/rct-restore
sudo nano /etc/release-control-tower/backup.conf     # set RCT_DATA_DIR to your folder
```

Linux Mint runs everything in `/etc/cron.daily` once a day; if the computer was off at that time, it runs soon after the next start. To take a copy right now and check it works:

```bash
sudo /etc/cron.daily/release-control-tower-backup && sudo rct-restore
```

**Settings**, in `/etc/release-control-tower/backup.conf`. Change a value, save, and the next run uses it.

| Setting | Default | Meaning |
| --- | --- | --- |
| `RCT_DATA_DIR` | (none) | The folder the app saves into. |
| `RCT_BACKUP_DIR` | `/var/backups/release-control-tower` | Where the copies go. |
| `RCT_KEEP_DAYS` | `30` | Copies older than this many days are deleted. |
| `RCT_KEEP_MIN` | `2` | The newest this-many copies are always kept, however old. |

Old copies are deleted each time the script runs, straight after it makes that day's copy. `RCT_KEEP_MIN` is what protects you after the computer has been off for a long time: without it, the first run back would delete every old copy.

**Restoring.** Close the app's browser tab first.

```bash
sudo rct-restore              # list the copies, newest first
sudo rct-restore latest       # put back the newest
sudo rct-restore 2026-12-24   # put back that day's
```

What is in the data folder at that moment is not thrown away. It is moved to a folder beside it named `…before-restore-<time>`, so a restore can be undone. Then open the app: a restored copy is a complete, sealed folder exactly as the app saved it, so it loads with no warning. If the app was left open during the restore, it shows the red "Not saved" bar; choose **Load what is in the folder**.

If the damage happened *before* that day's copy was taken, the newest copy contains the damage too. Restore the day before.

### 3. Record every change to the folder

The audit service logs which program and which account wrote to the folder. One command switches it on and keeps it on after restarts:

```bash
sudo sh scripts/linux/rct-audit-setup /home/YOUR_USER/release-control-tower-data
```

Then, to see what has touched the folder:

```bash
sudo ausearch -k rct-data --start today
```

The app's own saves are recorded too, as your browser. What stands out is anything else: a text editor, a file manager, a script.

### 4. The strongest option: a separate account

Create a Linux account used only for this app, with the data folder in its home (`chmod 700`). Log in as that account, or run the browser as it, to use the app. Your everyday account then cannot read or change the files at all without `sudo`. This is the only way to stop your own everyday account from editing the files, and it costs some convenience.

### What does not work

Marking the folder read-only (`chmod a-w`) or immutable (`chattr +i`) blocks the app as well, because the app saves as you. Use those only on *copies*.

## For developers

- `src/data/folder/format.ts` – layout, fingerprints, seal, backups; runs on a small `Dir` interface.
- `src/data/folder/browser.ts` – File System Access API adapter, remembered folder, sealing key (non-extractable, in IndexedDB).
- `src/data/folder/FolderDataSource.ts` – the `DataSource`; serialised saves, conflict pause.
- `src/state/StorageRoot.tsx` – chooses browser or folder storage and shows the problem screens.

Automated tests use a folder in the browser's private file system in place of the native folder picker; everything after the picker is the real code. Remembering a real folder across a browser restart uses the standard API (a folder handle stored in IndexedDB, then a permission prompt) and is not covered by the automated tests, because the test browser cannot show that prompt.
