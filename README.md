# ER companion

A private notebook that helps one doctor write admission, reassessment and discharge notes.
It is one offline file. Patients stay on the laptop and are never in this repository.

**Test version: made-up patients only.** The clinical wording is sample text and nobody has checked it yet.

## Put it on a Windows laptop (once)

Open PowerShell from the Start menu, paste this line and press Enter:

```powershell
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'; irm https://github.com/izagani-codey/er-companion/releases/latest/download/launcher.ps1 | iex
```

It puts an **ER companion** icon on the desktop. Use that icon from then on.
Windows 10 or 11 with Chrome or Edge is all it needs. (The first half of the line is for older Windows setups, which
otherwise stop with "The request was aborted: Could not create SSL/TLS secure channel".)

## Send her an update

1. Raise `version` in `package.json` and commit.
2. Run `npm run release`. It tests, builds, pushes and publishes, always as `izagani-codey`.

The app opens straight away, with or without internet, and fetches the update behind it.
**She sees the new version the next time she opens it.** Every download is checked before it replaces anything.

To undo a bad update, delete that release on GitHub. Her laptop goes back to the one before it.

If updates seem stuck, look in `%LOCALAPPDATA%\ERCompanion\last-update-problem.txt`.

## Keep safe

- Whoever controls this GitHub account controls the app on her laptop. Keep two-factor sign-in on.
- The app runs in its own browser profile with the internet switched off, so nothing typed can leave.
- Clearing or deleting `%LOCALAPPDATA%\ERCompanion` deletes the patients. The hospital system is the real record.

## Work on it

`npm ci`, then `npm run dev`, `npm test` or `npm run build` (makes `dist/er-companion.html`). Decisions are in `docs/plan.md`.
