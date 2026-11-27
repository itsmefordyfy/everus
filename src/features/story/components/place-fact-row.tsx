import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { IconSize, InputHeight, MinTouchSize, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { STORY_STRINGS } from '../strings';

export type PlaceFactRowProps = {
  value: string;
  onChangeText: (value: string) => void;
  maxLength: number;
  /**
   * The memory has a location (its photo's GPS) and a name for it: the row is read-only (owner, 2026-11-25), because the place is
   * where the photo was taken and the pin follows it. With no location the row is the editable text box as before.
   */
  locked?: boolean;
};

/**
 * The memory form's Where row (owner, 2026-11-23: a long place sat lower than its label and ran into it). A place that
 * is set reads as one line, ending in "…" when it is long, centred on the label like the other rows; tapping it opens a
 * bubble under the row with the whole name and Edit, which turns the row into the text box. No place yet: the text box,
 * so adding one is a single tap.
 */
export function PlaceFactRow({ value, onChangeText, maxLength, locked = false }: PlaceFactRowProps) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const typing = !locked && (editing || value.trim() === '');

  return (
    <View>
      <View style={styles.row}>
        <Icon name="map-pin" size={IconSize.medium} color="textSecondary" />
        <ThemedText type="label" themeColor="textSecondary">
          {STORY_STRINGS.form.placeRow}
        </ThemedText>
        {locked && <Icon name="lock" size={IconSize.small} color="textTertiary" />}
        {locked ? (
          <View style={styles.value} accessible accessibilityLabel={`${STORY_STRINGS.form.placeRow}: ${value}`} accessibilityHint={STORY_STRINGS.form.placeLocked} accessibilityState={{ disabled: true }}>
            <ThemedText type="body" themeColor="textSecondary" numberOfLines={2} ellipsizeMode="tail" selectable style={styles.valueText}>
              {value}
            </ThemedText>
          </View>
        ) : typing ? (
          <TextInput
            accessibilityLabel={STORY_STRINGS.form.place}
            placeholder={STORY_STRINGS.form.placeAdd}
            placeholderTextColor={theme.textTertiary}
            selectionColor={theme.primary}
            cursorColor={theme.primary}
            value={value}
            onChangeText={onChangeText}
            // Opened from the bubble's Edit: straight into the text, keyboard up.
            autoFocus={editing}
            onBlur={() => setEditing(false)}
            maxLength={maxLength}
            autoCapitalize="words"
            returnKeyType="done"
            style={[styles.input, { color: theme.text }]}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${STORY_STRINGS.form.placeRow}: ${value}`}
            accessibilityHint={STORY_STRINGS.form.placeShowAllHint}
            accessibilityState={{ expanded: showAll }}
            onPress={() => {
              tapFeedback();
              setShowAll((open) => !open);
            }}
            style={({ pressed }) => [styles.value, pressed && styles.pressed]}>
            <ThemedText type="body" numberOfLines={1} ellipsizeMode="tail" style={styles.valueText}>
              {value}
            </ThemedText>
          </Pressable>
        )}
      </View>

      {locked && (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.lockedNote}>
          {STORY_STRINGS.form.placeLocked}
        </ThemedText>
      )}

      {showAll && !typing && !locked && (
        <View style={styles.bubbleWrap}>
          {/* The caret points up at the place it explains. */}
          <View style={[styles.caret, { backgroundColor: theme.text }]} />
          <View style={[styles.bubble, { backgroundColor: theme.text }]}>
            <ThemedText type="body" themeColor="background" selectable style={styles.bubbleText}>
              {value}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={STORY_STRINGS.form.placeEdit}
              hitSlop={Spacing.two}
              onPress={() => {
                setShowAll(false);
                setEditing(true);
              }}
              style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
              <Icon name="pencil" size={IconSize.small} color="background" />
              <ThemedText type="secondarySemiBold" themeColor="background">
                {STORY_STRINGS.form.placeEdit}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: InputHeight + Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  input: {
    ...Typography.body,
    // iOS draws a TextInput's line height from the top, which left the text below the label: no line height here.
    lineHeight: undefined,
    flex: 1,
    textAlign: 'right',
    minHeight: MinTouchSize,
    paddingVertical: 0,
  },
  value: {
    flex: 1,
    minHeight: MinTouchSize,
    justifyContent: 'center',
  },
  valueText: {
    textAlign: 'right',
  },
  lockedNote: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    marginTop: -Spacing.one,
    textAlign: 'right',
  },
  bubbleWrap: {
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    marginTop: -Spacing.two,
  },
  caret: {
    width: 12,
    height: 12,
    marginRight: Spacing.four,
    marginBottom: -6,
    transform: [{ rotate: '45deg' }],
    borderRadius: 2,
  },
  bubble: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
  },
  bubbleText: {
    flex: 1,
  },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTouchSize,
  },
  pressed: {
    opacity: 0.7,
  },
});
