# ER companion: decisions and step 1 plan

A private notebook for emergency department notes. Fully offline: the build is a single
`er-companion.html` that a launcher opens. Source documents: the MVP spec
(25 Dec 2026) and the approved design plan. This file records what changed since.

## Decisions (25 Dec 2026)

1. Results get the time they were entered. A note stops picking up new results once it is copied or the next note starts.
2. Pending results and open to-dos can hold a follow-up.
3. Blood gas with a low or high pH that neither value explains: say so, name no cause.
4. Delta ratio: show the number only. The user writes what it means.
5. The ABG calculator has no PaO2 or FiO2. The labs section records PaO2 as a plain result.
6. Limits: pH 6.5-8.0, HCO3 1-60, Na 90-200, Cl 50-160, resp 0-80, SpO2 40-100, systolic 30-300, pulse 10-300, temp 25-45. Diastolic 10-200 is our addition.
7. No shared-computer mode, so no first-run question.
8. Spellcheck is ON in the form. The preview and the copied note never show red lines.
9. A patient is deleted 48 hours after the last edit, never sooner. "Keep 48 hours more" can be used as often as needed.
10. The app runs in its own browser profile (the launcher does this).
11. No phone version, no website. `launcher/launcher.ps1` installs, opens and updates it on Windows from GitHub releases: see the README. The repository has to be public, because a private one would need a password stored on every laptop.

## Step 1: admission note

| File | Does |
|---|---|
| `src/types.ts` | Patient, Note, VitalSet |
| `src/calc/gcs.ts` | GCS parts, total, airway warning |
| `src/note/vitals.ts` | Reads typed vital signs and applies the limits |
| `src/note/renderNote.ts` | Patient + note to lines of text; `toText` joins them; `findGaps` lists what is missing |
| `src/templates/admission.ts` | Sections, examinations, normal sentences, prompts (sample wording) |
| `src/screens/Editor.tsx` | Sections, form, preview, copy |
| `vite.config.ts` | Packs everything into one locked-down file |

Inputs most likely to go wrong, each with a test: text with several lines, allergies typed as
spaces, vital signs half typed or impossible, switching Normal to Abnormal after typing, times
either side of midnight.

Steps 2 to 6 follow the approved design plan.

## Added after 0.1.0

- A second desktop icon, "Update ER companion", updates on demand. It is not a button inside the app, because the app is
  cut off from the internet, and because an icon can still repair a release that does not open.
- MIT licence. The built file carries this licence and React's.

## Added in 0.2.0, from the user's own template

- First line "Received in ... by ...", K/C/O with an NKMI button, C/O, history as dashes, vitals with units, temperature in
  C or F, GRBS in both units, breathing (intubated, room air, oxygen with litres), Mind as free text, neurological
  examination in parts, POCUS/FAST and ECG between examination and labs, Chem8 and ABG boxes, Advice without times.
- Several patients open at once as tabs, and in several windows, which stay in step.
- Saving uses the browser's IndexedDB directly. Dexie and fake-indexeddb from the design plan were not needed.
- No separate patient screen or settings screen: the board and the note cover both.
- Our additions, not yet confirmed: limits for diastolic, litres, blood sugar, SaO2 and base excess.

## Added in 0.3.0: reassessment and discharge

- A finding belongs to the note it was typed in. That replaces decision 1's closing time, and keeps older notes from ever
  changing by themselves. A test asked for in one note can be answered in a later one.
- `note/carryForward.ts` starts the next note. Carried: background line, C/O, history, treatment (the earlier Advice lines)
  and diagnosis, all marked until checked. Never carried: examinations, GCS, vital signs.
- A discharge cannot be copied without a warning while a pending result or an open to-do has no follow-up.
- `upgrade` in `patients.ts` opens patients saved by 0.2.0.

## Added in 0.4.0, from the user's feedback and reassessment template

- Times are 12-hour. "6:45" alone means the last one for vital signs and the next one for a review; the AM/PM button swaps it.
- NEWS2 is part of the vital signs and prints in the note. The spec kept it out of notes; the user asked for it. The scoring
  table was checked against Chart 1 of the RCP report (2017), page 29, on 25 Dec 2026: every row matches, systolic included.
- Our choice, not from the chart: no NEWS2 for an intubated patient.
- PICCLE is the first line of the examination. Reflexes with root levels, plantar response for each side, pronator drift as
  a list. The supinator box became brachioradialis (the same reflex), and the Babinski box became part of plantar response.
- Chem8 and ABG/VBG interpretation are typed by the user. A venous gas prints under venous names, without arterial ranges.
- The reassessment follows the user's template, with the trend worked out from the earlier vital signs. It can also be the
  first note of a patient who has no admission here.

In 0.4.1: two more reasons for a reassessment (tracing after labs, re-evaluation), a New complaints line, and PICCLE in capitals.

## Added in 0.5.0: POCUS and ECG, from the user's templates (27 Dec 2026)

- `templates/scans.ts` (11 scans and procedures), `templates/ecg.ts`, `note/renderTests.ts`, `screens/Tests.tsx`. The examination row
  moved to `screens/ExamRow.tsx`, because the ECG uses it too.
- Nothing is filled in beforehand, not the probe, images archived, complications or "reviewed by me". Whatever was left blank
  prints as "Not assessed" or "Not checked". "The rest is normal" fills only blank findings.
- The note follows the short version of each template. Operator and supervisor are left out, as in that version.
- Warnings when a normal impression or sentence does not fit a finding or a typed number. They never change the note.
- Cut-offs, to be confirmed by the user: aorta 3.0 cm counts as an aneurysm, gallbladder wall 3 mm counts as normal, QTc is
  normal under 450 ms for men and 460 ms for women. No RV:LV ratio is shown, because "normal under 1:1" is looser than usual.
- Our additions, not yet confirmed: the abnormal choices the template did not list, CO2 for a breathing tube, side and strength
  for a nerve block, and the limits that catch typing slips.

## Added in 0.6.0: quick reference

- `content/reference.ts` (cards and search), `screens/Reference.tsx` (a window over the note, so nothing being written is lost).
- The cards are in our own words. The posters belong to other people, so no picture or text of theirs is in the app.
- Left out: the "All Neurological Signs" poster, whose small print was too blurry to read safely.
- Corrected: decorticate posture is a brain lesion above the red nucleus, not in the cervical spine. A GCS of 3 does not prove
  brain death. Facial droop with the forehead spared points to stroke. "Bell's sign" is not the name for facial weakness.
- Reflex roots follow the examination form, not the posters.
- When a doctor has checked the cards, put their role and the date in `checked` in `content/reference.ts`. That replaces the warning.

## Added in 0.7.0: teaching pictures in the reference

- `pictures.ts`, `content/pictureNotes.ts`, and the Pictures section in `screens/Reference.tsx`. The user picks files from the computer.
- Pictures are never part of the app or this repository, because posters belong to the people who made them.
- They are kept in a database of their own, `er-companion-pictures`, so the patients' database did not have to change. They are not
  deleted after 48 hours. A picture over 6 megapixels is shrunk, which also drops hidden photo details such as the location.
- Eight known titles get a starting note, which corrects the mistakes printed on those posters. Any other picture starts blank.

## Changed in 0.8.0, from the user's written answers (27 Dec 2026)

These replace what earlier sections call "to be confirmed".

- An aorta of exactly 3.0 cm is normal and over 3.0 cm is an aneurysm. This is the user's choice; the usual definition starts at 3.0 cm.
- A gallbladder wall of exactly 3 mm is thickened.
- Confirmed as they were: QTc limits, no RV:LV number, the limits that catch typing slips, every box we added to the scans, and
  the normal sentences for abdomen, skin, trauma, obstetric, male genital and paediatric.
- Every scan has an Operator box. It prints only when filled in, and a name alone does not make a scan look done.
- The allergy button writes NKDA instead of NKMA. Patients already saved keep what was typed.
- The reference cards were marked correct by an ER doctor. The ready-made picture notes came later and still carry the warning.
- "Made-up patients only" is gone from the app and the README.
- Still to come: the user's own discharge template.

## Added in 0.9.0, from the user's feedback (30 Dec 2026)

- **The finished note can be changed by hand.** `note/edits.ts` keeps the changes as line edits on top of what the form gives, so the
  form goes on filling in the rest. `screens/Paper.tsx` is the box. Lines written by hand are green.
- When the form changes a line that was changed by hand, the form wins, so an old number never stays in the note. The words that were
  taken out are shown above the note until the user presses OK.
- Changes by hand stay in that note. They do not go to the form, the reassessment or the discharge, and the box says so.
- **The time of a note can be set** (`timeSet`, read with `timeOf`). It is never in the future and reaches a whole day back. Patients
  stay in the order they were added.
- The section menu can be hidden. The choice is remembered in `localStorage`, the only thing kept there.
- Below 890 pixels wide the form is on top and the note under it. The smallest width is 500 pixels.
- Reflex names start with a capital. Their answers are still saved under the small letters, so old patients keep them.
- Going back to 0.8.0 loses nothing, but 0.8.0 does not show changes made by hand or a time that was set.
