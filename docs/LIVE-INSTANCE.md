# Running a live copy on your own computer

The hosted site opens on a demo. For real use you set up a **live copy**: the app on your own computer, opening empty, saving into a folder you choose. This works on **Linux, Windows and macOS**.

One command sets it up. It asks three questions: where the app should go, where your data should go, and whether you also want a private copy of your data on GitHub.

## Node.js: the one thing that stops everything if it is wrong

This project needs **Node.js 20.19 or later**. Check before you begin:

```
node --version
```

It should print `v20.19` or higher. If it prints a lower number, an error, or nothing, fix that first (the table below has the install commands), then close the terminal and open a new one.

You will not be left guessing if Node.js is the problem:

- **Every project command checks first** (`npm run dev`, `build`, `test`, `live:setup`). With an old Node.js it stops at once with a box that begins **PROBLEM**, says which version you have and where it is, and lists the commands to fix it.
- **The start command checks too.** If Node.js has been removed, `start.sh` or `start.cmd` prints the same kind of box instead of a bare "command not found".
- **The background copy to GitHub reports into the app.** If it cannot run because Node.js is gone, or fails for any other reason, or has not run for three days, a yellow bar appears at the top of the app saying so and why.
- **Updating Node.js does not break things.** The start and sync commands look for Node.js each time they run. After an update, run `update.sh` or `update.cmd` once to record the new location.

## What you need first

| | Linux (Mint, Ubuntu, Debian) | Windows 10 or 11 |
| --- | --- | --- |
| Node.js 20.19 or later | `sudo apt install nodejs npm`, or from nodejs.org | `winget install OpenJS.NodeJS.LTS` |
| Git, to download the project | `sudo apt install git` | `winget install --id Git.Git -e` |
| Chrome or Edge | Either | Either (Edge is already installed) |
| Only for the GitHub copy: the GitHub tool | `sudo apt install gh` | `winget install --id GitHub.cli -e` |

On Windows, run the commands in **PowerShell** or **Windows Terminal**. After installing with `winget`, close the terminal and open a new one.

## Set it up

The same four lines on every system:

```
git clone https://github.com/kingdomb/release-control-tower.git
cd release-control-tower
npm ci
npm run live:setup
```

It then asks:

1. **Folder for the live app.** Press Enter to accept the suggestion, or type a path.
2. **Folder for your data.** Keep it separate from the app folder.
3. **Also keep a private copy of your data on GitHub?** Answer `yes` or `no`. See the next section first.

When it finishes it prints where everything is and the command that starts the app. The live folder contains a `START-HERE.md` written for your computer, with your own paths in it.

To skip the questions, give the answers on the command line:

```
npm run live:setup -- --live "C:\Users\you\release-control-live" --data "C:\Users\you\release-control-data" --github no
```

## The GitHub copy, and how sign-in works

Answering **yes** makes your data folder a **private** GitHub repository and sends the day's changes there automatically, so a lost or broken computer does not lose your schedule. Only your GitHub account can see it. Your data then sits on GitHub's servers; if that is not acceptable for your data, answer no.

The same answer also backs up the **live app folder** itself (the app, the start commands, these instructions and the walkthrough) to a second private repository named after that folder. It is sent again every time you run the update command. On a new computer, clone that repository to get the tool back, then run the setup once to point it at your data folder.

**You never give this app a password or a token.** Sign-in is done once by GitHub's own tool, in your browser:

```
gh auth login
```

Choose **GitHub.com**, then **HTTPS**, then **Login with a web browser**. It shows a short code, opens a GitHub page, and you approve it there. The tool then keeps the sign-in in your system's secure store (the keyring on Linux, Credential Manager on Windows).

Do this **before** running the setup. If you answer yes without being signed in, or without Git and the GitHub tool installed, the setup does not fail: it skips the GitHub step, tells you exactly what to install and run, and you run the setup again afterwards.

What the setup does when you are signed in:

1. Runs `gh auth setup-git`, so Git uses that same sign-in. No SSH keys to create.
2. Creates a private repository named after your data folder (you can change the name).
3. Schedules a daily copy: a systemd timer on Linux, a Task Scheduler task on Windows. If the computer was off at the time, it runs soon after the next start.

To send a copy at any moment, or see what the last one did:

Run `sync.sh` (Linux, macOS) or `sync.cmd` (Windows) in the live folder, and read `sync.log` there. "Sent to GitHub." means it worked. If a run fails, the app shows a yellow bar with the reason the next time you look at it.

### Moving to a new computer

1. Do "What you need first" and `gh auth login` on the new computer.
2. Run `npm run live:setup`, choose an **empty** data folder, answer **yes**, and give the **same repository name**.
3. The setup sees the repository already exists and downloads your data into the folder.
4. Start the app, choose that folder in **Set up → Your data**, and select **Trust this folder** once. (The seal key stays in the browser that made it, so a new browser cannot check the seal.)

## If a folder is lost or damaged

You have two folders: the **live app folder** (the tool) and the **data folder** (your schedule). Each can be rebuilt on its own. Close the app's browser tab before you start.

### Which copies exist

| Copy | Holds | Made | Needs |
| --- | --- | --- | --- |
| Private GitHub repository named after the live app folder | The tool, start commands, instructions, walkthrough | Every time you run the update command | You answered **yes** to GitHub at setup |
| Private GitHub repository named after the data folder | Your data | Automatically, the day's changes | You answered **yes** to GitHub at setup |
| Root-owned daily copies in `/var/backups/release-control-tower` (Linux) | Your data, one file per day | Daily, 30 days kept by default | You installed the daily copy (see [FOLDER-STORAGE.md](FOLDER-STORAGE.md)) |
| `backups` inside the data folder | Your data, 14 days | Daily, by the app | Nothing, but it is lost if the whole data folder is lost |

### The live app folder is lost

Your data is not in this folder, so nothing is lost. Either:

- **From GitHub:** `gh repo clone <your-account>/<live-folder-name> <path to the live folder>`, then run the start command in it. Put it back at the same path, so the settings in it still point at your data folder.
- **From the source project:** run `npm run live:setup` again with the same two folders. It rebuilds the tool. If it says the GitHub repository already exists, the rebuilt folder still works; use the first route instead if you want it linked to GitHub again.

### The data folder is lost or damaged

Pick whichever copy is newest.

- **From the root-owned daily copy (Linux):** `sudo rct-restore` lists the days; `sudo rct-restore latest` puts the newest back, at the same path. Anything still in the folder is moved aside first, not deleted. This copy does not include the GitHub link; if the folder was deleted outright, use the next route or run the setup again afterwards to re-link it.
- **From GitHub:** `gh repo clone <your-account>/<data-folder-name> <path to the data folder>`. The folder must not exist yet, or must be empty.
- **Only some files are damaged:** just open the app. It refuses the damaged folder, names the file, and offers to restore the last backup from inside the folder.

Then start the app. If it does not open your data by itself, go to **Set up → Your data**, choose the folder again, and if asked select **Trust this folder** (see below).

### Both are lost, or it is a new computer

1. Install Node.js and the GitHub tool, and run `gh auth login` ("What you need first").
2. Get the tool back: clone the live app repository, as above.
3. Get the data back: clone the data repository, or run `sudo rct-restore latest`, as above.
4. Start the app, go to **Set up → Your data**, choose the data folder, and select **Trust this folder** once.

If both folders are at the same paths as before, nothing else is needed. If the paths changed, run `npm run live:setup` from the source project with the new paths so the start, sync and update commands know them.

### What you lose

- **From GitHub:** anything changed since the last successful send. `sync.log` in the live folder says when that was.
- **From the daily copy:** anything changed since that day's copy.
- **If you answered no to GitHub and did not install the daily copy:** deleting the data folder loses the data. The only other copy would be a file you made with **Download all data**.

### Why "Trust this folder" appears

The app seals the data folder with a key that stays inside the browser that made it. A different browser, a new computer, or a browser whose site data was cleared cannot check the seal, so it asks once. The file fingerprints are still checked. If you restored the folder yourself, it is safe to trust.

### How this was checked

Cloning both repositories into an empty place and starting the app from the cloned copy was tried on Linux and worked. Restoring with `rct-restore` and reopening the restored folder in the browser has not been tried end to end.

## Start it

| Linux, macOS | Windows |
| --- | --- |
| Run `start.sh` in the live folder | Double-click `start.cmd` in the live folder |

Your browser opens at http://localhost:4180/. Leave that window open while you use the app; close it or press Ctrl+C to stop. Stopping loses nothing.

The first time, connect the app to your data folder: **Set up → Your data → Keep my data in a folder…**, and choose the data folder. After each browser restart the app asks to **Allow access to the folder** again; that is the browser's rule, not a fault.

A small program (`serve.mjs`) shows the app in your browser. It is needed because browsers will not run this kind of app from a file on disk. It only answers to your own computer, and it stores nothing: the browser writes your data straight into your folder.

## If something is wrong

| What you see | Cause | What to do |
| --- | --- | --- |
| A box beginning **PROBLEM: Node.js … is too old** | Node.js is older than 20.19. | Install the current LTS (commands are in the box), open a new terminal, run the command again. |
| A box beginning **PROBLEM: the app cannot start because Node.js was not found** | Node.js was removed, or this is a new terminal that cannot see it. | Install Node.js, open a new terminal, run `update` in the live folder, then `start`. |
| `npm` or `node` "is not recognized" / "command not found" | Node.js is not installed, or the terminal was open while it was being installed. | Install it, then close and reopen the terminal. |
| A box beginning **PROBLEM: the setup stopped** | The reason is printed under it. | Fix that one thing and run the same command again. Setup can be run as often as you like. |
| Yellow bar in the app: **The copy to GitHub is not working** | The scheduled copy failed. The bar gives the reason. | Follow the reason. `sync.log` in the live folder has every run. Your data on this computer is not affected. |
| `gh: command not found`, or "not signed in" during setup | The GitHub tool is missing or not signed in. | Setup skips the GitHub step and prints what to install and run. Do that, then run setup again. |
| Browser shows "This site can't be reached" at localhost:4180 | The start window was closed. | Start it again. |
| "Already running" | It is. | Just open http://localhost:4180/. |
| **Reconnect to "…"** in the app | Normal after a browser restart. | Select **Allow access to the folder**. |

## Update it

When this project has changed (`git pull`), rebuild the live copy with `update.sh` or `update.cmd` in the live folder, then reload the browser tab. Your data is not touched.

## What differs between the systems

| | Linux | Windows |
| --- | --- | --- |
| The app, folder storage, tamper detection, in-folder backups | Yes | Yes |
| GitHub copy, scheduled daily | Yes (systemd timer) | Yes (Task Scheduler) |
| Daily copy your own account cannot change | Yes, `scripts/linux/rct-backup` | Not provided. Use **File History** to another drive. |
| Audit log of every change to the folder | Yes, `scripts/linux/rct-audit-setup` | Not provided. Windows can audit a folder through its own security settings. |
| Data folder made private to your account | Done by the setup (`chmod 700`) | Your user folder is already private to you; a folder elsewhere keeps its own permissions. |

The Linux-only extras are described in [Folder storage](FOLDER-STORAGE.md).

## How this is checked

Every change to the project is built and tested automatically on both Linux and Windows. On each, the live setup is run into a fresh folder (with a space in its path), the app is served, and the result is checked. The scheduled GitHub copy and the Windows start file are not exercised by those automatic checks, because they need a real account and a desktop.
