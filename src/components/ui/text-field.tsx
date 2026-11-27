import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { InputHeight, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { sanitizeNumeric, type NumericMode } from '@/lib/numeric';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'keyboardType'> & {
  label: string;
  /**
   * Restricts input to digits (`integer`) or digits with one decimal point (`decimal`). Filters typed and pasted text,
   * and picks the matching keypad.
   */
  numeric?: NumericMode;
  keyboardType?: TextInputProps['keyboardType'];
  hint?: string;
  error?: string | null;
  /** Unit or currency shown inside the field, e.g. "₱". */
  suffix?: string;
  /** Control at the end of the field. */
  trailing?: ReactNode;
  /** The label is drawn by the screen instead; screen readers still hear `label`. */
  labelHidden?: boolean;
  /** No fill: the words sit straight on what's behind (a letter's paper). The error outline still shows. */
  bare?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A labeled text field: the label above, a soft fill, the error (in `danger`) replacing the hint below. */
export function TextField({ label, hint, error, suffix, trailing, labelHidden = false, bare = false, style, multiline, numeric, keyboardType, onChangeText, editable, autoFocus, onFocus, onBlur, placeholder, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);

  // `autoFocus` focuses once the sheet has finished sliding up, not during it: an input focused mid-slide was laid out
  // while its sheet was still moving and drew its text about 6 pt below the middle of its box (measured on the new-wish
  // form, 2026-11-23), unlike every field focused later.
  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => input.current?.focus(), AUTOFOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [autoFocus]);

  // A single-line field's hint is drawn by us, not by UIKit (owner, 2026-11-25: "fix the title input"): UIKit placed Inter's
  // placeholder about 5 pt lower than the caret and the typed words, so the cursor sat above the hint. Our own text is centred by
  // the row exactly like the typed words. Only where it is safe: a controlled field with nothing at its end to overlap; multiline
  // fields start at the top and keep the system hint.
  const customHint = !multiline && typeof rest.value === 'string' && !suffix && !trailing && !!placeholder;
  const showHint = customHint && rest.value === '';

  return (
    <View style={[styles.container, style]}>
      {!labelHidden && (
        <ThemedText type="label" themeColor="textSecondary">
          {label}
        </ThemedText>
      )}
      <View
        style={[
          styles.inputRow,
          // A soft neutral fill inside white cards; an outline only with an error (the brief: minimal borders).
          // A thin accent ring while it has the keyboard, so it is clear which field is being typed in (it never shifts the layout).
          { backgroundColor: bare ? 'transparent' : theme.backgroundSelected, borderColor: error ? theme.danger : focused && !bare ? theme.primary : 'transparent' },
          multiline && styles.multilineRow,
          editable === false && styles.disabled,
        ]}>
        <TextInput
          ref={input}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          accessibilityLabel={label}
          placeholderTextColor={theme.textTertiary}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          multiline={multiline}
          placeholder={customHint ? undefined : placeholder}
          editable={editable}
          keyboardType={numeric === 'integer' ? 'number-pad' : numeric === 'decimal' ? 'decimal-pad' : keyboardType}
          inputMode={numeric === 'integer' ? 'numeric' : numeric === 'decimal' ? 'decimal' : undefined}
          onChangeText={numeric && onChangeText ? (text) => onChangeText(sanitizeNumeric(text, numeric)) : onChangeText}
          style={[styles.input, { color: theme.text }, multiline ? styles.multilineInput : styles.singleLineInput]}
          {...rest}
        />
        {showHint && (
          <View pointerEvents="none" style={styles.hintLayer} accessible={false} importantForAccessibility="no-hide-descendants">
            <ThemedText type="body" themeColor="textTertiary" numberOfLines={1}>
              {placeholder}
            </ThemedText>
          </View>
        )}
        {suffix && (
          <ThemedText type="secondary" themeColor="textSecondary">
            {suffix}
          </ThemedText>
        )}
        {trailing}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger">
          {error}
        </ThemedText>
      ) : (
        hint && (
          <ThemedText type="caption" themeColor="textSecondary">
            {hint}
          </ThemedText>
        )
      )}
    </View>
  );
}

/** About how long a sheet takes to settle after it opens. */
const AUTOFOCUS_DELAY_MS = 450;

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one + Spacing.half,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: InputHeight,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.input,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  multilineRow: {
    alignItems: 'flex-start',
    paddingVertical: Spacing.two,
  },
  input: {
    flex: 1,
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
    includeFontPadding: false,
    // No vertical padding or height on single-line inputs: the row's minHeight sets the touch target. Either one makes
    // iOS mis-measure a long placeholder and clip it.
  },
  // The whole row's height, from layout rather than a style height: an input focused while its sheet is still sliding
  // up (autoFocus) was measured short on iOS and drew its placeholder clipped. UIKit centers the text.
  singleLineInput: {
    alignSelf: 'stretch',
  },
  // Over the input, inside the row's padding: the same centring as the typed words, and never in the way of a tap.
  hintLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  disabled: {
    opacity: 0.5,
  },
  multilineInput: {
    paddingVertical: Spacing.two,
    minHeight: 96,
    lineHeight: Typography.body.lineHeight,
    textAlignVertical: 'top',
  },
});
