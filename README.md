# ER companion

An offline notebook for writing emergency department notes: admission, reassessment and discharge. Type the admission once.
The reassessment and discharge start from it, and the finished note builds itself beside the form, ready to copy as plain text.

- **Works without internet.** The whole app is one file.
- **Private.** Patients stay on your computer. The app's window is cut off from the internet.
- **It saves as you type.** Each patient is deleted 48 hours after the last edit, unless you choose to keep it longer.
- **Change the finished note by hand.** Click it and type. The form still fills in the rest, and if you later change the same line in
  the form, the form's version is used and your words are shown above the note.
- **Several patients at once,** each in its own tab, with a board that puts overdue reviews first.
- **Copied text is marked** in blue until you check it. Examination findings are never copied into a new note.
- **NEWS2 and MAP** are worked out from the vital signs, with the working shown. NEWS2 waits until every value is there, and is
  refused for under-16s, pregnancy and intubated patients.
- **POCUS and ECG templates.** Eleven scans and procedures, and an ECG line by line. What you skip prints as "Not assessed".
- **Quick reference.** Press Alt R and type a few letters of a sign or condition. One ER doctor has checked the cards.
  You can add your own teaching pictures to it, each with a note. They stay on your computer. Never add a picture of a patient.
- **Nothing is assumed.** An examination you did not do prints as "Not examined", and missing allergies print as "NOT RECORDED".

> **This is not a medical record or a diagnosis tool.** Ask your hospital before you keep patient notes on your own computer. The normal
> sentences and cut-offs follow one ER doctor's own templates, so check that they match yours.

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
your notes, and there is no backup. Use bed labels and never names: the app cannot tell if you type a name.

## Development

`npm ci`, then `npm run dev`, `npm test` or `npm run build` (makes `dist/er-companion.html`). Decisions are in
[docs/plan.md](docs/plan.md).

To release, raise `version` in `package.json`, commit, and run `npm run release`. To undo a bad release, delete it on
GitHub: every copy goes back to the one before. Whoever controls the GitHub account controls everyone's app, so keep
two-factor sign-in on.

## Licence

[MIT](LICENSE)
