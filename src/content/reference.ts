export interface Card { topic: string; title: string; lines: string[] }

// Written in our own words on 27 Dec 2026 from teaching posters the user supplied, and compared with public sources that day.
// An ER doctor marked every topic correct on 27 Dec 2026. The ready-made picture notes were not part of that.
//
// Abdominal signs: ncbi.nlm.nih.gov/books/NBK493193 (appendicitis), statpearls.com/point-of-care/38209 and /28478 (Grey Turner, Cullen),
//   umem.org/educational_pearls/2292 (Fox), amboss.com/us/knowledge/splenic-injuries, radiopaedia.org/articles/91253 (Boas) and /troisier-sign,
//   ccjm.org/content/87/4/199 (Trousseau), gpnotebook.com caput medusae
// Abdominal X-ray: pressbooks.pub/undergradimaging, litfl.com/ccc/abdominal-x-ray-and-ct, radiologymasterclass.co.uk
// Chest pain: AHA/ACC 2021 chest pain guideline, ESC 2019 pulmonary embolism guideline, msdmanuals.com (aortic dissection, tension pneumothorax),
//   NBK431090 (tamponade), NBK430808 (Boerhaave), aafp.org 2024/0500 (pericarditis)
// Nervous system: statpearls.com 20280 (posturing), NBK539911 (Kernig), NBK563187 (Romberg), NBK545156 (Hoffmann), NBK482290 (Bell palsy),
//   NBK556080 (cerebellar), NBK539814 (lower motor neuron), NBK380 (consciousness), stanfordmedicine25 gait, amboss cranial nerve palsies
// Hand nerves: umem.org/educational_pearls/3606, pubmed 29576124
export const checked = 'Cards checked by an ER doctor on 27 December 2026. The ready-made picture notes have not been checked yet, so do not rely on them for a patient.'

const topic = (name: string, list: [title: string, ...lines: string[]][]): Card[] => list.map(([title, ...lines]) => ({ topic: name, title, lines }))

export const cards: Card[] = [
  ...topic('Abdominal signs', [
    ['McBurney’s point', 'Tenderness one third of the way from the right ASIS to the umbilicus.', 'Suggests appendicitis. No single sign rules appendicitis in or out.'],
    ['Rovsing’s sign', 'Pressing the left lower abdomen causes pain in the right lower abdomen.', 'Suggests appendicitis.'],
    ['Psoas sign', 'Pain on extending the right hip, or on flexing it against resistance.', 'Suggests appendicitis with a retrocecal appendix.'],
    ['Obturator sign', 'Pain on turning the flexed right hip inwards.', 'Suggests appendicitis with a pelvic appendix.'],
    ['Rebound tenderness (Blumberg’s sign)', 'Pain is worse when the hand is quickly lifted than when it presses.', 'Suggests peritoneal irritation, as in appendicitis or peritonitis.'],
    ['Murphy’s sign', 'Press under the right costal margin while the patient breathes in. Pain that stops the breath is positive.', 'Suggests acute cholecystitis. Less sensitive in older people.'],
    ['Boas’ sign', 'Skin below the right scapula is oversensitive to touch.', 'Linked to acute cholecystitis, but seen in few patients.'],
    ['Courvoisier’s sign', 'A gallbladder that can be felt but is not tender, with jaundice.', 'Gallstones are unlikely. Think of a blocked bile duct from cancer, such as cancer of the head of the pancreas.', 'It has exceptions.'],
    ['Cullen’s sign', 'Bruising around the umbilicus.', 'Suggests bleeding in or behind the abdomen, such as severe pancreatitis or a ruptured ectopic pregnancy.', 'Can take days to appear.'],
    ['Grey Turner’s sign', 'Bruising of the flanks.', 'Suggests retroperitoneal hemorrhage, as in severe pancreatitis. A marker of severe illness.', 'Can take days to appear.'],
    ['Fox’s sign', 'Bruising of the upper thigh, below the inguinal ligament.', 'Suggests retroperitoneal hemorrhage.'],
    ['Kehr’s sign', 'Pain at the tip of the left shoulder, from blood irritating the diaphragm.', 'Suggests a ruptured spleen.'],
    ['Ballance’s sign', 'Dullness in the left flank that stays put, with shifting dullness on the right.', 'Suggests a ruptured spleen with blood in the abdomen.'],
    ['Dance’s sign', 'The right iliac fossa feels empty, often with a mass higher up on the right.', 'Suggests intussusception.'],
    ['Rigler’s sign', 'On a supine X-ray, both sides of the bowel wall can be seen.', 'Suggests free air from a perforation.'],
    ['Trousseau’s sign of malignancy', 'Clots in superficial veins that come back or move from place to place.', 'Suggests a hidden cancer, such as pancreas, stomach or lung.', 'Not the same as Trousseau’s sign of low calcium.'],
    ['Virchow’s node (Troisier’s sign)', 'A hard, enlarged lymph node above the left clavicle.', 'Suggests spread from a cancer in the abdomen, classically the stomach.'],
    ['Sister Mary Joseph nodule', 'A firm lump at the umbilicus.', 'Suggests spread from a cancer in the abdomen or pelvis. An umbilical hernia can look similar.'],
    ['Caput medusae', 'Swollen veins spreading out from the umbilicus.', 'Suggests portal hypertension. Below the umbilicus the blood flows towards the legs.', 'If it flows towards the head, think of a blocked inferior vena cava.'],
  ]),
  ...topic('Abdominal X-ray', [
    ['Check the film first (RIPE)', 'Rotation: spinous processes central, pelvis symmetrical.', 'Inspiration and adequacy: enough penetration, psoas edges visible.', 'Position: supine, erect or decubitus.', 'Exposure: whole abdomen included, and both diaphragms if looking for free air.'],
    ['30-second X-ray check', '1. Is the film good enough?', '2. Free air under the diaphragm?', '3. Stomach dilated?', '4. Small bowel over 3 cm?', '5. Colon over 6 cm, or cecum over 9 cm?', '6. Gas in the rectum?', '7. A point where wide bowel becomes narrow?', '8. Calcifications?', '9. Liver, spleen, kidneys, bladder?', '10. Bones, tubes, lines, clips, foreign bodies?'],
    ['Bowel width (3, 6, 9)', 'Small bowel: up to 3 cm.', 'Colon: up to 6 cm.', 'Cecum: up to 9 cm. Over 12 cm has a high risk of perforation.'],
    ['Small or large bowel?', 'Small bowel: central. Its folds (valvulae conniventes) cross the whole width.', 'Large bowel: around the edge. Its folds (haustra) usually do not cross the whole width.'],
    ['Small bowel obstruction', 'Central loops over 3 cm, several fluid levels on an erect film, little gas in the colon or rectum.', 'Common causes: adhesions, hernia, tumor, Crohn’s disease.', 'Wide bowel alone does not prove it. If in doubt, CT.'],
    ['Large bowel obstruction', 'Colon over 6 cm around the edge, often no gas in the rectum. A cecum over 9 cm is worrying.', 'Common causes: tumor, volvulus, stricture. Ogilvie syndrome looks the same with nothing blocking it.'],
    ['Free air', 'Erect film: a crescent of air under the diaphragm.', 'Supine film: Rigler’s sign, a visible falciform ligament, or gas in odd places.', 'Suggests a perforation. A normal film does not rule it out: CT is more sensitive.'],
    ['Calcifications', 'Kidney stones: over the kidney. Ureteric stones: along the line of the ureter. Bladder stones: pelvis.', 'Phleboliths: small, round, in the pelvis. They often look like ureteric stones.', 'Gallstones: right upper quadrant. Only about 1 or 2 in 10 show up.', 'Pancreas: chronic pancreatitis. Vessels: aorta and iliac arteries.'],
  ]),
  ...topic('Chest pain', [
    ['Six causes to exclude first', 'Acute coronary syndrome', 'Aortic dissection', 'Pulmonary embolism', 'Tension pneumothorax', 'Cardiac tamponade', 'Esophageal rupture (Boerhaave)'],
    ['Chest pain, first steps', '1. ABCDE and vital signs. BP in both arms if dissection is possible.', '2. ECG within 10 minutes of arrival. Compare with an old one.', '3. High-sensitivity troponin, and again 1 to 3 hours later.', '4. Chest X-ray, echo, CT pulmonary angiogram or CT aorta, as the picture suggests.', '5. Treat the cause.'],
    ['What the pain feels like', 'Pressure or heaviness: acute coronary syndrome.', 'On exertion, gone with rest: angina.', 'Sudden, tearing, to the back: aortic dissection.', 'Sharp, worse on breathing in: pulmonary embolism, pneumothorax, pericarditis, pneumonia.', 'Better leaning forward: pericarditis.', 'After forceful vomiting: esophageal rupture.', 'Burning after meals: reflux. Burning in one dermatome: shingles.', 'These are clues. None of them rules out a dangerous cause.'],
    ['Acute coronary syndrome', 'Pressure or heaviness, spreading to the arm or jaw, with sweating or nausea.', 'A normal first ECG or first troponin does not rule it out. Repeat both.', 'A raised troponin is not always a heart attack: also pulmonary embolism, myocarditis, sepsis.', 'STEMI: urgent reperfusion.'],
    ['Aortic dissection', 'Sudden pain, worst at the start, tearing, to the back.', 'Pulse or BP difference between the arms, a neurological deficit, a new aortic regurgitation murmur. All can be absent.', 'CT angiogram of the aorta.', 'Type A (ascending): emergency surgery. Type B: medical treatment unless complicated.', 'Think of it before giving thrombolysis or anticoagulation.'],
    ['Pulmonary embolism', 'Pain on breathing in, breathlessness, fast pulse, low oxygen, risk factors for clots.', 'D-dimer only helps when the probability is low or intermediate. If it is high, go to CT pulmonary angiogram.', 'Anticoagulation. Thrombolysis if the patient is unstable (high risk).'],
    ['Tension pneumothorax', 'Sudden one-sided pain, severe breathlessness, low BP, no breath sounds on that side. The trachea moves late.', 'Diagnose it at the bedside. Do not wait for an X-ray.', 'Decompress at once, then a chest drain.'],
    ['Cardiac tamponade', 'Beck’s triad: low BP, raised JVP, muffled heart sounds. Most patients do not have all three.', 'Pulsus paradoxus: systolic BP falls by more than 10 mmHg on breathing in. Electrical alternans is rare.', 'Echo, then urgent drainage.'],
    ['Esophageal rupture (Boerhaave)', 'Severe chest pain after vomiting, air under the skin, air in the mediastinum, sepsis. Often not all of them.', 'CT with contrast, or a contrast swallow. Urgent surgical review.'],
    ['Pericarditis', 'Sharp pain, worse on breathing in, better leaning forward. A friction rub.', 'ECG: widespread ST elevation with PR depression.', 'NSAID with colchicine, and treat the cause.'],
    ['Pneumonia or pleurisy', 'Fever, cough, pain on breathing in, crackles in one area.', 'Shadowing on the chest X-ray. Antibiotics for pneumonia.'],
    ['Reflux or esophageal spasm', 'Burning behind the sternum, after meals, worse lying down, acid in the mouth.', 'Only after the dangerous causes are excluded.'],
    ['Chest wall pain (costochondritis)', 'Pain in one spot that pressing brings back. No other illness.', 'Tenderness does not completely rule out acute coronary syndrome.'],
    ['Shingles (herpes zoster)', 'Burning pain in one dermatome. The rash may come later.', 'Antivirals and pain relief.'],
    ['Other causes of chest pain', 'Myocarditis, aortic stenosis, hypertrophic cardiomyopathy, mitral valve prolapse.', 'Sickle cell acute chest syndrome, mediastinitis, cancer of the lung or pleura.', 'Cervical radiculopathy, panic attack.'],
  ]),
  ...topic('Neurological signs', [
    ['Babinski sign', 'Stroke the outer sole from the heel up. The big toe goes up and the others fan out.', 'Upper motor neuron lesion. Normal in babies, up to about 2 years.'],
    ['Hoffmann’s sign', 'Flick the nail of the middle finger down. The thumb and index finger bend.', 'Upper motor neuron lesion, often in the neck. Not reliable on its own.'],
    ['Clonus', 'Rhythmic beats of a muscle when it is stretched quickly, usually at the ankle.', 'Upper motor neuron lesion.'],
    ['Pronator drift', 'Arms out, palms up, eyes closed. One arm turns in and sinks.', 'Mild upper motor neuron weakness on that side.'],
    ['Lhermitte’s sign', 'Bending the neck sends an electric shock down the spine or limbs.', 'A problem in the cervical cord, such as multiple sclerosis.'],
    ['Romberg’s sign', 'Feet together. Steady with the eyes open, sways or falls with them closed.', 'Loss of position sense (sensory ataxia). Not a cerebellar test: cerebellar patients sway with their eyes open too.'],
    ['Nystagmus', 'Rhythmic eye movements: horizontal, vertical or rotating.', 'Inner ear, cerebellum or brainstem. Vertical nystagmus points to a central cause.'],
    ['Facial weakness', 'Whole side weak, forehead included: facial nerve (VII), as in Bell’s palsy.', 'Forehead spared: a central cause. Think of stroke.', 'Bell’s phenomenon is something else: the eye rolling up on closing, which is normal.'],
    ['Neck stiffness', 'Resistance or pain on bending the neck forward.', 'Meningitis or subarachnoid hemorrhage. Its absence does not rule them out.'],
    ['Kernig’s sign', 'Hip bent to 90°. Straightening the knee causes pain or resistance.', 'Suggests meningitis or subarachnoid hemorrhage. Often absent: a negative test does not rule out meningitis.'],
    ['Brudzinski’s sign', 'Bending the neck makes the hips and knees bend.', 'Suggests meningitis or subarachnoid hemorrhage. Often absent: a negative test does not rule out meningitis.'],
    ['Decorticate posture', 'Arms bent in to the chest, legs straight.', 'Brain lesion above the red nucleus, which is in the midbrain. GCS motor 3.'],
    ['Decerebrate posture', 'Arms and legs straight, arms turned in.', 'Brainstem lesion at or below the red nucleus. Usually worse than decorticate. GCS motor 2.'],
    ['Tremor', 'At rest: Parkinson’s disease.', 'On reaching for something: cerebellum.'],
  ]),
  ...topic('Neurological examination', [
    ['Glasgow Coma Scale', 'Eyes: 4 open, 3 to sound, 2 to pressure, 1 none.', 'Verbal: 5 oriented, 4 confused, 3 words, 2 sounds, 1 none.', 'Motor: 6 obeys, 5 localizes, 4 withdraws, 3 abnormal flexion, 2 extension, 1 none.', 'Head injury: 13–15 mild, 9–12 moderate, 3–8 severe.', '3 is the lowest possible score. It does not prove brain death.'],
    ['Levels of consciousness', 'Alert: awake, eyes open.', 'Lethargic: drowsy, wakes to moderate stimulation, drifts off again.', 'Obtunded: blunted, slow to respond.', 'Stupor: wakes only to vigorous stimulation, and only briefly.', 'Coma: cannot be woken.', 'People use these words differently. Write down what the patient does.'],
    ['Orientation', 'Person: what is your name?', 'Place: where are you now?', 'Time: what month is it?', 'Event: what happened to you?'],
    ['Pupils (PERRLA)', 'Pupils equal, round, reactive to light and accommodation.', 'Check the direct and the other eye’s response to light, then near focus.'],
    ['Reflex grades', '0: absent.', '1+: reduced.', '2+: normal.', '3+: brisk.', '4+: very brisk, with clonus.'],
    ['Reflex roots', 'Biceps C5–C6, brachioradialis C5–C6, triceps C7 (C6–C8), finger flexors C8.', 'Knee L2–L4, ankle S1–S2. Jaw jerk: cranial nerve V.'],
    ['Muscle power (MRC)', '0: nothing.', '1: flicker.', '2: moves with gravity removed.', '3: moves against gravity.', '4: moves against some resistance.', '5: normal.'],
    ['Cranial nerves', 'I: smell.', 'II: acuity, fields, fundus, pupils.', 'III, IV, VI: eye movements, ptosis, double vision, pupils. VI palsy can come from raised intracranial pressure alone.', 'V: facial sensation, chewing, corneal reflex.', 'VII: raise eyebrows, close eyes, smile, puff cheeks.', 'VIII: hearing (Rinne, Weber), balance.', 'IX, X: palate, gag, voice, swallowing. The uvula moves away from the weak side.', 'XI: shoulder shrug, turning the head.', 'XII: tongue. It points to the weak side in a nerve lesion.'],
    ['Sensation', 'Light touch: cotton wool.', 'Pain and temperature: pin, cold and warm. Spinothalamic tract.', 'Vibration (128 Hz) and joint position: dorsal columns.', 'Cortical: object in the hand, number drawn on the palm, two points.', 'Glove and stocking loss: peripheral neuropathy.'],
    ['Cerebellar signs (DANISH)', 'Dysdiadochokinesia, Ataxia, Nystagmus, Intention tremor, Slurred speech, Hypotonia.', 'Test finger to nose, heel to shin, and rapid alternating movements.', 'The signs are on the same side as the lesion.'],
    ['Gait', 'Hemiplegic: stroke.', 'Shuffling, small steps: Parkinson’s disease.', 'Wide and staggering: cerebellum, alcohol.', 'Stamping, worse in the dark: loss of position sense.', 'High stepping: foot drop.', 'Waddling: weak hip muscles.'],
    ['Upper or lower motor neuron?', 'Upper: tone up, reflexes up, plantar extensor, little wasting, no fasciculations.', 'Lower: tone down, reflexes down, plantar flexor or absent, wasting, fasciculations.', 'In the first hours to weeks an upper lesion can be floppy with weak reflexes.'],
    ['Where is the lesion?', 'Cortex: aphasia, neglect, seizures.', 'Brainstem: cranial nerve signs on one side, limb signs on the other.', 'Spinal cord: a sensory level, bladder or bowel trouble.', 'Peripheral nerve: weakness and numbness in that nerve’s area.', 'Neuromuscular junction: weakness that gets worse with use (myasthenia gravis).', 'Muscle: weak shoulders and hips, normal sensation.'],
  ]),
  ...topic('Hand nerves', [
    ['Hand nerves, movement', 'Rock (fist): median nerve.', 'Paper (fingers straight, wrist back): radial nerve.', 'Scissors (fingers apart): ulnar nerve.', 'OK sign: anterior interosseous nerve, a branch of the median.', 'In a child’s elbow fracture, write down each one separately.'],
    ['Hand nerves, sensation', 'Median: tip of the index finger.', 'Ulnar: tip of the little finger.', 'Radial: first web space on the back of the hand.', 'Areas beyond these points vary a lot between people.'],
  ]),
]

/** Ignores case, accents, apostrophes and British or American spelling. */
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/[ao]e/g, 'e').replace(/our(s?)\b/g, 'or$1')
const index = cards.map(card => ({ card, title: plain(card.title), all: plain([card.title, card.topic, ...card.lines].join(' ')) }))

const wordsOf = (query: string) => plain(query).split(/\s+/).filter(Boolean)
/** Every word of the search is somewhere in the text. */
export const matches = (query: string, text: string) => wordsOf(query).every(w => plain(text).includes(w))

export function findCards(query: string): Card[] {
  const words = wordsOf(query)
  const found = index.filter(x => words.every(w => x.all.includes(w)))
  const rank = (title: string) => (!words.length ? 0 : title.startsWith(words.join(' ')) ? 0 : words.every(w => title.includes(w)) ? 1 : 2)
  return found.sort((a, b) => rank(a.title) - rank(b.title)).map(x => x.card)
}
