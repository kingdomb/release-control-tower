# Keeping live data in a folder

By default the app keeps your schedule inside the browser. In Chrome, Edge and other Chromium browsers it can keep it in a folder on your computer instead. No server is involved: the page writes the files itself.

Turn it on from **Set up → Your data → Keep my data in a folder…**. The header then reads *Saved in folder "…"*.

## What is in the folder

```
your-folder/
  manifest.json      what was saved, a fingerprint of every file, and a seal
  READ-ME.txt        a note asking people not to edit the folder by hand
  schedule/          releases.json, dependencies.json, change-requests.json
  setup/             teams.json, products.json, environments.json, config-items.json
  guardrails/        windows.json, bookings.json
  milestones/        milestones.json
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

- **Restore the backup** – put back the newest daily copy that is itself intact.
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

The browser runs as *you*, and it must be able to write to the folder. So the folder cannot be made read-only for your own account while the app is in use. What the operating system can do is keep *other* accounts out, keep a copy you cannot alter by accident, and record who touched what. These are commands to run yourself, in a terminal; adjust the path.

### 1. Keep other accounts out

Put the folder somewhere of its own and make it private to your account:

```bash
mkdir -p ~/release-control-tower-data
chmod 700 ~/release-control-tower-data
```

`700` means only your account can list, read or write it. Choose this folder in the app.

### 2. Keep a copy that your own account cannot change

A copy owned by `root` cannot be edited or deleted without `sudo`, so a slip of the hand, or a program running as you, cannot touch it. This script takes a dated copy each day:

```bash
sudo tee /etc/cron.daily/release-control-tower-backup >/dev/null <<'EOF'
#!/bin/sh
# Daily root-owned copy of the Release Control Tower data folder.
SRC="/home/YOUR_USER/release-control-tower-data"
DEST="/var/backups/release-control-tower"
[ -d "$SRC" ] || exit 0
mkdir -p "$DEST"
tar -czf "$DEST/$(date +%F).tar.gz" -C "$SRC" .
chmod 600 "$DEST"/*.tar.gz
# Keep 60 days.
find "$DEST" -name '*.tar.gz' -mtime +60 -delete
EOF
sudo chmod 755 /etc/cron.daily/release-control-tower-backup
```

Replace `YOUR_USER`. To restore, unpack one of the archives into the data folder and choose **Trust this folder** or **Accept the changed files** when the app asks.

### 3. Record every change to the folder

The audit service logs which program and which account wrote to the folder:

```bash
sudo apt install auditd
sudo auditctl -w /home/YOUR_USER/release-control-tower-data -p wa -k rct-data
# See what has touched it:
sudo ausearch -k rct-data --start today
```

To keep the watch after a reboot, put the `-w …` line (without `sudo auditctl`) in `/etc/audit/rules.d/rct.rules`.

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
