import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { clock } from '../lib/format';
import { NOTES_STRINGS } from '../strings';

export type VoicePlayerProps = {
  /** A file URI to play; null while it's being fetched (or isn't on this phone yet). */
  uri: string | null;
  /** The length known before the file loads (a fresh recording), in ms. */
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
};

const S = NOTES_STRINGS.voice;

/** A voice note: play / pause, how far along, and its length. */
export function VoicePlayer({ uri, durationMs, style }: VoicePlayerProps) {
  const theme = useTheme();
  const player = useAudioPlayer(uri ? { uri } : null);
  const status = useAudioPlayerStatus(player);
  const total = status.duration > 0 ? status.duration * 1000 : (durationMs ?? 0);
  const current = status.currentTime * 1000;

  // Back to the start when it ends, so the next tap plays it again.
  useEffect(() => {
    if (!status.didJustFinish) return;
    player.pause();
    void player.seekTo(0).catch(() => undefined);
  }, [status.didJustFinish, player]);

  const toggle = () => {
    tapFeedback();
    if (status.playing) {
      player.pause();
      return;
    }
    // Plays through the speaker even with the ring switch on silent: someone chose to listen.
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
      .catch(() => undefined)
      .then(() => player.play());
  };

  return (
    <View style={[styles.row, { backgroundColor: theme.backgroundSelected }, style]}>
      <IconButton
        icon={status.playing ? 'pause' : 'play'}
        accessibilityLabel={status.playing ? S.pause : S.play}
        background="primary"
        color="onPrimary"
        iconSize={20}
        disabled={!uri}
        style={!uri && styles.waiting}
        onPress={toggle}
      />
      <View style={styles.track}>
        {uri ? (
          <ProgressBar fraction={total > 0 ? Math.min(1, current / total) : 0} accessibilityLabel={S.progress(clock(current), clock(total))} />
        ) : (
          <ThemedText type="caption" themeColor="textSecondary">
            {S.loading}
          </ThemedText>
        )}
      </View>
      <ThemedText type="caption" themeColor="textSecondary" tabular>
        {status.playing || current > 0 ? clock(current) : clock(total)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
  },
  track: {
    flex: 1,
    justifyContent: 'center',
  },
  waiting: {
    opacity: 0.5,
  },
});
