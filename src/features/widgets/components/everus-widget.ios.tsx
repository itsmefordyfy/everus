import { AccessoryWidgetBackground, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  clipped,
  containerBackground,
  cornerRadius,
  font,
  foregroundStyle,
  frame,
  italic,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  resizable,
  shadow,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { EverUsWidgetProps } from '../lib/widget-data';

/**
 * The layout of EverUs' nine iPhone widgets: Days together (Home Screen small and medium, and the Lock Screen),
 * Next anniversary (the same sizes), Couple photo (small, medium, large: the cover photo, full bleed), Today's
 * question (small and medium: the question only, never an answer), Heart lamp (small and Lock Screen: glows red while a
 * heart from the partner is waiting, a tap opens the lamp), Next plan, Love notes (how many are unread) and Quick actions
 * (medium: the days together and four tiles that open the lamp, a new note, today's question and a new memory) and Next visit
 * (Long distance, EverUs Pro: the days to the next visit, small and on the Lock Screen; 'Today!' on the day; the Lock Screen
 * never shows the places). A widget
 * can't run code when tapped (expo-widgets has no App Intents), so every action is a link that opens the app on the right
 * screen. Each entry says which widget it is (`props.view`).
 *
 * A `'widget'` function runs in the widget's own process: it may use only Expo UI's SwiftUI views and modifiers
 * and its props, so its helpers live inside it, and colors and words arrive in props. No array destructuring or
 * spread (Babel would compile them to helpers that process doesn't have), and no renamed imports: the function
 * is saved as source text, so it reaches Expo UI's views and modifiers by their own names. The app's Inter and Playfair aren't in the
 * widget extension, so the counter uses the system font with tabular digits and the editorial lines the
 * system serif (Playfair's stand-in).
 *
 * babel-preset-expo turns it into the source string WidgetKit runs only when Metro was started after
 * expo-widgets was installed (Metro caches by file): start Metro with `-c` if the widgets stay off.
 */
export const EverUsWidgetLayout = (props: EverUsWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  // A widget added before the app ever sent anything has no props at all.
  const data: EverUsWidgetProps = props ?? {};
  const scheme = environment.colorScheme === 'dark' ? 'dark' : 'light';
  // Before the app has sent anything (the widget gallery): the brand's own colors and a sample couple.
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
  const urls = data.urls ?? {
    home: 'everus:///',
    story: 'everus:///story',
    question: 'everus:///connect/question',
    milestones: 'everus:///milestones',
    lamp: 'everus:///lamp',
    plans: 'everus:///plans',
    notes: 'everus:///notes',
    newNote: 'everus:///notes/new',
    newMemory: 'everus:///memory/new',
    visit: 'everus:///us/visits',
  };
  const view = data.view ?? 'days';
  // The gallery shows a sample; a phone whose app has sent props but no start date invites the owner instead.
  const sample = data.palettes === undefined;
  const ready = sample || data.ready === true;
  const names = data.names ?? text.sampleNames;
  const count = data.count ?? (sample ? '1,000' : '');
  const countLabel = data.countLabel ?? text.countLabel;

  const family = environment.widgetFamily;
  const circular = family === 'accessoryCircular';
  const rectangular = family === 'accessoryRectangular';
  const inline = family === 'accessoryInline';
  const lockScreen = circular || rectangular || inline;
  const small = family === 'systemSmall';
  const large = family === 'systemLarge';

  const links = { days: urls.home, anniversary: urls.milestones, photo: urls.story, question: urls.question, lamp: urls.lamp, plan: urls.plans, notes: urls.notes, actions: urls.home, visit: urls.visit };
  // Every layout needs a container background on iOS 17+ ("Please adopt containerBackground API" otherwise);
  // the Lock Screen draws its own, so there it's clear.
  const shell = (url: string, fill?: string) => [containerBackground(lockScreen ? 'clear' : (fill ?? colors.background), 'widget'), widgetURL(url)];
  const serif = (value: string, size: number, color: string, lines: number, slanted?: boolean) => (
    <Text
      modifiers={
        slanted
          ? [font({ size, weight: 'regular', design: 'serif' }), italic(), foregroundStyle(color), lineLimit(lines), minimumScaleFactor(0.8)]
          : [font({ size, weight: 'semibold', design: 'serif' }), foregroundStyle(color), lineLimit(lines), minimumScaleFactor(0.8)]
      }
    >
      {value}
    </Text>
  );
  const label = (value: string, color: string) => (
    <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(color), lineLimit(1)]}>{value.toUpperCase()}</Text>
  );
  const caption = (value: string, color: string, lines?: number) => (
    <Text modifiers={[font({ size: 12, weight: 'regular' }), foregroundStyle(color), lineLimit(lines ?? 1), minimumScaleFactor(0.85)]}>{value}</Text>
  );
  const figure = (value: string, size: number, color: string) => (
    <Text modifiers={[font({ size, weight: 'heavy' }), monospacedDigit(), foregroundStyle(color), lineLimit(1), minimumScaleFactor(0.4)]}>{value}</Text>
  );

  // ---- A widget this plan doesn't include ----
  if (data.locked && data.locked.indexOf(view) !== -1) {
    if (lockScreen) return <Text modifiers={shell(urls.home)}>{text.lockedTitle}</Text>;
    return (
      <VStack alignment="leading" spacing={6} modifiers={shell(urls.home)}>
        <Image systemName="lock.fill" size={16} color={colors.primary} />
        <Spacer />
        {serif(text.lockedTitle, 18, colors.text, 1)}
        {caption(text.lockedHint, colors.textSecondary, 3)}
      </VStack>
    );
  }

  // ---- Couple photo: the cover, full bleed, with the names on a scrim ----
  if (view === 'photo') {
    if (!data.photo) {
      return (
        <VStack alignment="leading" spacing={6} modifiers={shell(links.photo, colors.primarySoft).concat([padding({ all: 16 })])}>
          <Image systemName="photo.on.rectangle" size={22} color={colors.primary} />
          <Spacer />
          {serif(names, small ? 17 : 20, colors.text, 2)}
          {caption(text.photoHint, colors.textSecondary, 2)}
        </VStack>
      );
    }
    return (
      <ZStack alignment="bottomLeading" modifiers={shell(links.photo, colors.background)}>
        <Image uiImage={data.photo} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), frame({ maxWidth: 10000, maxHeight: 10000 }), clipped()]} />
        <VStack
          alignment="leading"
          spacing={2}
          modifiers={[
            frame({ maxWidth: 10000, alignment: 'leading' }),
            padding({ horizontal: 14, top: large ? 60 : 36, bottom: 14 }),
            background({ type: 'linearGradient', colors: ink.scrim, startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }),
          ]}
        >
          {serif(names, small ? 16 : large ? 24 : 19, ink.text, 1)}
          {ready && count ? caption(`${count} ${countLabel}`, ink.muted) : null}
        </VStack>
      </ZStack>
    );
  }

  // ---- Today's question: text only ----
  if (view === 'question') {
    const question = data.question ?? (sample ? 'What is a small thing I do that makes your day?' : text.questionEmpty);
    return (
      <VStack alignment="leading" spacing={small ? 6 : 8} modifiers={shell(links.question)}>
        {label(text.questionLabel, colors.primary)}
        {serif(question, small ? 15 : 18, colors.text, small ? 5 : 4)}
        <Spacer />
        {small ? null : caption(names, colors.textSecondary)}
      </VStack>
    );
  }

  // ---- Heart lamp: a heart that glows red while one from the partner is waiting; a tap opens the lamp ----
  if (view === 'lamp') {
    const waiting = data.lampWaiting === true;
    const heartColor = waiting ? '#E0203F' : colors.primary;
    const lampTitle = data.lampTitle ?? (sample ? 'Alex sent you a heart' : text.lampLabel);
    const lampHint = data.lampHint ?? (sample ? 'Touch the lamp to feel it' : '');
    if (circular) {
      return (
        <ZStack modifiers={shell(links.lamp)}>
          <AccessoryWidgetBackground />
          <Image systemName="heart.fill" size={waiting ? 26 : 22} />
        </ZStack>
      );
    }
    return (
      <VStack alignment="center" spacing={6} modifiers={shell(links.lamp, waiting ? colors.primarySoft : colors.background)}>
        <Spacer />
        <Image systemName="heart.fill" size={small ? 52 : 64} color={heartColor} modifiers={waiting ? [shadow({ radius: 16, color: '#FF3355' })] : []} />
        {serif(lampTitle, 14, colors.text, 2)}
        {lampHint ? caption(lampHint, colors.textSecondary, 2) : null}
        <Spacer />
      </VStack>
    );
  }

  // ---- Next plan ----
  if (view === 'plan') {
    const planTitle = data.planTitle ?? (sample ? 'Dinner at Lila’s' : '');
    const planCount = data.planCount ?? (sample ? '3' : '');
    const planUnit = data.planUnit ?? (sample ? 'days to go' : '');
    const planDate = data.planDate ?? (sample ? 'Thu, Nov 26' : '');
    if (!planTitle) {
      if (rectangular) {
        return (
          <VStack alignment="leading" spacing={1} modifiers={shell(links.plan)}>
            <Text modifiers={[font({ size: 12, weight: 'semibold' }), lineLimit(1)]}>{text.planLabel}</Text>
            <Text modifiers={[font({ size: 13 }), lineLimit(2)]}>{data.planEmpty ?? text.planEmpty}</Text>
          </VStack>
        );
      }
      return (
        <VStack alignment="leading" spacing={4} modifiers={shell(links.plan)}>
          {label(text.planLabel, colors.primary)}
          <Spacer />
          {serif(data.planEmpty ?? text.planEmpty, 15, colors.text, 4)}
        </VStack>
      );
    }
    if (rectangular) {
      return (
        <VStack alignment="leading" spacing={1} modifiers={shell(links.plan)}>
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), lineLimit(1)]}>{text.planLabel}</Text>
          <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>{planTitle}</Text>
          <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{`${planCount} ${planUnit} · ${planDate}`}</Text>
        </VStack>
      );
    }
    if (small) {
      return (
        <VStack alignment="leading" spacing={2} modifiers={shell(links.plan)}>
          {label(text.planLabel, colors.primary)}
          <Spacer />
          {figure(planCount, 40, colors.text)}
          {caption(planUnit, colors.textSecondary)}
          {serif(planTitle, 13, colors.text, 2, true)}
        </VStack>
      );
    }
    return (
      <HStack alignment="center" spacing={16} modifiers={shell(links.plan)}>
        <VStack alignment="leading" spacing={2}>
          {figure(planCount, 52, colors.text)}
          {caption(planUnit, colors.textSecondary)}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={4}>
          {label(text.planLabel, colors.primary)}
          {serif(planTitle, 18, colors.text, 2, true)}
          {caption(planDate, colors.textSecondary)}
        </VStack>
      </HStack>
    );
  }

  // ---- Next visit: the days until you are together; 'Today!' on the day. The Lock Screen shows no places. ----
  if (view === 'visit') {
    const visitCount = data.visitCount ?? (sample ? '12' : '');
    const visitUnit = data.visitUnit ?? (sample ? 'days to go' : '');
    const visitDate = data.visitDate ?? (sample ? 'Sat, Dec 20' : '');
    const visitTitle = data.visitTitle ?? (sample ? 'Manila to Naga' : '');
    const visitInline = data.visitInline ?? (sample ? 'Together in 12 days' : '');
    const visitEmpty = data.visitEmpty ?? (sample ? '' : text.visitEmpty);
    const hasVisit = visitCount !== '';
    if (inline) return <Text modifiers={shell(links.visit)}>{hasVisit ? visitInline : text.visitLabel}</Text>;
    if (circular) {
      return (
        <ZStack modifiers={shell(links.visit)}>
          <AccessoryWidgetBackground />
          {hasVisit ? (
            <VStack spacing={0}>
              {data.visitToday === true ? (
                <Image systemName="heart.fill" size={20} />
              ) : (
                <Text modifiers={[font({ size: 20, weight: 'bold' }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.5)]}>{visitCount}</Text>
              )}
              <Text modifiers={[font({ size: 10, weight: 'medium' }), lineLimit(1), minimumScaleFactor(0.6)]}>{data.visitToday === true ? visitCount : visitUnit.split(' ')[0]}</Text>
            </VStack>
          ) : (
            <Image systemName="airplane" size={22} />
          )}
        </ZStack>
      );
    }
    if (rectangular) {
      return (
        <VStack alignment="leading" spacing={1} modifiers={shell(links.visit)}>
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), lineLimit(1)]}>{text.visitLabel}</Text>
          <Text modifiers={[font({ size: hasVisit ? 17 : 13, weight: hasVisit ? 'bold' : 'regular' }), monospacedDigit(), lineLimit(hasVisit ? 1 : 2)]}>
            {hasVisit ? `${visitCount} ${visitUnit}` : visitEmpty}
          </Text>
          {hasVisit ? <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{visitDate}</Text> : null}
        </VStack>
      );
    }
    if (!hasVisit) {
      return (
        <VStack alignment="leading" spacing={4} modifiers={shell(links.visit, colors.primarySoft)}>
          <Image systemName="airplane" size={20} color={colors.primary} />
          <Spacer />
          {label(text.visitLabel, colors.primary)}
          {serif(visitEmpty, 14, colors.text, 4)}
        </VStack>
      );
    }
    return (
      <VStack alignment="leading" spacing={2} modifiers={shell(links.visit, colors.primarySoft)}>
        {label(text.visitLabel, colors.primary)}
        <Spacer />
        {figure(visitCount, data.visitToday === true ? 34 : 44, colors.text)}
        {caption(visitUnit, colors.textSecondary)}
        {visitTitle ? serif(visitTitle, 13, colors.text, 1, true) : caption(visitDate, colors.textSecondary)}
      </VStack>
    );
  }

  // ---- Love notes: how many are waiting ----
  if (view === 'notes') {
    const notesCount = data.notesCount ?? (sample ? '2' : '0');
    const notesTitle = data.notesTitle ?? (sample ? '2 unread love notes' : '');
    const notesHint = data.notesHint ?? (sample ? 'From Alex' : '');
    if (circular) {
      return (
        <ZStack modifiers={shell(links.notes)}>
          <AccessoryWidgetBackground />
          <VStack spacing={0}>
            <Image systemName="envelope.fill" size={13} />
            <Text modifiers={[font({ size: 18, weight: 'bold' }), monospacedDigit(), lineLimit(1)]}>{notesCount}</Text>
          </VStack>
        </ZStack>
      );
    }
    return (
      <VStack alignment="leading" spacing={2} modifiers={shell(links.notes)}>
        {label(text.notesLabel, colors.primary)}
        <Spacer />
        {figure(notesCount, 44, notesCount === '0' ? colors.textSecondary : colors.text)}
        {caption(notesTitle, colors.text, 2)}
        {notesHint ? caption(notesHint, colors.textSecondary) : null}
      </VStack>
    );
  }

  // ---- Quick actions: how long you have been together, and four taps that do something ----
  if (view === 'actions' && !lockScreen && !small) {
    const tile = (url: string, symbol: 'heart.fill' | 'square.and.pencil' | 'questionmark.bubble.fill' | 'camera.fill', words: string) => (
      <Link destination={url} modifiers={[frame({ maxWidth: 10000 })]}>
        <VStack
          spacing={4}
          modifiers={[frame({ maxWidth: 10000 }), padding({ vertical: 10, horizontal: 4 }), background(colors.primarySoft), cornerRadius(14)]}
        >
          <Image systemName={symbol} size={20} color={colors.primary} />
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(colors.text), lineLimit(2), multilineTextAlignment('center'), minimumScaleFactor(0.8)]}>{words}</Text>
        </VStack>
      </Link>
    );
    return (
      <VStack alignment="leading" spacing={8} modifiers={shell(urls.home)}>
        <HStack alignment="lastTextBaseline" spacing={6}>
          {serif(names, 15, colors.primary, 1)}
          <Spacer />
          {ready && count ? caption(`${count} ${countLabel}`, colors.textSecondary) : null}
        </HStack>
        <HStack spacing={8}>
          {tile(urls.lamp, 'heart.fill', text.actionHeart)}
          {tile(urls.newNote, 'square.and.pencil', text.actionNote)}
          {tile(urls.question, 'questionmark.bubble.fill', text.actionQuestion)}
          {tile(urls.newMemory, 'camera.fill', text.actionMemory)}
        </HStack>
      </VStack>
    );
  }

  // ---- Not started yet: invite the owner to add the start date ----
  if (!ready) {
    if (lockScreen) return <Text modifiers={shell(urls.home)}>{text.brand}</Text>;
    return (
      <VStack alignment="leading" spacing={4} modifiers={shell(urls.home)}>
        {label(text.brand, colors.primary)}
        <Spacer />
        {serif(text.emptyTitle, 17, colors.text, 2)}
        {caption(text.emptyHint, colors.textSecondary, 3)}
      </VStack>
    );
  }

  // ---- Next anniversary ----
  if (view === 'anniversary') {
    const days = data.annivCount ?? (sample ? '42' : '');
    const unit = data.annivUnit ?? 'days to go';
    const title = data.annivTitle ?? 'Your 3rd anniversary';
    const date = data.annivDate ?? '';
    if (inline) return <Text modifiers={shell(links.anniversary)}>{data.annivInline ?? title}</Text>;
    if (circular) {
      return (
        <ZStack modifiers={shell(links.anniversary)}>
          <AccessoryWidgetBackground />
          <VStack spacing={0}>
            {data.annivToday ? (
              <Image systemName="sparkles" size={18} />
            ) : (
              <Text modifiers={[font({ size: 20, weight: 'bold' }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.5)]}>{days}</Text>
            )}
            <Text modifiers={[font({ size: 10, weight: 'medium' }), lineLimit(1), minimumScaleFactor(0.6)]}>{data.annivToday ? days : unit.split(' ')[0]}</Text>
          </VStack>
        </ZStack>
      );
    }
    if (rectangular) {
      return (
        <VStack alignment="leading" spacing={1} modifiers={shell(links.anniversary)}>
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), lineLimit(1)]}>{text.anniversaryLabel}</Text>
          <Text modifiers={[font({ size: 17, weight: 'bold' }), monospacedDigit(), lineLimit(1)]}>{data.annivToday ? title : `${days} ${unit}`}</Text>
          <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{date}</Text>
        </VStack>
      );
    }
    if (small) {
      return (
        <VStack alignment="leading" spacing={2} modifiers={shell(links.anniversary)}>
          {label(text.anniversaryLabel, colors.primary)}
          <Spacer />
          {figure(days, 44, colors.text)}
          {caption(unit, colors.textSecondary)}
          {serif(title, 13, colors.text, 1, true)}
        </VStack>
      );
    }
    return (
      <HStack alignment="center" spacing={16} modifiers={shell(links.anniversary)}>
        <VStack alignment="leading" spacing={2}>
          {figure(days, 52, colors.text)}
          {caption(unit, colors.textSecondary)}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={4}>
          {label(text.anniversaryLabel, colors.primary)}
          {serif(title, 18, colors.text, 2, true)}
          {caption(date, colors.textSecondary)}
          {caption(names, colors.textSecondary)}
        </VStack>
      </HStack>
    );
  }

  // ---- Days together ----
  if (inline) return <Text modifiers={shell(links.days)}>{data.inlineCount ?? `${count} ${countLabel}`}</Text>;
  if (circular) {
    return (
      <ZStack modifiers={shell(links.days)}>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text modifiers={[font({ size: 18, weight: 'bold' }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.45)]}>{count}</Text>
          <Text modifiers={[font({ size: 10, weight: 'medium' }), lineLimit(1)]}>{countLabel.split(' ')[0]}</Text>
        </VStack>
      </ZStack>
    );
  }
  if (rectangular) {
    return (
      <VStack alignment="leading" spacing={1} modifiers={shell(links.days)}>
        <Text modifiers={[font({ size: 17, weight: 'bold' }), monospacedDigit(), lineLimit(1)]}>{`${count} ${countLabel}`}</Text>
        <Text modifiers={[font({ size: 13, design: 'serif' }), lineLimit(1)]}>{names}</Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{data.since ?? ''}</Text>
      </VStack>
    );
  }
  if (small) {
    return (
      <VStack alignment="leading" spacing={2} modifiers={shell(links.days)}>
        {serif(names, 14, colors.primary, 1)}
        <Spacer />
        {figure(count, 44, colors.text)}
        {serif(countLabel, 14, colors.textSecondary, 1, true)}
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={4} modifiers={shell(links.days)}>
      <HStack>
        {serif(names, 17, colors.primary, 1)}
        <Spacer />
        {label(text.brand, colors.textSecondary)}
      </HStack>
      <Spacer />
      <HStack alignment="lastTextBaseline" spacing={8}>
        {figure(count, 54, colors.text)}
        {serif(countLabel, 17, colors.textSecondary, 1, true)}
      </HStack>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(colors.textSecondary), lineLimit(1), multilineTextAlignment('leading')]}>
        {data.parts ? `${data.parts} · ${data.since ?? ''}` : (data.since ?? '')}
      </Text>
    </VStack>
  );
};
