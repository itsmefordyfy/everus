import { Box, Column, Image, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll, padding } from '@expo/ui/jetpack-compose/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { EverUsWidgetProps } from '../lib/widget-data';

/**
 * The layout of EverUs' nine Android widgets (expo-widgets 58 draws them with Glance from Expo UI's Jetpack
 * Compose views): Days together, Next anniversary, Couple photo, Today's question, Heart lamp, Next plan, Love notes,
 * Quick actions and Next visit (Long distance, EverUs Pro), the same content as on iPhone (the actions are only listed here: Android's widget runtime has no
 * tap-to-open link in this version). Android's widget runtime supports only a few views (Box, Column, Row, Text, Image, Spacer, …) and
 * modifiers (background, cornerRadius, fill*, padding*, size*), gives the layout only the color scheme (no
 * size, no Lock Screen), and has no tap-to-open link in this version, so these widgets show and don't open the
 * app (see the feature's notes).
 *
 * The same `'widget'` rules as iPhone: only props and Expo UI's views and modifiers by their own names, helpers
 * inside the function, no destructuring or spread.
 */
export const EverUsWidgetLayout = (props: EverUsWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  // A widget added before the app ever sent anything has no props at all.
  const data: EverUsWidgetProps = props ?? {};
  const scheme = environment.colorScheme === 'dark' ? 'dark' : 'light';
  const fallback =
    scheme === 'dark'
      ? { background: '#19171C', surface: '#25212A', text: '#F6EFF1', textSecondary: '#B9AEBB', primary: '#D69AA9', primarySoft: '#3A2B33', onPrimary: '#19171C' }
      : { background: '#FAF7F2', surface: '#FFFFFF', text: '#343039', textSecondary: '#6E6878', primary: '#713B4C', primarySoft: '#F7E9EE', onPrimary: '#FFFFFF' };
  const colors = data.palettes ? data.palettes[scheme] : fallback;
  const ink = data.ink ?? { text: '#FFFFFF', muted: 'rgba(255, 255, 255, 0.8)', scrim: ['rgba(25, 23, 28, 0)', 'rgba(25, 23, 28, 0.2)', 'rgba(25, 23, 28, 0.7)'] };
  const text = data.text ?? {
    brand: 'EverUs',
    countLabel: 'days together',
    anniversaryLabel: 'Next anniversary',
    questionLabel: 'Today’s question',
    questionEmpty: 'Open EverUs for today’s question.',
    emptyTitle: 'Your story starts here',
    emptyHint: 'Open EverUs and add the day it all began.',
    photoHint: 'Add a cover photo in EverUs.',
    sampleNames: 'You & Me',
    lockedTitle: 'EverUs Plus',
    lockedHint: 'This widget comes with EverUs Plus.',
    lampLabel: 'Heart lamp',
    planLabel: 'Next plan',
    planEmpty: 'Nothing planned yet. Open EverUs to plan a date.',
    notesLabel: 'Love notes',
    actionHeart: 'Send a heart',
    actionNote: 'Write a note',
    actionQuestion: 'Answer today’s question',
    actionMemory: 'Add a memory',
    visitLabel: 'Next visit',
    visitEmpty: 'No visit planned yet. Open EverUs to plan one.',
  };
  const view = data.view ?? 'days';
  const sample = data.palettes === undefined;
  const ready = sample || data.ready === true;
  const names = data.names ?? text.sampleNames;
  const count = data.count ?? (sample ? '1,000' : '');
  const countLabel = data.countLabel ?? text.countLabel;

  const card = (fill: string) => [fillMaxSize(), cornerRadius(22), background(fill), paddingAll(14)];
  const line = (value: string, size: number, color: string, weight: '400' | '600' | '800', lines: number, slanted?: boolean) => (
    <Text color={color} maxLines={lines} style={{ fontSize: size, fontWeight: weight, fontStyle: slanted ? 'italic' : 'normal' }}>
      {value}
    </Text>
  );

  if (data.locked && data.locked.indexOf(view) !== -1) {
    return (
      <Column modifiers={card(colors.background)}>
        {line(text.lockedTitle, 16, colors.primary, '600', 1)}
        <Spacer modifiers={[height(6)]} />
        {line(text.lockedHint, 12, colors.textSecondary, '400', 3)}
      </Column>
    );
  }

  if (view === 'photo') {
    if (!data.photo) {
      return (
        <Column modifiers={card(colors.primarySoft)}>
          {line(names, 18, colors.text, '600', 2)}
          <Spacer modifiers={[height(6)]} />
          {line(text.photoHint, 12, colors.textSecondary, '400', 2)}
        </Column>
      );
    }
    return (
      <Box contentAlignment="bottomStart" modifiers={[fillMaxSize(), cornerRadius(22), background(colors.background)]}>
        <Image source={{ uri: data.photo }} contentScale="crop" contentDescription={names} modifiers={[fillMaxSize()]} />
        <Column modifiers={[fillMaxWidth(), background(ink.scrim[ink.scrim.length - 1]), padding(14, 10, 14, 12)]}>
          {line(names, 17, ink.text, '600', 1)}
          {ready && count ? line(`${count} ${countLabel}`, 12, ink.muted, '400', 1) : null}
        </Column>
      </Box>
    );
  }

  if (view === 'question') {
    const question = data.question ?? (sample ? 'What is a small thing I do that makes your day?' : text.questionEmpty);
    return (
      <Column modifiers={card(colors.background)}>
        {line(text.questionLabel.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(6)]} />
        {line(question, 16, colors.text, '600', 5)}
      </Column>
    );
  }

  if (view === 'lamp') {
    const waiting = data.lampWaiting === true;
    return (
      <Column modifiers={card(waiting ? colors.primarySoft : colors.background)}>
        {line(text.lampLabel.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(8)]} />
        {line('♥', 44, waiting ? '#E0203F' : colors.primary, '800', 1)}
        {line(data.lampTitle ?? (sample ? 'Alex sent you a heart' : text.lampLabel), 14, colors.text, '600', 2)}
        {line(data.lampHint ?? '', 12, colors.textSecondary, '400', 2)}
      </Column>
    );
  }

  if (view === 'plan') {
    const planTitle = data.planTitle ?? (sample ? 'Dinner at Lila’s' : '');
    return (
      <Column modifiers={card(colors.background)}>
        {line(text.planLabel.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(6)]} />
        {planTitle ? line(data.planCount ?? (sample ? '3' : ''), 40, colors.text, '800', 1) : null}
        {planTitle ? line(data.planUnit ?? (sample ? 'days to go' : ''), 12, colors.textSecondary, '400', 1) : null}
        {planTitle ? line(planTitle, 14, colors.text, '600', 2, true) : line(data.planEmpty ?? text.planEmpty, 14, colors.text, '600', 4)}
        {planTitle && data.planDate ? line(data.planDate, 11, colors.textSecondary, '400', 1) : null}
      </Column>
    );
  }

  if (view === 'notes') {
    return (
      <Column modifiers={card(colors.background)}>
        {line(text.notesLabel.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(6)]} />
        {line(data.notesCount ?? (sample ? '2' : '0'), 40, colors.text, '800', 1)}
        {line(data.notesTitle ?? (sample ? '2 unread love notes' : ''), 13, colors.text, '400', 2)}
        {line(data.notesHint ?? '', 11, colors.textSecondary, '400', 1)}
      </Column>
    );
  }

  if (view === 'visit') {
    const visitCount = data.visitCount ?? (sample ? '12' : '');
    return (
      <Column modifiers={card(colors.primarySoft)}>
        {line(text.visitLabel.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(6)]} />
        {visitCount ? line(visitCount, data.visitToday === true ? 30 : 40, colors.text, '800', 1) : null}
        {visitCount ? line(data.visitUnit ?? (sample ? 'days to go' : ''), 12, colors.textSecondary, '400', 1) : line(data.visitEmpty ?? text.visitEmpty, 14, colors.text, '600', 4)}
        {visitCount ? line(data.visitTitle ?? (sample ? 'Manila to Naga' : (data.visitDate ?? '')), 13, colors.text, '400', 1, true) : null}
      </Column>
    );
  }

  if (view === 'actions') {
    return (
      <Column modifiers={card(colors.background)}>
        {line(names, 14, colors.primary, '600', 1)}
        {ready && count ? line(`${count} ${countLabel}`, 12, colors.textSecondary, '400', 1) : null}
        <Spacer modifiers={[height(8)]} />
        {line(`♥ ${text.actionHeart}   ✎ ${text.actionNote}`, 12, colors.text, '600', 1)}
        {line(`? ${text.actionQuestion}   ▣ ${text.actionMemory}`, 12, colors.text, '600', 1)}
      </Column>
    );
  }

  if (!ready) {
    return (
      <Column modifiers={card(colors.background)}>
        {line(text.brand.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(8)]} />
        {line(text.emptyTitle, 16, colors.text, '600', 2)}
        {line(text.emptyHint, 12, colors.textSecondary, '400', 3)}
      </Column>
    );
  }

  if (view === 'anniversary') {
    return (
      <Column modifiers={card(colors.background)}>
        {line(text.anniversaryLabel.toUpperCase(), 11, colors.primary, '600', 1)}
        <Spacer modifiers={[height(6)]} />
        {line(data.annivCount ?? (sample ? '42' : ''), 40, colors.text, '800', 1)}
        {line(data.annivUnit ?? 'days to go', 12, colors.textSecondary, '400', 1)}
        {line(data.annivTitle ?? 'Your 3rd anniversary', 13, colors.text, '400', 1, true)}
      </Column>
    );
  }

  return (
    <Column modifiers={card(colors.background)}>
      {line(names, 14, colors.primary, '600', 1)}
      <Spacer modifiers={[height(6)]} />
      {line(count, 40, colors.text, '800', 1)}
      {line(countLabel, 14, colors.textSecondary, '400', 1, true)}
      {data.since ? line(data.since, 11, colors.textSecondary, '400', 1) : null}
    </Column>
  );
};
