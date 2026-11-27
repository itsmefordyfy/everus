import { Image, type ImageContentFit } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SyncedTable } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { mediaUri } from '@/lib/media';

import { ensureLocalMedia } from '../sync/media';
import { nativeMediaDownloader } from '../sync/media-native';

export type MediaImageProps = {
  /** The synced table and media column the picture belongs to (e.g. `memory_media` / `uri`, `people` / `photo`). */
  table: SyncedTable;
  column: string;
  rowId: string;
  /** The row's stored value for `column` (`documents://…`), or null when this phone has no file yet. */
  stored: string | null;
  /** When the file must be downloaded, fetch the 400 px thumbnail first where there is one (memory photos in lists and grids). */
  thumb?: boolean;
  style?: StyleProp<ViewStyle>;
  contentFit?: ImageContentFit;
  /** What screen readers hear; leave out for a decorative picture. */
  accessibilityLabel?: string;
  /** Shown while the file isn't here (downloading, offline, missing); a soft tinted block by default. */
  placeholder?: ReactNode;
};

/** The thumbnail column of a table's media column, where there is one. */
const THUMB_COLUMN: Partial<Record<SyncedTable, Record<string, string>>> = { memory_media: { uri: 'thumb_uri' } };

const fileHere = (stored: string | null) => !!stored && nativeMediaDownloader.exists(stored);

/**
 * A synced photo: this phone's file when it has it, else the couple's copy, downloaded once on first
 * show (`ensureLocalMedia`) with a soft placeholder meanwhile (no spinner flash). A file that can't be
 * had or won't load shows the placeholder, never an error.
 */
export function MediaImage({ table, column, rowId, stored, thumb = false, style, contentFit = 'cover', accessibilityLabel, placeholder }: MediaImageProps) {
  const theme = useTheme();
  const thumbColumn = thumb ? THUMB_COLUMN[table]?.[column] : undefined;
  // The full file when it's here (expo-image scales it down); the thumbnail only saves a download.
  const direct = fileHere(stored) ? mediaUri(stored) : null;
  const key = `${table}|${rowId}|${column}|${thumbColumn ?? ''}|${stored ?? ''}`;
  const [fetched, setFetched] = useState<{ key: string; uri: string | null } | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  useEffect(() => {
    if (direct) return;
    let current = true;
    void (async () => {
      const first = thumbColumn ? await ensureLocalMedia(table, rowId, thumbColumn).catch(() => null) : null;
      const uri = first ?? (await ensureLocalMedia(table, rowId, column).catch(() => null));
      if (current) setFetched({ key, uri });
    })();
    return () => {
      current = false;
    };
  }, [direct, key, table, rowId, column, thumbColumn]);

  const uri = direct ?? (fetched?.key === key ? fetched.uri : null);
  const showImage = uri !== null && broken !== uri;
  return (
    <View
      style={[styles.frame, { backgroundColor: theme.backgroundSecondary }, style]}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}>
      {showImage ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit={contentFit} transition={150} accessible={false} onError={() => setBroken(uri)} />
      ) : (
        placeholder ?? null
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
});
