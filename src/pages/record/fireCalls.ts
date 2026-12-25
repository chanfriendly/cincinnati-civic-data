/**
 * What a Fire Department call was for. The City's file has only a dispatch
 * code ("SICK - 26A2", "FALARM - 52B2"). The prefixes below were checked
 * against a year of calls and cover about 99% of them. A code we don't know
 * falls back to the national dispatch protocol number inside it.
 */

export type CallKind = 'medical' | 'crash' | 'fire' | 'alarm' | 'other';

export const CALL_KINDS: Array<{ id: CallKind; label: string }> = [
  { id: 'medical', label: 'Medical emergencies' },
  { id: 'alarm', label: 'Fire and carbon monoxide alarms' },
  { id: 'crash', label: 'Traffic crashes' },
  { id: 'fire', label: 'Fires' },
  { id: 'other', label: 'Rescues, hazards and the rest' },
];

const PREFIXES: Record<CallKind, string[]> = {
  medical: ['SICK', 'BREATH', 'FALL', 'PERDWN', 'EMS', 'EMS1', 'EMS2', 'CHESTPN', 'FAINT', 'SEIZURE', 'BLEED', 'ABDOM',
    'LIFT', 'STROKE', 'OD', 'INJF', 'ARREST', 'DIABETIC', 'HEARTPRB', 'BACKPN', 'PREG', 'HEADACHE', 'ALRGY', 'PSYCH',
    'CUT', 'CHOKE', 'EYEPRB', 'HEAT/COLD', 'BURN', 'ANIMATK', 'SUIC', 'ASSLTI', 'DOMINJ', 'SHOOT', 'STAB', 'TASER',
    'ROBBI', 'RAPEI', 'WALKIN', 'UNCON', 'CARDIAC', 'DROWN'],
  crash: ['ACCI', 'VEH', 'FTRACC', 'MVA'],
  fire: ['STILL', 'OUTDR', 'OUTLET', 'STRUCT', 'FRO', 'APPF', 'BLDG', 'VEHF', 'FIRE'],
  alarm: ['FALARM', 'CALARM'],
  // Some of these carry a protocol number that would read as medical: TRAP - 22B1 is an entrapment.
  other: ['INVEST', 'WIRES', 'FUMES', 'TRAP', 'STUCK', 'LOCK', 'SALV', 'DETAIL', 'INFOF', 'HYDR', 'FUEL1', 'CBRNE', 'MUTUALF'],
};
const KIND = new Map(Object.entries(PREFIXES).flatMap(([kind, all]) => all.map((p) => [p, kind as CallKind] as const)));

export function callKind(code: string | undefined): CallKind {
  const raw = (code ?? '').replace(/^=/, '').trim().toUpperCase();
  const known = KIND.get(raw.split(/[\s-]/)[0]);
  if (known) return known;
  const protocol = Number(raw.match(/\b(\d{1,2})[A-EO]\d/)?.[1] ?? NaN);
  if (protocol === 29) return 'crash';
  if (protocol >= 1 && protocol <= 37) return 'medical';
  if (protocol === 52) return 'alarm';
  if (protocol === 67 || protocol === 69 || protocol === 71) return 'fire';
  return 'other';
}
