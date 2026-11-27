import * as Calendar from 'expo-calendar';

/**
 * Puts a planned date in the phone's own calendar (expo-calendar). Nothing is remembered anywhere: no event id is kept,
 * so adding twice makes two events, as the system's own "Add to calendar" does. iOS asks only for write access (it
 * never reads the owner's calendar); Android has no write-only access, so it asks for calendar access and picks the
 * primary writable calendar.
 */

export type PhoneCalendarResult = 'added' | 'denied' | 'no-calendar' | 'failed';

/** How long the event lasts when a plan has only a start: an evening out. */
const EVENT_MS = 2 * 60 * 60 * 1000;

export type PhoneCalendarEvent = { title: string; start: string; place: string | null; notes: string | null; link: string | null };

async function allowed(): Promise<boolean> {
  const writeOnly = process.env.EXPO_OS === 'ios';
  const current = await Calendar.getCalendarPermissions(writeOnly);
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Calendar.requestCalendarPermissions(writeOnly)).granted;
}

async function targetCalendar(): Promise<Calendar.ExpoCalendar | null> {
  if (process.env.EXPO_OS === 'ios') return Calendar.getDefaultCalendarSync();
  const writable = (await Calendar.getCalendars()).filter((calendar) => calendar.allowsModifications);
  return writable.find((calendar) => calendar.isPrimary) ?? writable.find((calendar) => calendar.isVisible) ?? writable[0] ?? null;
}

export async function addToPhoneCalendar(event: PhoneCalendarEvent): Promise<PhoneCalendarResult> {
  try {
    if (!(await allowed())) return 'denied';
    const calendar = await targetCalendar();
    if (!calendar) return 'no-calendar';
    const startDate = new Date(event.start);
    if (Number.isNaN(startDate.getTime())) return 'failed';
    const notes = [event.notes, event.link].filter(Boolean).join('\n\n');
    await calendar.createEvent({
      title: event.title,
      startDate,
      endDate: new Date(startDate.getTime() + EVENT_MS),
      location: event.place ?? undefined,
      notes: notes || undefined,
      url: event.link ?? undefined,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    return 'added';
  } catch {
    return 'failed';
  }
}
