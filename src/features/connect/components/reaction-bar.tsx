import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ripple, showsPressed } from '@/components/ui/press';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { toggleReaction } from '../api/connect-api';
import { useReactions } from '../hooks/use-connect';
import { CONNECT_STRINGS } from '../strings';

export type ReactionBarProps = {
  gate: string;
  me: string;
  partnerName: string;
  partnerTitle: string;
};

/** A small set of reactions to a revealed answer: mine to choose, the partner's shown beside it. */
export function ReactionBar({ gate, me, partnerName, partnerTitle }: ReactionBarProps) {
  const theme = useTheme();
  const reactions = useReactions(gate);
  const mine = reactions.data?.find((row) => row.member_id === me)?.emoji ?? null;
  const theirs = reactions.data?.find((row) => row.member_id !== me)?.emoji ?? null;
  const strings = CONNECT_STRINGS.question;

  const react = (emoji: string) => {
    tapFeedback();
    void toggleReaction(gate, emoji).catch(() => reactions.refetch());
  };

  return (
    <View style={styles.container}>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={strings.reactTo(partnerName)}>
        {CONNECT_STRINGS.reactions.map((emoji) => {
          const selected = mine === emoji;
          return (
            <Pressable
              key={emoji}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={CONNECT_STRINGS.reactionLabels[emoji] ?? emoji}
              onPress={() => react(emoji)}
              android_ripple={ripple(theme.ripple, true)}
              style={({ pressed }) => [styles.reaction, { backgroundColor: selected ? theme.primarySoft : theme.backgroundSelected, borderColor: selected ? theme.primary : 'transparent' }, showsPressed(pressed) && styles.pressed]}>
              <ThemedText type="section" style={styles.emoji}>
                {emoji}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {theirs && (
        <ThemedText type="secondary" themeColor="textSecondary">
          {strings.reactedWith(partnerTitle, theirs)}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  reaction: {
    width: MinTouchSize + Spacing.one,
    height: MinTouchSize + Spacing.one,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    textAlign: 'center',
  },
  pressed: {
    transform: [{ scale: 0.94 }],
  },
});
