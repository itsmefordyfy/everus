import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { EmptyState } from './empty-state';
import type { IconName } from './icon';
import { UI_STRINGS } from './strings';

/** How long a load may take before the spinner shows; local reads finish well within it. */
const SPINNER_DELAY_MS = 400;

export type LoadingStateProps = {
  /** Read out once the spinner shows; "Loading" by default. */
  accessibilityLabel?: string;
};

/**
 * A screen still loading. Reads are local and usually done in a few milliseconds, so the spinner waits a moment before
 * it shows: a sheet sliding up stays still inside instead of flashing a spinner that's gone before it finishes opening.
 */
export function LoadingState({ accessibilityLabel = UI_STRINGS.loading }: LoadingStateProps) {
  const theme = useTheme();
  const [showSpinner, setShowSpinner] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShowSpinner(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return <View style={[styles.center, { backgroundColor: theme.background }]}>{showSpinner && <ActivityIndicator color={theme.primary} accessibilityLabel={accessibilityLabel} />}</View>;
}

export type ErrorStateProps = {
  /** A calm line under the title; "your memories are safe" by default. */
  message?: string;
  /** Shows Try again. */
  onRetry?: () => void;
  /** A picture over the words: a feature passes Evy (`surprised`); ui/ never imports her. */
  illustration?: ReactNode;
};

/** Something failed: a calm title and line, Try again when it can be retried. Centered in the screen. */
export function ErrorState({ message, onRetry, illustration }: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      <EmptyState
        icon={illustration ? undefined : 'circle-alert'}
        illustration={illustration}
        title={UI_STRINGS.somethingWrong}
        message={message ?? UI_STRINGS.dataSafe}
        action={onRetry && <Button title={UI_STRINGS.tryAgain} variant="secondary" onPress={onRetry} />}
      />
    </View>
  );
}

export type NotFoundStateProps = { icon?: IconName; illustration?: ReactNode; title: string; message?: string };

/** A screen opened for a record that's gone: centered in the screen, like the loading and error states. */
export function NotFoundState({ icon = 'circle-help', illustration, title, message }: NotFoundStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      <EmptyState icon={icon} illustration={illustration} title={title} message={message} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
});
