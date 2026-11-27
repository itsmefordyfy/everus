import { router, usePathname } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple } from '@/features/couple';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { tapFeedback } from '@/lib/haptics';
import { kvGetJson, kvSetJson } from '@/lib/kv';
import { useAppSelector } from '@/store/hooks';
import { selectDemo, selectOnboarded } from '@/store/settings-slice';

import { markRead, readPartnerReactions } from '../api/notes';
import { useNotesInbox } from '../hooks/use-notes';
import { usePartner } from '../hooks/use-partner';
import { pendingArrivals, rememberAnnounced, type Arrival } from '../lib/arrivals';
import { effectFor, reactionEffect } from '../lib/arrival-effects';
import { stageFor } from '../lib/arrival-stage';
import { parseEnvelope } from '../lib/envelope-style';
import { clearSampleArrival, getSamples, isSampleKey, subscribeSamples } from '../lib/sample-arrivals';
import { NOTE_ROUTES } from '../lib/routes';
import { themeOf } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { ArrivalLetter } from './arrival-letter';
import { ArrivalStage, StageText } from './arrival-stage';
import { BeatingHeart } from './heartbeat-effect';
import { LetterEffects } from './letter-effects';
import { LoveLetterEnvelope } from './love-letter-envelope';
import { salutation } from './love-note-card';

export type PartnerArrivalsProps = Record<string, never>;

const ANNOUNCED_KEY = 'notes:arrivals:announced';
const S = NOTES_STRINGS.arrival;

/**
 * Mounted once at the root: when something from the partner lands on this phone (by sync, with or without a push), a
 * card says so. A letter comes as a sealed envelope that opens and slides the letter out before the reader shows it;
 * a pulse or a reaction is a small card. Each arrival is announced once; nothing during onboarding.
 *
 * Several at once (owner, 2026-11-24): they queue oldest first and each one shows in turn, with how many more are waiting. The card
 * never covers a letter being read or written: it waits while a note screen is in front (and briefly while one opens), and the next
 * one appears when the person comes back out.
 */
export function PartnerArrivals(_props: PartnerArrivalsProps) {
  const scheme = useColorScheme();
  const reduceMotion = useReducedMotion();
  // The envelope is big: nearly the width of the screen, up to 340 pt (the stage's frame leaves 32 pt each side).
  const { width: windowWidth } = useWindowDimensions();
  const envelopeWidth = Math.min(windowWidth - Spacing.four * 2, 340);
  const couple = useCouple();
  const onboarded = useAppSelector(selectOnboarded);
  // In demo the sample couple's notes are never announced (nothing syncs there); only Settings → Developer's samples can show.
  const demo = useAppSelector(selectDemo);
  const { inbox, me, now } = useNotesInbox();
  const reactions = useDbQuery([...queryKeys.notes, 'partner-reactions', me], (db) => readPartnerReactions(db, me));
  const partner = usePartner();
  // Handled this session (closed or opened); also remembered on the phone so it never shows again.
  const [handled, setHandled] = useState<readonly string[]>([]);
  // The envelope is opening (the seal or Open was tapped).
  const [opening, setOpening] = useState(false);
  // The letter being read, once its envelope has opened. Pinned because reading it marks it read, which takes it out of the
  // queue: without this the card would swap to the next letter in the middle of reading this one.
  const [reading, setReading] = useState<Arrival | null>(null);

  const linked = couple.status === 'linked';
  const announced = new Set([...kvGetJson<string[]>(ANNOUNCED_KEY, []), ...handled]);
  const real = !demo && linked && onboarded && inbox ? pendingArrivals(inbox, reactions.data ?? [], announced, now.getTime(), new Set(handled)) : [];
  // Settings → Developer can queue sample arrivals (development builds only); they go first and touch no data.
  const samples = useSyncExternalStore(subscribeSamples, getSamples, getSamples);
  const queue = [...samples, ...real];
  // A note screen in front (reading the letter just opened, or writing one) is never interrupted; `opening` covers the moment
  // between tapping Open and that screen being in front.
  const pathname = usePathname();
  const [pushing, setPushing] = useState(false);
  const busyWithNotes = pushing || pathname.startsWith('/notes/');
  const shown = busyWithNotes ? null : (reading ?? queue[0] ?? null);
  // The others still to come. Counted without the one on screen rather than as `length - 1`: opening a real letter marks it read,
  // which takes it out of the queue while it is still being read, and the count came out one short.
  const waiting = shown ? queue.filter((arrival) => arrival.key !== shown.key).length : 0;
  const shownId = shown?.key ?? null;

  useEffect(() => {
    if (shownId) tapFeedback();
  }, [shownId]);

  if (!shown) return null;
  const pulse = shown.kind === 'pulse';
  const done = () => {
    if (isSampleKey(shown.key)) clearSampleArrival(shown.key);
    else {
      kvSetJson(ANNOUNCED_KEY, rememberAnnounced(kvGetJson<string[]>(ANNOUNCED_KEY, []), shown.key));
      setHandled((current) => [...current, shown.key]);
    }
    setOpening(false);
    setReading(null);
  };
  const close = done;
  // The envelope has opened: the letter itself shows in this card (it doesn't take the person to Letters), and counts as read.
  const reveal = () => {
    setReading(shown);
    setOpening(false);
    if (!isSampleKey(shown.key)) void markRead(shown.noteId, me).catch(() => undefined);
  };
  const open = () => {
    // The card goes first, the next one waits until the person is back out of the note.
    setPushing(true);
    setTimeout(() => setPushing(false), 900);
    done();
    // "Thinking of you" opens the heart lamp (owner, 2026-11-25), where it lights only if the partner is touching theirs now. A
    // sample letter has no note to open: it goes to the letters box.
    router.push(pulse ? NOTE_ROUTES.lamp : isSampleKey(shown.key) ? NOTE_ROUTES.inbox : NOTE_ROUTES.note(shown.noteId));
  };

  // Every received card is a full-screen stage, not a box in a dialog (owner, 2026-11-24): frosted glass with no colour (the app
  // blurred lightly behind) with the content floating on it and an effect over the whole screen. A letter is a sealed envelope that
  // opens, then the letter itself, laid flat and straight (a tilted view is re-sampled and goes soft); a pulse is a big beating heart; a reaction pops in.
  const enter = reduceMotion ? undefined : FadeInDown.duration(450);

  if (shown.kind === 'note') {
    const real = inbox?.received.find((note) => note.id === shown.noteId) ?? null;
    const sample = shown.sample ?? null;
    const letter = sample
      ? { id: null, kind: sample.noteKind, body: sample.body, theme: sample.theme, media: null, media_remote_path: null, bg_media: null, bg_media_remote_path: null, envelope: sample.envelope ?? null }
      : real
        ? { id: real.id, kind: real.kind, body: real.body, theme: real.theme, media: real.media, media_remote_path: real.media_remote_path, bg_media: real.bg_media, bg_media_remote_path: real.bg_media_remote_path, envelope: real.envelope }
        : null;
    const showingLetter = letter !== null && reading?.key === shown.key;
    const sealed = !showingLetter && !isSampleKey(shown.key);
    return (
      <ArrivalStage
        look={stageFor({ scheme })}
        // An unopened envelope cannot be closed (owner, 2026-11-25): no X, and the back gesture does nothing. It goes away only by
        // opening it (the seal). Once the letter is out, or for a developer sample, it closes as before.
        onCancel={sealed ? () => undefined : close}
        // Only a developer sample (nothing behind it) keeps its round X while sealed.
        onDismiss={isSampleKey(shown.key) && !showingLetter && !opening ? close : undefined}
        dismissLabel={S.later}
        overlay={showingLetter && letter ? <LetterEffects effect={effectFor({ kind: letter.kind, theme: letter.theme })} count={FULL_SCREEN_COUNT} /> : undefined}>
        {showingLetter && letter ? (
          <Animated.View key={`${shown.key}:letter`} entering={reduceMotion ? undefined : FadeIn.duration(260)} style={styles.stack}>
            <ArrivalLetter note={letter} fromName={partner.name} toName={partner.myName} />
            {waiting > 0 && (
              <StageText type="caption" muted style={styles.center} accessibilityLiveRegion="polite">
                {S.waiting(waiting)}
              </StageText>
            )}
            <View style={styles.actions}>
              {/* With more letters waiting this button moves on to the next one; on the last it just closes. */}
              <Button title={waiting > 0 ? S.next : S.close} icon={waiting > 0 ? 'arrow-right' : undefined} onPress={close} />
              {!isSampleKey(shown.key) && <Button title={S.seeInLetters} variant="secondary" icon="mail-open" onPress={open} />}
            </View>
          </Animated.View>
        ) : (
          <Animated.View key={`${shown.key}:envelope`} entering={enter} style={styles.stack}>
            <LoveLetterEnvelope
              fromName={partner.name}
              salutation={salutation((letter?.kind ?? 'note') as Parameters<typeof salutation>[0], partner.myName)}
              theme={themeOf(letter?.theme)}
              // The sender's seal and paper (Pro for them; everyone sees it). A letter without one draws the default envelope.
              envelope={parseEnvelope(letter?.envelope)}
              opening={opening}
              onPressSeal={() => setOpening(true)}
              onOpened={letter ? reveal : open}
              width={envelopeWidth}
            />
            <View style={styles.words}>
              <StageText type="title" style={styles.center} accessibilityRole="header">
                {S.letterTitle(partner.name)}
              </StageText>
              <StageText type="body" muted style={styles.center}>
                {S.letterBody}
              </StageText>
              {waiting > 0 && (
                <StageText type="caption" muted style={styles.center} accessibilityLiveRegion="polite">
                  {S.waiting(waiting)}
                </StageText>
              )}
            </View>
          </Animated.View>
        )}
      </ArrivalStage>
    );
  }

  const reaction = shown.kind === 'reaction';
  return (
    <ArrivalStage
      look={stageFor({ scheme })}
      onCancel={close}
      // A pulse is one big heart that beats (nothing else moves); a reaction lets its emoji fall over the screen.
      overlay={reaction ? <LetterEffects effect={reactionEffect(shown.emoji)} count={FULL_SCREEN_COUNT} /> : undefined}>
      <Animated.View key={shown.key} entering={enter} style={styles.stack}>
        {reaction ? (
          <Animated.Text entering={reduceMotion ? undefined : ZoomIn.springify().damping(9)} allowFontScaling={false} accessibilityElementsHidden importantForAccessibility="no" style={styles.emoji}>
            {shown.emoji}
          </Animated.Text>
        ) : (
          <BeatingHeart />
        )}
        <View style={styles.words}>
          <StageText type="title" style={styles.center} accessibilityRole="header" accessibilityLabel={reaction ? S.reactionLabel(partner.name, shown.emoji) : undefined}>
            {reaction ? S.reactionTitle(partner.name) : S.pulseTitle(partner.name)}
          </StageText>
          <StageText type="body" muted style={styles.center}>
            {reaction ? S.reactionBody : S.pulseBody}
          </StageText>
        </View>
        <View style={styles.actions}>
          <Button title={reaction ? S.seeNote : S.openPulse} icon={pulse ? 'heart' : 'mail'} onPress={open} />
          <Button title={S.later} variant="secondary" onPress={close} />
        </View>
      </Animated.View>
    </ArrivalStage>
  );
}

/** How many glyphs cross the screen (the whole screen is the stage). */
const FULL_SCREEN_COUNT = 24;

const styles = StyleSheet.create({
  stack: { alignSelf: 'stretch', alignItems: 'center', gap: Spacing.four },
  words: { gap: Spacing.two, alignItems: 'center' },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: Spacing.two },
  emoji: { fontSize: 120, lineHeight: 140 },
});
