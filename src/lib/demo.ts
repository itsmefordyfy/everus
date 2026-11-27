/**
 * Demo data (owner's request, 2026-11-22: "add toggle demo data on settings, use real sample photos"). With the
 * Settings switch on, the app opens its own database (`everus-demo.db`) holding a sample couple, Mia and Leo; the
 * owner's real database is closed, untouched, and opens again when the switch is turned off. In demo nothing syncs,
 * pushes, schedules a notification or updates a widget (the root runners are off), and the couple reads as linked
 * so every screen can be explored.
 */
export const DEMO_DATABASE_NAME = 'everus-demo.db';
/** The sample partner's member id (rows the partner "wrote" carry it in `updated_by`). */
export const DEMO_PARTNER_ID = 'demo-partner-leo';
export const DEMO_PARTNER_NAME = 'Leo';
export const DEMO_ME_NAME = 'Mia';
