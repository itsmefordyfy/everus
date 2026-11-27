import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { openPaywall, shareWithPartner } from '@/features/subscription';
import { tapFeedback } from '@/lib/haptics';

import { askEvy } from '../api/companion-client';
import { useCompanionAccess } from '../hooks/use-companion';
import { accessFromError } from '../lib/access';
import { buildDraftBrief, cleanDrafts, type DraftFraming } from '../lib/draft-brief';
import { DRAFT_TONES, type DraftTone } from '../lib/protocol';
import { companionStrings } from '../strings';
import { CompanionUnavailable } from './companion-unavailable';

const H = companionStrings.helper;

export type EvyDraftHelperProps = {
  /** What is being written, as a phrase: "a short caption for a photo memory". */
  what: string;
  /** What the person has already filled in on that screen, one line (a title, a day, a place). */
  facts?: string;
  framing?: DraftFraming;
  partnerName: string | null;
  /** The field's words as they are now, and a way to change them: "Use this one" writes into it. */
  body: string;
  onChangeBody: (text: string) => void;
  /** This screen's own words for the card. */
  copy?: Partial<Pick<typeof H, 'title' | 'subtitle' | 'hintLabel' | 'hintPlaceholder'>>;
};

type Problem = { access: ReturnType<typeof accessFromError> } | { message: string } | null;

/**
 * "Let Evy write it" beside a text field: a few words from the writer (or none) and a tone, and Evy drafts up to three
 * versions through her `draft` mode; the first goes into the field at once, still theirs to edit, the others can be swapped
 * in with one tap, and "Put my words back" undoes it.
 * Collapsed until asked. Where Evy can't be used (no server, not connected, no Pro) it shows her calm state with the step that
 * changes it. Nothing is saved by this: the screen's own Save does that.
 */
export function EvyDraftHelper({ what, facts, framing = 'text', partnerName, body, onChangeBody, copy }: EvyDraftHelperProps) {
  const router = useRouter();
  const { access, pro } = useCompanionAccess('draft');
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState('');
  const [tone, setTone] = useState<DraftTone>('gentle');
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [problem, setProblem] = useState<Problem>(null);
  // What the field said before a version was put in, and the version itself (undo only while it is still what's there).
  const [before, setBefore] = useState<{ words: string; used: string } | null>(null);
  const words = { ...H, ...copy };

  const write = async () => {
    if (loading) return;
    tapFeedback();
    setLoading(true);
    setProblem(null);
    try {
      const outcome = await askEvy<'draft'>(buildDraftBrief({ what, hint, tone, partnerName, facts, framing }));
      if (!outcome.ok) {
        const gate = accessFromError(outcome.error);
        if (gate === 'no_plan') {
          // The server doesn't know this couple's plan. Without Pro on this phone that is a paywall; with it, the plan
          // hasn't reached the server yet (owner, 2026-11-24: never tell a paying person this part is Pro): send it again.
          if (pro) {
            void shareWithPartner({ force: true });
            setProblem({ message: H.planSync });
          } else openPaywall(router, 'ai');
          return;
        }
        setProblem(gate ? { access: gate } : { message: H.failed });
        return;
      }
      const list = cleanDrafts(outcome.result.drafts, partnerName);
      if (list.length === 0) setProblem({ message: H.empty });
      setDrafts(list);
      // Evy's first version goes straight into the field (owner, 2026-11-24); the others stay below to swap in, and
      // "Put my words back" returns what was there. Asking again keeps the very first words, not the last draft.
      if (list.length > 0) put(list[0]);
    } finally {
      setLoading(false);
    }
  };

  const put = (text: string) => {
    setBefore({ words: before && body === before.used ? before.words : body, used: text });
    onChangeBody(text);
  };

  const use = (text: string) => {
    tapFeedback();
    put(text);
  };

  if (!open) {
    return (
      <Card
        tone="primarySoft"
        style={styles.card}
        // Without Pro there is nothing to open: the paywall comes straight up instead of a card that says so.
        onPress={() => {
          if (access === 'no_plan') {
            tapFeedback();
            openPaywall(router, 'ai');
          } else setOpen(true);
        }}
        accessibilityLabel={`${words.title}. ${words.subtitle}`}>
        <View style={styles.head}>
          <Evy pose="love-notes" size={56} />
          <View style={styles.headText}>
            <ThemedText type="cardTitle">{words.title}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {words.subtitle}
            </ThemedText>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card tone="primarySoft" style={styles.card}>
      <View style={styles.head}>
        <Evy pose="love-notes" size={56} />
        <View style={styles.headText}>
          <ThemedText type="cardTitle">{words.title}</ThemedText>
        </View>
        <IconButton icon="x" accessibilityLabel={H.close} onPress={() => setOpen(false)} />
      </View>

      {access !== 'ready' ? (
        <CompanionUnavailable reason={access} compact />
      ) : (
        <>
          <TextField label={words.hintLabel} placeholder={words.hintPlaceholder} value={hint} onChangeText={setHint} multiline maxLength={300} />
          <ChipSelect<DraftTone> label={H.toneLabel} wrap value={tone} onChange={setTone} options={DRAFT_TONES.map((value) => ({ value, label: H.tones[value] }))} />
          <Button title={drafts.length > 0 ? H.another : H.write} icon="sparkles" loading={loading} onPress={() => void write()} />
          <ThemedText type="caption" themeColor="textSecondary">
            {H.note}
          </ThemedText>

          {problem && 'access' in problem && problem.access ? <CompanionUnavailable reason={problem.access} compact /> : null}
          {problem && 'message' in problem ? (
            // A way forward, not a dead end: the same Write it again (a plan that hadn't reached the server yet is sent first).
            <Notice tone="warning">
              <ThemedText type="secondary">{problem.message}</ThemedText>
              <Button title={H.retry} icon="rotate-ccw" variant="ghost" size="small" loading={loading} onPress={() => void write()} />
            </Notice>
          ) : null}

          {drafts.length > 0 && (
            <View style={styles.drafts}>
              <ThemedText type="overline" themeColor="textSecondary">
                {H.pick.toUpperCase()}
              </ThemedText>
              {drafts.map((text) => (
                <Card key={text} style={styles.draft}>
                  <ThemedText type="body" selectable>
                    {text}
                  </ThemedText>
                  {text === body ? (
                    <ThemedText type="label" themeColor="textSecondary">
                      {H.inNote}
                    </ThemedText>
                  ) : (
                    <Button title={H.use} variant="secondary" onPress={() => use(text)} />
                  )}
                </Card>
              ))}
              {before && body === before.used && <Button title={H.undo} variant="ghost" icon="rotate-ccw" onPress={() => onChangeBody(before.words)} />}
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  headText: {
    flex: 1,
    gap: Spacing.half,
  },
  drafts: {
    gap: Spacing.two,
  },
  draft: {
    gap: Spacing.three,
  },
});
