// The first note under a picture, chosen by its title. The pictures themselves are other people's work, so they are never part of
// the app: each user adds them on their own computer. Written 27 Dec 2026, NOT CHECKED BY A DOCTOR, like the reference cards.
export const pictureNotes: Record<string, string[]> = {
  'Abdominal signs': [
    'Appendicitis: McBurney, Rovsing, psoas, obturator, Blumberg (rebound).',
    'Gallbladder: Murphy, Boas, Courvoisier.',
    'Bleeding or pancreatitis: Cullen, Grey Turner, Fox.',
    'Spleen: Kehr, Ballance. Bowel: Dance, Rigler.',
    'Cancer: Trousseau, Virchow (Troisier), Sister Mary Joseph. Portal hypertension: caput medusae.',
  ],
  'Abdominal X-ray': [
    'Film quality (RIPE), gas pattern, bowel width, free air, calcifications, bones and devices.',
    'Small bowel over 3 cm, colon over 6 cm, cecum over 9 cm.',
    'Small and large bowel obstruction side by side, and a 30-second checklist.',
  ],
  'All neurological signs': [
    'CAREFUL: the small print is too blurry to rely on. Use it only as an overview.',
    'Mental functions, cranial nerves, motor, reflexes, sensation, cerebellum, autonomic, meningeal signs, seizures, movement disorders, red flags.',
  ],
  'Chest pain': [
    'Six to exclude first: acute coronary syndrome, aortic dissection, pulmonary embolism, tension pneumothorax, tamponade, esophageal rupture.',
    'Also pericarditis, pneumonia, reflux, costochondritis, shingles.',
    'What the pain feels like, and the first steps: ABCDE, ECG within 10 minutes, troponin.',
  ],
  'Complete neurological examination': [
    'Order of the examination, cranial nerves I to XII, power (MRC 0 to 5), reflexes, sensation, DANISH, gait, Kernig, Brudzinski.',
    'Upper against lower motor neuron, and where the lesion is.',
    'Some reflex roots differ from the examination form: the poster has triceps C7–C8 and knee L3–L4.',
  ],
  'Hand nerves': [
    'Movement: rock is median, paper is radial, scissors is ulnar, OK sign is anterior interosseous.',
    'Skin areas vary a lot between people.',
  ],
  'Neuro assessment': [
    'CAREFUL: two mistakes on this poster.',
    '1. Decorticate posture comes from the brain, above the red nucleus, not in the cervical spine.',
    '2. A GCS of 3 does not prove brain death. It is only the lowest possible score.',
    'Also GCS, orientation, levels of consciousness, pupils (PERRLA), reflex grades, Babinski.',
  ],
  'Top 10 neurological signs': [
    'CAREFUL: number 10. Forehead spared means a central cause: think of stroke, not only the facial nerve.',
    '“Bell’s sign” is the wrong name for it. Bell’s phenomenon is the eye rolling up on closing, which is normal.',
    'Babinski, Kernig, Brudzinski, Romberg, pronator drift, Hoffmann, clonus, Lhermitte, nystagmus, facial weakness.',
  ],
}
