import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { PlusLock } from '@/features/subscription';
import { StageText } from '@/features/notes';
import { tapFeedback } from '@/lib/haptics';

import { useHeartsByMonth } from '../hooks/use-hearts-month';
import { useLampStyleControls } from '../hooks/use-lamp-style';
import { hasHearts, type HeartCount } from '../lib/hearts-month';
import { LAMP_COLOUR_IDS, LAMP_COLOURS } from '../lib/lamp-colours';
import { previewRhythm } from '../lib/lamp-haptics';
import { LAMP_RHYTHM_IDS, LAMP_RHYTHMS } from '../lib/lamp-rhythm';
import { LAMP_STRINGS as S } from '../strings';

/** The stage is always dark glass (`stageFor`), so its controls are light-on-dark tones in both modes, like the stage's own white ink. */
const STAGE_FILL = 'rgba(255, 255, 255, 0.12)';
const STAGE_FILL_CHOSEN = 'rgba(255, 255, 255, 0.24)';
const STAGE_LINE = 'rgba(255, 255, 255, 0.85)';
const SWATCH = 32;

export type LampStylePanelProps = {
  partnerName: string;
};

/**
 * The lamp's Style panel (EverUs Pro `lamp_styles`, owner's list 2026-11-25): a row of bulb colours, the heartbeat rhythms
 * (picking one lets the phone play it once), and the hearts sent and received this month and last. Free sees everything laid
 * out, with a lock; a tap on a control opens the paywall and the basic lamp is untouched. The look is the couple's: either partner's choice shows on both phones.
 */
export function LampStylePanel({ partnerName }: LampStylePanelProps) {
  const controls = useLampStyleControls();
  const { chosen, locked } = controls;
  const hearts = useHeartsByMonth(!locked);

  const pickRhythm = (id: (typeof LAMP_RHYTHM_IDS)[number]) => {
    tapFeedback();
    if (controls.setRhythm(id)) previewRhythm(id);
  };

  return (
    <View style={styles.panel}>
      {locked && (
        <Pressable accessibilityRole="button" accessibilityLabel={S.style.locked} onPress={() => controls.setColour(chosen.colour)} style={styles.lockedNote}>
          <Icon name="lock" size={14} tint={STAGE_LINE} strokeWidth={2.25} />
          <StageText type="caption" muted style={styles.lockedText}>
            {S.style.locked}
          </StageText>
        </Pressable>
      )}

      <View style={styles.section}>
        <StageText type="secondarySemiBold" accessibilityRole="header">
          {S.style.colour}
        </StageText>
        <StageText type="caption" muted>
          {S.style.shared}
        </StageText>
        <View style={styles.swatches}>
          {LAMP_COLOUR_IDS.map((id) => {
            const colour = LAMP_COLOURS[id];
            const isChosen = chosen.colour === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={S.style.colourLabel(colour.name, isChosen)}
                accessibilityState={{ selected: isChosen }}
                onPress={() => {
                  tapFeedback();
                  controls.setColour(id);
                }}
                hitSlop={Spacing.one}
                style={styles.swatchHit}>
                <PlusLock locked={locked && id !== 'rose'}>
                  <View style={[styles.swatchRing, isChosen && { borderColor: STAGE_LINE }]}>
                    <View style={[styles.swatch, { backgroundColor: colour.swatch }]} />
                  </View>
                </PlusLock>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <StageText type="secondarySemiBold" accessibilityRole="header">
          {S.style.rhythm}
        </StageText>
        <StageText type="caption" muted>
          {S.style.rhythmHint}
        </StageText>
        <View style={styles.rhythms}>
          {LAMP_RHYTHM_IDS.map((id) => {
            const rhythm = LAMP_RHYTHMS[id];
            const isChosen = chosen.rhythm === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={S.style.rhythmLabel(rhythm.name, rhythm.blurb, isChosen)}
                accessibilityState={{ selected: isChosen }}
                onPress={() => pickRhythm(id)}
                style={[styles.rhythm, { backgroundColor: isChosen ? STAGE_FILL_CHOSEN : STAGE_FILL, borderColor: isChosen ? STAGE_LINE : 'transparent' }]}>
                <View style={styles.rhythmText}>
                  <StageText type="secondarySemiBold">{rhythm.name}</StageText>
                  <StageText type="caption" muted>
                    {rhythm.blurb}
                  </StageText>
                </View>
                {locked && id !== 'steady' ? <Icon name="lock" size={14} tint={STAGE_LINE} strokeWidth={2.25} /> : isChosen ? <Icon name="check" size={16} tint={STAGE_LINE} strokeWidth={2.5} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {!locked && (
        <View style={styles.section}>
          <StageText type="secondarySemiBold" accessibilityRole="header">
            {S.style.hearts}
          </StageText>
          {hearts && hasHearts(hearts) ? (
            <View style={styles.counts}>
              <CountTile period={S.style.thisMonth} counts={hearts.thisMonth} />
              <CountTile period={S.style.lastMonth} counts={hearts.lastMonth} />
            </View>
          ) : (
            hearts && (
              <StageText type="caption" muted>
                {S.style.heartsEmpty(partnerName)}
              </StageText>
            )
          )}
          <StageText type="caption" muted>
            {S.style.heartsNote}
          </StageText>
        </View>
      )}
    </View>
  );
}

function CountTile({ period, counts }: { period: string; counts: HeartCount }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={S.style.countLabel(period, counts.sent, counts.received)}>
      <StageText type="caption" muted>
        {period}
      </StageText>
      <View style={styles.pair}>
        <View style={styles.figure}>
          <StageText type="figureSmall">{counts.sent}</StageText>
          <StageText type="caption" muted>
            {S.style.sent}
          </StageText>
        </View>
        <View style={styles.figure}>
          <StageText type="figureSmall">{counts.received}</StageText>
          <StageText type="caption" muted>
            {S.style.received}
          </StageText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { width: '100%', gap: Spacing.four },
  lockedNote: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: MinTouchSize },
  lockedText: { flex: 1 },
  section: { gap: Spacing.two },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, justifyContent: 'flex-start' },
  swatchHit: { minWidth: MinTouchSize, minHeight: MinTouchSize, alignItems: 'center', justifyContent: 'center' },
  swatchRing: { width: SWATCH + 8, height: SWATCH + 8, borderRadius: Radius.pill, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: Radius.pill },
  rhythms: { gap: Spacing.two },
  rhythm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  rhythmText: { flex: 1, gap: Spacing.half },
  counts: { flexDirection: 'row', gap: Spacing.two },
  tile: { flex: 1, gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.card, borderCurve: 'continuous', backgroundColor: STAGE_FILL },
  pair: { flexDirection: 'row', gap: Spacing.four },
  figure: { gap: 0 },
});
