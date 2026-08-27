export const PROJECT_SPECIALTIES = [
  'HVAC',
  'Sanitare',
  'Termice',
  'Electrice',
  'Curenți slabi / IT / Securitate',
  'PSI',
  'BMS / Automatizări',
  'Gaze naturale',
  'Gaze medicale',
  'Frig tehnologic',
  'Fotovoltaice / Stocare / EV',
  'Construcții',
  'Structură',
  'Rețele exterioare / Utilități',
  'Amenajări exterioare',
  'Ascensoare / Transport vertical',
  'Echipamente tehnologice',
] as const;

export type ProjectSpecialty = (typeof PROJECT_SPECIALTIES)[number];
