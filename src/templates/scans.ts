import type { ExamBox, ExamPart } from './admission'

export interface ScanTemplate { id: string; name: string; for: string[]; probe: string; parts: ExamPart[]; procedure?: true; impressions: string[]
  strict?: true // its first impression only holds when every finding is normal
}

export const titleOf = ({ name }: ScanTemplate) => (/^.[A-Z]/.test(name) ? name : name.charAt(0).toUpperCase() + name.slice(1))

type Option = readonly [value: string, shown: string]
/** A finding with a normal answer, which comes first. "The rest is normal" may fill it in. */
const find = (id: string, name: string, normal: Option, ...others: Option[]): ExamBox => ({ id, name, options: [normal, ...others], normal: normal[0] })
/** A choice with no normal answer, so it always has to be chosen. */
const ask = (id: string, name: string, ...options: Option[]): ExamBox => ({ id, name, options })
const tick = (id: string, name: string, value = name): ExamBox => ({ id, name, options: [[value.charAt(0).toLowerCase() + value.slice(1), name]] })
const size = (id: string, name: string, unit: string, limits: [number, number], more: Partial<ExamBox> = {}): ExamBox => ({ id, name, unit, limits, ...more })
const alone = (label: string, box: ExamBox): ExamPart => ({ label, boxes: [{ ...box, name: '' }] })
const both = (label: string, id: string, normal: Option, ...others: Option[]): ExamPart => ({ label, place: 'on the', boxes: [find(`${id}-right`, 'right', normal, ...others), find(`${id}-left`, 'left', normal, ...others)] })

const sliding = both('Lung sliding', 'sliding', ['lung sliding present', 'Present'], ['lung sliding absent', 'Absent'])
const pleura = both('Pleural fluid', 'pleura', ['no pleural effusion', 'None'], ['pleural effusion', 'Present'])
const contractility: [Option, ...Option[]] = [['normal LV contractility', 'Normal'], ['hyperdynamic LV contractility', 'Hyperdynamic']]
const ivc: ExamPart = { label: 'IVC', lead: 'IVC', boxes: [size('ivc', 'cm', 'cm', [0.2, 5], { optional: true }), ask('collapse', 'collapse', ['>50% collapse', 'More than 50%'], ['<50% collapse', 'Less than 50%'])] }

// The user's own templates (27 Dec 2026), in the wording of their short versions. Nothing in them is filled in beforehand.
// The user chose the cut-offs: an aorta of exactly 3.0 cm is normal, a gallbladder wall of exactly 3 mm is thickened.
// Added by us and kept by the user, because the template gave only the normal answer: heart effusion with RV collapse, raised kidney echogenicity,
// tube not in the trachea, gallbladder not seen. Also added: CO2 for a breathing tube, side and strength for a nerve block.
// `limits` only catch typing slips. The user confirmed them.
export const scans: ScanTemplate[] = [
  {
    strict: true, id: 'efast', name: 'eFAST', for: ['blunt trauma', 'penetrating trauma'], probe: 'curvilinear and linear', impressions: ['Negative eFAST', 'Positive eFAST for '],
    parts: [
      { label: 'Free fluid', place: 'in', boxes: ['RUQ', 'LUQ', 'pelvis'].map(name => find(name.toLowerCase(), name, ['no free fluid', 'None'], ['free fluid', 'Present'])) },
      alone('Heart', find('heart', '', ['no pericardial effusion', 'No pericardial effusion'], ['pericardial effusion', 'Pericardial effusion'])),
      sliding,
      both('Pleural fluid', 'pleura', ['no pleural effusion or hemothorax', 'None'], ['pleural effusion', 'Pleural effusion'], ['hemothorax', 'Hemothorax']),
    ],
  },
  {
    id: 'rush', name: 'RUSH', for: ['undifferentiated shock', 'hypotension'], probe: 'phased array, curvilinear and linear',
    impressions: ['hypovolemic', 'cardiogenic', 'obstructive', 'distributive'].map(kind => `Findings consistent with ${kind} shock`),
    parts: [
      { label: 'Pump', boxes: [
        find('lv', 'LV', ...contractility, ['reduced LV contractility', 'Reduced']),
        find('effusion', 'effusion', ['no pericardial effusion', 'None'], ...['small', 'moderate', 'large'].map(s => [`${s} pericardial effusion`, s.charAt(0).toUpperCase() + s.slice(1)] as const)),
        find('tamponade', 'tamponade', ['no tamponade physiology', 'No'], ['tamponade physiology', 'Yes']),
        find('rv', 'RV', ['normal RV size', 'Normal size'], ['dilated RV', 'Dilated'], ['dilated RV with septal flattening', 'Dilated, septum flattened']),
      ] },
      ivc,
      alone('Free fluid', find('fluid', '', ['no peritoneal free fluid', 'None'], ['peritoneal free fluid', 'Present'])),
      sliding, pleura,
      alone('Aorta', find('aorta', '', ['aorta 3.0 cm or less, no aneurysm', '3.0 cm or less'], ['aorta over 3.0 cm', 'Over 3.0 cm'])),
      both('Leg veins', 'veins', ['femoral and popliteal veins fully compressible', 'Compressible'], ['femoral or popliteal vein not compressible, thrombus seen', 'Not compressible, thrombus']),
    ],
  },
  {
    strict: true, id: 'echo', name: 'limited echo', for: ['chest pain', 'dyspnea', 'hypotension', 'syncope'], probe: 'phased array (PSLA, PSSA, A4C, subcostal)', impressions: ['Normal gross cardiac function without effusion or RV strain'],
    parts: [
      alone('Pericardium', find('pericardium', '', ['no pericardial effusion', 'No effusion'], ['pericardial effusion without RV diastolic collapse', 'Effusion, no RV diastolic collapse'], ['pericardial effusion with RV diastolic collapse', 'Effusion with RV diastolic collapse'])),
      { label: 'LV', boxes: [{ ...find('lv', '', ...contractility, ...['mildly', 'moderately', 'severely'].map(s => [`${s} reduced LV contractility`, `${s.charAt(0).toUpperCase()}${s.slice(1)} reduced`] as const)) }] },
      { label: 'RV', boxes: [find('rv', 'size', ['normal RV size', 'Normal'], ['dilated RV', 'Dilated']), find('septum', 'septum', ['no septal flattening', 'Normal'], ['septal flattening (D-sign)', 'Flattened (D-sign)'])] },
      ivc,
    ],
  },
  {
    strict: true, id: 'lung', name: 'lung', for: ['acute dyspnea', 'hypoxia', 'possible pneumothorax', 'possible pleural effusion'], probe: 'linear and curvilinear', impressions: ['Normal lung aeration on both sides, no pneumothorax or pleural effusion', 'Findings consistent with '],
    parts: [sliding, both('Pattern', 'pattern', ['predominant A-line pattern', 'A-lines'], ['focal B-lines', 'Focal B-lines'], ['diffuse B-lines', 'Diffuse B-lines']), pleura],
  },
  {
    strict: true, id: 'ett', name: 'breathing tube check', for: ['intubation'], probe: 'high-frequency linear', impressions: ['Confirmed intratracheal ETT placement'],
    parts: [
      alone('Trachea', find('trachea', '', ['single air-mucosa interface in the trachea', 'Tube in the trachea'], ['no tube seen in the trachea', 'No tube seen'])),
      alone('Esophagus', find('esophagus', '', ['esophagus empty, no double tract sign', 'Empty'], ['double tract sign, tube in the esophagus', 'Double tract sign'])),
      both('Lung sliding', 'sliding', ['lung sliding present after intubation', 'Present'], ['lung pulse only', 'Lung pulse only'], ['lung sliding absent', 'Absent']),
      { label: 'CO₂', boxes: [{ ...ask('co2', '', ['end-tidal CO2 detected', 'Detected'], ['end-tidal CO2 NOT detected', 'NOT detected']), optional: true }] },
    ],
  },
  {
    id: 'biliary', name: 'RUQ biliary', for: ['RUQ abdominal pain', 'epigastric pain', 'nausea and vomiting', 'jaundice'], probe: 'curvilinear', impressions: ['No acute sonographic evidence of cholecystitis', 'Findings concerning for '],
    parts: [
      { label: 'Gallbladder', boxes: [
        find('gallbladder', '', ['gallbladder normal caliber', 'Normal caliber'], ['gallbladder distended', 'Distended'], ['gallbladder not seen', 'Not seen']),
        find('stones', 'stones', ['no gallstones', 'None'], ['gallstones', 'Present']),
      ] },
      { label: 'Gallbladder wall', lead: 'Gallbladder wall', boxes: [size('wall', 'mm', 'mm', [0.5, 30], { optional: true }), find('wall-is', '', ['not thickened', 'Normal (under 3 mm)'], ['thickened', 'Thickened (from 3 mm)'])] },
      alone('Fluid around it', find('fluid', '', ['no pericholecystic fluid', 'None'], ['pericholecystic fluid', 'Present'])),
      alone('Sonographic Murphy’s', find('murphy', '', ['negative sonographic Murphy’s sign', 'Negative'], ['positive sonographic Murphy’s sign', 'Positive'])),
      { label: 'CBD', lead: 'CBD', boxes: [size('cbd', 'mm', 'mm', [0.5, 40], { optional: true }), find('cbd-is', '', ['normal caliber', 'Normal'], ['dilated', 'Dilated'])] },
    ],
  },
  {
    id: 'renal', name: 'renal and bladder', for: ['flank pain', 'hematuria', 'acute kidney injury', 'urinary retention'], probe: 'curvilinear', impressions: ['No hydronephrosis or urinary retention'],
    parts: [
      both('Hydronephrosis', 'hydro', ['no hydronephrosis', 'None'], ['mild hydronephrosis', 'Mild'], ['moderate hydronephrosis', 'Moderate'], ['severe hydronephrosis', 'Severe']),
      both('Echogenicity', 'echo', ['normal kidney echogenicity', 'Normal'], ['increased kidney echogenicity', 'Increased']),
      { label: 'Bladder', lead: 'Bladder', boxes: [ask('bladder', '', ['decompressed', 'Decompressed'], ['distended', 'Distended']), size('volume', 'mL', 'mL', [0, 3000], { optional: true, says: 'about' })] },
      alone('Ureteral jets', ask('jets', '', ['ureteral jets seen on both sides', 'Seen on both sides'])),
    ],
  },
  {
    id: 'aorta', name: 'abdominal aorta', for: ['abdominal pain', 'back pain', 'syncope', 'pulsatile abdominal mass'], probe: 'curvilinear', impressions: ['No abdominal aortic aneurysm (3.0 cm or less)', 'AAA measuring '],
    parts: [
      { label: 'Aorta', lead: 'Aorta (outer to outer)', boxes: ['proximal', 'mid', 'distal'].map(name => size(name, name, 'cm', [0.5, 15], { says: name, hint: 'cm' })) },
      alone('Iliac arteries', find('iliacs', '', ['normal iliac caliber', 'Normal (under 1.5 cm)'], ['dilated iliac artery', 'Dilated (1.5 cm or more)'])),
      alone('Dissection flap', find('flap', '', ['no dissection flap', 'None'], ['dissection flap seen', 'Seen'])),
    ],
  },
  {
    strict: true, id: 'bowel', name: 'bowel', for: ['abdominal pain', 'vomiting', 'obstipation', 'possible SBO'], probe: 'curvilinear', impressions: ['No sonographic evidence of small bowel obstruction', 'Findings consistent with small bowel obstruction'],
    parts: [
      { label: 'Widest small bowel', lead: 'Widest small bowel loop', boxes: [size('loop', 'cm', 'cm', [0.5, 12], { optional: true }), find('loop-is', '', ['not dilated', 'Normal (under 2.5 cm)'], ['dilated', 'Dilated (2.5 cm or more)'])] },
      alone('Peristalsis', find('peristalsis', '', ['normal forward peristalsis', 'Normal, forward'], ['to-and-fro peristalsis', 'To-and-fro'], ['no peristalsis', 'None'])),
      alone('Bowel wall', find('wall', '', ['no bowel wall thickening', 'Normal (under 3 mm)'], ['bowel wall thickened', 'Thickened'])),
      alone('Fluid between loops', find('fluid', '', ['no interloop free fluid', 'None'], ['interloop free fluid (tanga sign)', 'Present (tanga sign)'])),
    ],
  },
  {
    id: 'line', name: 'guided venous access', for: ['shock', 'vasopressor requirement', 'difficult peripheral access'], probe: 'high-frequency linear', procedure: true, impressions: ['Uncomplicated US-guided venous access'],
    parts: [
      { label: 'Line', boxes: [
        ask('line', '', ['central venous line', 'Central venous'], ['peripheral IV', 'Peripheral IV']),
        ask('side', '', ['right', 'Right'], ['left', 'Left']),
        ask('vein', '', ['IJV', 'IJV'], ['femoral vein', 'Femoral'], ['basilic vein', 'Basilic'], ['brachial vein', 'Brachial']),
      ] },
      { label: 'Before', boxes: [tick('patent', 'Vein patent and compressible'), tick('artery', 'Artery identified and avoided')] },
      { label: 'Technique', boxes: [tick('sterile', 'Sterile prep, drape and probe cover'), tick('local', '1% lidocaine to skin'), tick('tip', 'Needle tip followed into the vein'), tick('blood', 'Dark, non-pulsatile blood return')] },
      { label: 'Confirmed by', boxes: [tick('wire', 'Guidewire seen in the vein before dilation'), tick('flush', 'Catheter advanced without resistance, flushes easily'), tick('lungs', 'Lung sliding on both sides afterwards')] },
      { label: 'Complications', boxes: [tick('complications', 'None', 'no immediate complications')] },
    ],
  },
  {
    id: 'block', name: 'guided nerve block', for: ['hip fracture', 'rib fractures', 'extremity trauma', 'laceration'], probe: 'high-frequency linear', procedure: true, impressions: ['Successful nerve block'],
    parts: [
      { label: 'Block', boxes: [
        ask('block', '', ...['Fascia iliaca', 'Serratus anterior', 'Forearm', 'Brachial plexus'].map(b => [`${b.toLowerCase()} block`, b] as const)),
        ask('side', '', ['right', 'Right'], ['left', 'Left']),
      ] },
      { label: 'Drug', join: ' ', boxes: [size('volume', 'mL', 'mL', [0.5, 100]), size('strength', '%', '%', [0.05, 5]), ask('drug', '', ...['Ropivacaine', 'Bupivacaine', 'Lidocaine'].map(d => [d.toLowerCase(), d] as const))] },
      { label: 'Before', boxes: [tick('anatomy', 'Neurovascular structures identified'), tick('intact', 'Neurovascular exam intact before the block')] },
      { label: 'Technique', boxes: [size('gauge', 'needle gauge', 'G echogenic needle in-plane', [14, 30]), { id: 'target', name: 'tip guided to', says: 'tip guided to' }, tick('skin', 'Chlorhexidine and local to skin'), tick('aspiration', 'Negative aspiration before injection'), tick('spread', 'Spread seen around the target')] },
      { label: 'Afterwards', boxes: [tick('tolerated', 'Tolerated well, no paresthesias'), tick('last', 'No signs of LAST')] },
      { label: 'Complications', boxes: [tick('complications', 'None', 'no complications')] },
    ],
  },
]

/** A size that a normal answer or impression would contradict, from this value up. */
export const scanClashes: [scan: string, sizes: string[], from: number, box: string, value: string][] = [
  ['aorta', ['proximal', 'mid', 'distal'], 3.01, 'impression', 'No abdominal aortic aneurysm'],
  ['biliary', ['wall'], 3, 'wall-is', 'not thickened'],
  ['bowel', ['loop'], 2.5, 'loop-is', 'not dilated'],
]
