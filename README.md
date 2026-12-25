# ER companion

An offline notebook for writing emergency department notes. Type the admission once, watch the finished note
build itself beside the form, and copy it as plain text.

- **Works without internet.** The whole app is one file.
- **Private.** Patients stay on your computer. The app's window is cut off from the internet.
- **Nothing is assumed.** An examination you did not do prints as "Not examined", and missing allergies print as "NOT RECORDED".

> **Test version: use made-up patients only.** Notes are not saved yet, and the clinical wording is sample text that
> nobody has checked. This is not a medical record or a diagnosis tool.

## Install

You need Windows 10 or 11 with Chrome or Edge. Open PowerShell from the Start menu, paste this line and press Enter:

```powershell
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'; irm https://github.com/izagani-codey/er-companion/releases/latest/download/launcher.ps1 | iex
```

You get two desktop icons:

| Icon | What it does |
|---|---|
| **ER companion** | Opens the app, with or without internet |
| **Update ER companion** | Gets the newest version now and tells you the result |

## Updates

Double-click **Update ER companion**, then close the app and open it again.

If you never do, the app still keeps itself up to date: each time it opens it fetches any new version in the background,
ready for the next time. Every download is checked before it replaces anything, and an open window is never touched.

If updating keeps failing, look in `%LOCALAPPDATA%\ERCompanion\last-update-problem.txt`.

## Your data

Everything lives in `%LOCALAPPDATA%\ERCompanion`, in a browser profile used for nothing else. Deleting that folder deletes
your notes. Use bed labels and never names: the app cannot tell if you type a name.

## Development

`npm ci`, then `npm run dev`, `npm test` or `npm run build` (makes `dist/er-companion.html`). Decisions are in
[docs/plan.md](docs/plan.md).

To release, raise `version` in `package.json`, commit, and run `npm run release`. To undo a bad release, delete it on
GitHub: every copy goes back to the one before. Whoever controls the GitHub account controls everyone's app, so keep
two-factor sign-in on.

## Licence

[MIT](LICENSE)
