/**
 * Year in Love (EverUs Pro, `year_recap`): an auto-built story of one calendar year from the couple's memories,
 * milestones and the counts of their notes, shareable as a one-page card or a PDF. Other features import only from here
 * (the Us tab: `YearRecapRow`).
 */
export { YearRecapRow } from './components/year-recap-row';
export { YearRecapScreen } from './components/year-recap-screen';
export { buildYearRecap, recapYears, type YearRecap, type RecapInput } from './lib/year-recap';

/** Where Plus gates the recap: the Us tab's row (paywall on tap, Plus pill) and the route itself (`PlusGate`). */
export const PLUS_SURFACES = [
  { key: 'year_recap', where: 'components/year-recap-row.tsx, src/app/recap/index.tsx (PlusGate)', what: 'The Year in Love recap' },
] as const;
