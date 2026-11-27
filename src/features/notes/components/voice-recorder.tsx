import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { clock } from '../lib/format';
import { NOTES_STRINGS } from '../strings';
import { VoicePlayer } from './voice-player';

/** The plan's voice-note length. */
export const VOICE_MAX_MS = 2 * 60 * 1000;

/** Read only in event handlers (start, stop), never while rendering. */
const clockMs = () => Date.now();

export type RecordedVoice = { uri: string; durationMs: number };

export type VoiceRecorderProps = {
  value: RecordedVoice | null;
  onChange: (value: RecordedVoice | null) => void;
  /** Tells the form a recording is running (Save waits for it to stop). */
  onRecordingChange?: (recording: boolean) => void;
};

const S = NOTES_STRINGS.voice;

/**
 * Records a voice note of up to two minutes with the microphone (asked for only when Record is tapped), then lets the
 * writer listen before sending, record again or remove it. The file stays where expo-audio put it until the form saves
 * it (`keepFile`).
 */
export function VoiceRecorder({ value, onChange, onRecordingChange }: VoiceRecorderProps) {
  const theme = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'blocked' | 'failed' | null>(null);
  const stopping = useRef(false);
  const startedAt = useRef(0);
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReducedMotion();
  const beat = useSharedValue(1);

  const setRecordingState = (next: boolean) => {
    setRecording(next);
    onRecordingChange?.(next);
  };

  const start = async () => {
    tapFeedback();
    setProblem(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setProblem(permission.canAskAgain ? 'denied' : 'blocked');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = clockMs();
      // The two-minute limit: stop on time even if the writer is still talking.
      limit.current = setTimeout(() => void stop(), VOICE_MAX_MS);
      setRecordingState(true);
    } catch {
      setProblem('failed');
      setRecordingState(false);
    }
  };

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    if (limit.current) clearTimeout(limit.current);
    limit.current = null;
    const durationMs = Math.min(clockMs() - startedAt.current, VOICE_MAX_MS);
    try {
      await recorder.stop();
      // Back to playback mode, or iOS keeps playing through the earpiece.
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      const uri = recorder.uri;
      if (uri) onChange({ uri, durationMs });
      else setProblem('failed');
    } catch {
      setProblem('failed');
    } finally {
      stopping.current = false;
      setRecordingState(false);
    }
  };

  // A soft beat on the red dot while recording; still with Reduce Motion.
  useEffect(() => {
    if (recording && !reduceMotion) beat.set(withRepeat(withTiming(0.35, { duration: 700 }), -1, true));
    else {
      cancelAnimation(beat);
      beat.set(1);
    }
  }, [recording, reduceMotion, beat]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: beat.get() }));

  // Leaving the screen mid-recording: the hook releases the recorder; put the audio session back too.
  useEffect(
    () => () => {
      if (limit.current) clearTimeout(limit.current);
      void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    },
    [],
  );

  if (value && !recording) {
    return (
      <View style={styles.stack}>
        <View style={styles.row}>
          <VoicePlayer uri={value.uri} durationMs={value.durationMs} style={styles.flex} />
          <IconButton icon="x" accessibilityLabel={S.remove} color="textSecondary" background="backgroundSelected" onPress={() => onChange(null)} />
        </View>
        <Button title={S.reRecord} variant="ghost" size="small" icon="rotate-ccw" onPress={() => void start()} />
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <View style={[styles.recorder, { backgroundColor: theme.backgroundSelected }]}>
        {recording ? (
          <>
            <Animated.View style={[styles.dot, { backgroundColor: theme.statusDanger }, dotStyle]} />
            <View style={styles.flex}>
              <ThemedText type="label">{S.recording}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" tabular>
                {`${clock(state.durationMillis)} / ${clock(VOICE_MAX_MS)}`}
              </ThemedText>
            </View>
            <IconButton icon="square" accessibilityLabel={S.stop} background="primary" color="onPrimary" filled onPress={() => void stop()} />
          </>
        ) : (
          <>
            <IconButton icon="mic" accessibilityLabel={S.record} background="primary" color="onPrimary" iconSize={20} onPress={() => void start()} />
            <View style={styles.flex}>
              <ThemedText type="label">{S.record}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {S.limit}
              </ThemedText>
            </View>
          </>
        )}
      </View>
      {problem === 'blocked' ? (
        <Notice tone="warning">
          <ThemedText type="secondary">{S.micDenied}</ThemedText>
          <Button title={S.openSettings} variant="ghost" size="small" onPress={() => void Linking.openSettings().catch(() => undefined)} />
        </Notice>
      ) : problem ? (
        <Notice tone={problem === 'denied' ? 'warning' : 'danger'} message={problem === 'denied' ? S.micDenied : S.failed} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  recorder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
    minHeight: 60,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: Spacing.two,
  },
});
