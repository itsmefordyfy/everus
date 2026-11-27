import type { WatchCommand } from '../types';

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/**
 * Turns what the Watch sent into a command, or null. A message crosses a process boundary and an app version
 * boundary (the Watch app can be older or newer than this one), so nothing in it is trusted until it is checked.
 */
export function parseWatchCommand(json: string): WatchCommand | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const c = raw as Record<string, unknown>;
  if (!isText(c.id)) return null;
  const id = c.id;
  switch (c.type) {
    case 'snapshot.request':
    case 'pulse.send':
      return { id, type: c.type };
    case 'note.send':
      return isText(c.noteId) ? { id, type: 'note.send', noteId: c.noteId } : null;
    default:
      return null;
  }
}
