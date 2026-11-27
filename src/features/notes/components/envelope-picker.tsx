import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { FormSection } from '@/components/ui/form-section';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { PlusLock, ProNote, useRequirePlus } from '@/features/subscription';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import {
  DEFAULT_PAPER,
  DEFAULT_PAPER_NAME,
  DEFAULT_SEAL,
  DEFAULT_SEAL_NAME,
  PAPERS,
  PAPER_IDS,
  SEALS,
  SEAL_IDS,
  suggestMonograms,
  typedMonogram,
  validMonogram,
  type EnvelopeStyle,
  type PaperId,
  type SealId,
} from '../lib/envelope-style';
import type { LetterThemeId } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { LoveLetterEnvelope } from './love-letter-envelope';

export type EnvelopePickerProps = {
  value: EnvelopeStyle;
  onChange: (next: EnvelopeStyle) => void;
  /** The sender's name ("From …" on the envelope) and the partner's. */
  myName: string;
  partnerName: string;
  /** The letter's stationery, so the preview's letter matches (it isn't seen until the envelope opens). */
  letterTheme: LetterThemeId;
  salutation: string;
};

const S = NOTES_STRINGS.envelope;
const SWATCH = 32;
const PREVIEW_WIDTH = 220;

/**
 * The composer's Envelope section (EverUs Pro `seal_styles`, owner's list 2026-11-25): a live preview of the sealed envelope the
 * partner will open, then the seal colour, a monogram and the paper. Free sees all of it with the default chosen and a lock on
 * every other option; a tap opens the paywall. Choosing is the sender's; the partner always sees what was chosen.
 */
export function EnvelopePicker({ value, onChange, myName, partnerName, letterTheme, salutation }: EnvelopePickerProps) {
  const theme = useTheme();
  const gate = useRequirePlus();
  const locked = gate.locked('seal_styles');
  const letters = validMonogram(value.monogram);
  const suggestions = suggestMonograms(myName, partnerName);

  // Picking the default is always free (it is taking a style back); anything else needs Pro.
  const choose = (patch: Partial<EnvelopeStyle>, isDefault: boolean) => {
    tapFeedback();
    if (isDefault) onChange({ ...value, ...patch });
    else gate.requirePlus('seal_styles', () => onChange({ ...value, ...patch }));
  };

  const sealFill = (id: SealId) => SEALS[id]?.fill ?? theme.primary;

  return (
    <FormSection title={S.title} footer={S.hint(partnerName)}>
      <View style={styles.preview} accessible accessibilityLabel={S.previewLabel(myName)}>
        <LoveLetterEnvelope preview fromName={myName} salutation={salutation} theme={letterTheme} opening={false} onPressSeal={noop} onOpened={noop} width={PREVIEW_WIDTH} envelope={value} />
      </View>

      <View style={styles.group}>
        <ThemedText type="label" themeColor="textSecondary" accessibilityRole="header">
          {S.seal}
        </ThemedText>
        <View style={styles.row}>
          {SEAL_IDS.map((id) => {
            const chosen = value.seal === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={S.sealLabel(SEALS[id]?.name ?? DEFAULT_SEAL_NAME, chosen)}
                accessibilityState={{ selected: chosen }}
                onPress={() => choose({ seal: id }, id === DEFAULT_SEAL)}
                hitSlop={Spacing.one}
                style={styles.hit}>
                <PlusLock locked={locked && id !== DEFAULT_SEAL}>
                  <View style={[styles.ring, chosen && { borderColor: theme.primary }]}>
                    <View style={[styles.swatch, { backgroundColor: sealFill(id), borderColor: theme.border }]} />
                  </View>
                </PlusLock>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <ThemedText type="label" themeColor="textSecondary" accessibilityRole="header">
          {S.monogram}
        </ThemedText>
        <View style={styles.row}>
          <MonogramChip label={S.monogramHeart} a11y={S.monogramHeartLabel(!letters)} chosen={!letters} locked={false} onPress={() => choose({ monogram: null }, true)} />
          {suggestions.map((text) => (
            <MonogramChip key={text} label={text} a11y={S.monogramLabel(text, letters === text)} chosen={letters === text} locked={locked} onPress={() => choose({ monogram: text }, false)} />
          ))}
        </View>
        {locked ? (
          <Button title={S.monogramField} icon="pencil" variant="secondary" size="small" locked onPress={() => gate.requirePlus('seal_styles')} />
        ) : (
          <TextField
            label={S.monogramField}
            hint={S.monogramHint}
            value={value.monogram ?? ''}
            onChangeText={(text) => onChange({ ...value, monogram: typedMonogram(text) || null })}
            placeholder={S.monogramPlaceholder}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={4}
          />
        )}
      </View>

      <View style={styles.group}>
        <ThemedText type="label" themeColor="textSecondary" accessibilityRole="header">
          {S.paper}
        </ThemedText>
        <View style={styles.row}>
          {PAPER_IDS.map((id) => (
            <PaperTile key={id} id={id} chosen={value.paper === id} locked={locked && id !== DEFAULT_PAPER} onPress={() => choose({ paper: id }, id === DEFAULT_PAPER)} />
          ))}
        </View>
      </View>

      {locked && <ProNote text={S.locked} />}
    </FormSection>
  );
}

function noop() {}

function MonogramChip({ label, a11y, chosen, locked, onPress }: { label: string; a11y: string; chosen: boolean; locked: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: chosen }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: chosen ? theme.primarySoft : theme.backgroundSelected, borderColor: chosen ? theme.primary : 'transparent' }]}>
      <ThemedText type="secondarySemiBold" themeColor={chosen ? 'primary' : 'text'}>
        {label}
      </ThemedText>
      {locked && <Icon name="lock" size={12} color="textSecondary" strokeWidth={2.25} />}
    </Pressable>
  );
}

function PaperTile({ id, chosen, locked, onPress }: { id: PaperId; chosen: boolean; locked: boolean; onPress: () => void }) {
  const theme = useTheme();
  const colours = PAPERS[id];
  const name = colours?.name ?? DEFAULT_PAPER_NAME;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={S.paperLabel(name, chosen)} accessibilityState={{ selected: chosen }} onPress={onPress} style={styles.paperHit}>
      <PlusLock locked={locked}>
        <View style={[styles.paper, { backgroundColor: colours?.pocket ?? theme.backgroundElement, borderColor: chosen ? theme.primary : colours?.edge ?? theme.border, borderWidth: chosen ? 2 : 1 }]}>
          {chosen && <Icon name="check" size={14} tint={colours?.ink ?? theme.primaryText} strokeWidth={3} />}
        </View>
      </PlusLock>
      <ThemedText type="caption" themeColor={chosen ? 'primary' : 'textSecondary'} numberOfLines={1}>
        {name}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  group: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  hit: {
    minWidth: MinTouchSize,
    minHeight: MinTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: SWATCH + 8,
    height: SWATCH + 8,
    borderRadius: Radius.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chip: {
    minHeight: MinTouchSize,
    minWidth: MinTouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  paperHit: {
    minWidth: MinTouchSize + Spacing.two,
    minHeight: MinTouchSize,
    alignItems: 'center',
    gap: Spacing.one,
  },
  paper: {
    width: 52,
    height: 36,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
