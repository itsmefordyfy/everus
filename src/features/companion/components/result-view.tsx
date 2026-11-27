import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { ListRow } from '@/components/ui/list-row';
import { Spacing } from '@/constants/theme';
import { queryKeys } from '@/db/query-keys';
import { useDbMutation } from '@/db/use-db-mutation';
import { useDbQuery } from '@/db/use-db-query';
import { formatDate } from '@/lib/calendar';
import { successFeedback, tapFeedback } from '@/lib/haptics';

import { notifyPartner } from '@/features/notify';
import { dateIdeaPlanId, existingPlans, saveDateIdea } from '../api/companion-repo';
import { plainText } from '../lib/markdown-lite';
import type { CompanionMode, CompanionResult, CompanionResults, DateIdea } from '../lib/protocol';
import { companionStrings as strings } from '../strings';
import { ReplyText } from './reply-text';

async function share(message: string) {
  try {
    await Share.share({ message });
  } catch {
    // The share sheet was dismissed or isn't available; nothing to report.
  }
}

/** Copy, with "Copied" for a moment so the tap is acknowledged. */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      title={copied ? strings.reply.copied : strings.reply.copy}
      icon={copied ? 'check' : 'copy'}
      variant="ghost"
      size="small"
      onPress={() => {
        tapFeedback();
        void Clipboard.setStringAsync(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    />
  );
}

function ShareButton({ text }: { text: string }) {
  return <Button title={strings.reply.share} icon="share" variant="ghost" size="small" onPress={() => void share(text)} />;
}

function Actions({ children }: { children: React.ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

function Drafts({ drafts }: CompanionResults['draft']) {
  return drafts.map((draft, index) => (
    <View key={index} style={styles.item}>
      {index > 0 && <Divider />}
      <ThemedText selectable style={styles.draft}>
        {draft}
      </ThemedText>
      <Actions>
        <Button title={strings.reply.useThis} icon="pencil" variant="secondary" size="small" onPress={() => router.push(`/notes/new?prompt=${encodeURIComponent(draft)}` as Href)} />
        <CopyButton text={draft} />
        <ShareButton text={draft} />
      </Actions>
    </View>
  ));
}

function Starters({ starters }: CompanionResults['starters']) {
  return (
    <>
      {starters.map((starter, index) => (
        <View key={index} style={styles.numbered}>
          <ThemedText type="secondarySemiBold" themeColor="primary" tabular>
            {index + 1}
          </ThemedText>
          <ThemedText selectable style={styles.flex}>
            {starter}
          </ThemedText>
        </View>
      ))}
      <Actions>
        <CopyButton text={starters.join('\n')} />
        <ShareButton text={starters.join('\n')} />
      </Actions>
    </>
  );
}

function ideaText(idea: DateIdea): string {
  return [idea.title, idea.summary, ...idea.itinerary.map((step, index) => `${index + 1}. ${step}`), idea.cost].filter(Boolean).join('\n');
}

function DateIdeas({ ideas, messageId }: CompanionResults['date_ideas'] & { messageId: string }) {
  const ids = ideas.map((_, index) => dateIdeaPlanId(messageId, index));
  const saved = useDbQuery(queryKeys.table('plans', 'evy-saved', ...ids), (db) => existingPlans(ids, db));
  const save = useDbMutation(({ id, idea }: { id: string; idea: DateIdea }) => saveDateIdea(id, idea, null));
  return ideas.map((idea, index) => {
    const id = ids[index];
    const isSaved = saved.data?.has(id) ?? false;
    return (
      <View key={id} style={styles.item}>
        {index > 0 && <Divider />}
        <ThemedText type="cardTitle">{idea.title}</ThemedText>
        <ThemedText themeColor="textSecondary">{idea.summary}</ThemedText>
        {idea.itinerary.map((step, stepIndex) => (
          <View key={stepIndex} style={styles.numbered}>
            <ThemedText type="secondarySemiBold" themeColor="primary" tabular>
              {stepIndex + 1}
            </ThemedText>
            <ThemedText type="secondary" style={styles.flex}>
              {step}
            </ThemedText>
          </View>
        ))}
        {idea.cost && <Badge label={idea.cost} color="primary" background="primarySoft" icon="wallet" style={styles.badge} />}
        <Actions>
          <Button
            title={isSaved ? strings.reply.saved : strings.reply.saveIdea}
            icon={isSaved ? 'check' : 'bookmark'}
            variant="secondary"
            size="small"
            disabled={isSaved}
            loading={save.isPending && save.variables?.id === id}
            onPress={() =>
              save.mutate(
                { id, idea },
                {
                  onSuccess: () => {
                    successFeedback();
                    void notifyPartner('plan', { url: `/plan/${id}` });
                  },
                },
              )
            }
          />
          <ShareButton text={ideaText(idea)} />
        </Actions>
      </View>
    );
  });
}

function Gifts({ ideas }: CompanionResults['gifts']) {
  return (
    <>
      {ideas.map((idea, index) => (
        <View key={index} style={styles.item}>
          {index > 0 && <Divider />}
          <ThemedText type="cardTitle">{idea.title}</ThemedText>
          <ThemedText themeColor="textSecondary">{idea.why}</ThemedText>
          <Badge label={idea.priceRange} color="primary" background="primarySoft" icon="wallet" style={styles.badge} />
        </View>
      ))}
      <Actions>
        <ShareButton text={ideas.map((idea) => `${idea.title} (${idea.priceRange}): ${idea.why}`).join('\n')} />
      </Actions>
    </>
  );
}

function CheckinSummary({ summary, highlights, suggestion }: CompanionResults['checkin_summary']) {
  const text = [summary, ...highlights.map((line) => `• ${line}`), suggestion].filter(Boolean).join('\n');
  return (
    <>
      <ThemedText selectable>{summary}</ThemedText>
      {highlights.map((line, index) => (
        <View key={index} style={styles.numbered}>
          <ThemedText themeColor="primary">•</ThemedText>
          <ThemedText style={styles.flex}>{line}</ThemedText>
        </View>
      ))}
      {suggestion && (
        <View style={styles.item}>
          <ThemedText type="overline" themeColor="textSecondary">
            {strings.reply.suggestion.toUpperCase()}
          </ThemedText>
          <ThemedText type="special">{suggestion}</ThemedText>
        </View>
      )}
      <Actions>
        <ShareButton text={text} />
      </Actions>
    </>
  );
}

function MemoryMatches({ matches }: CompanionResults['memory_search']) {
  const ids = matches.map((match) => match.id);
  const memories = useDbQuery(queryKeys.table('memories', 'evy-matches', ...ids), async (db) =>
    ids.length ? db.getAllAsync<{ id: string; title: string; happened_on: string }>(`SELECT id, title, happened_on FROM memories WHERE deleted_at IS NULL AND id IN (${ids.map(() => '?').join(', ')})`, ...ids) : [],
  );
  // Only memories still on this phone (one may have been removed since).
  const found = matches.map((match) => ({ match, memory: memories.data?.find((row) => row.id === match.id) })).filter((entry) => entry.memory);
  if (memories.isSuccess && found.length === 0) return <ThemedText>{strings.memory.noMatch}</ThemedText>;
  return found.map(({ match, memory }) =>
    memory ? (
      <ListRow
        key={match.id}
        icon="images"
        title={memory.title}
        subtitle={`${formatDate(memory.happened_on)}${match.why ? ` · ${match.why}` : ''}`}
        titleLines={2}
        onPress={() => router.push(`/memory/${match.id}` as Href)}
        style={styles.row}
      />
    ) : null,
  );
}

function Recap({ title, sections, closing }: CompanionResults['recap']) {
  const text = [title, ...sections.map((section) => `${section.heading}\n${section.body}`), closing].filter(Boolean).join('\n\n');
  return (
    <>
      <ThemedText type="section">{title}</ThemedText>
      {sections.map((section, index) => (
        <View key={index} style={styles.item}>
          <ThemedText type="cardTitle">{section.heading}</ThemedText>
          <ThemedText selectable>{section.body}</ThemedText>
        </View>
      ))}
      {closing && <ThemedText type="special">{closing}</ThemedText>}
      <Actions>
        <CopyButton text={text} />
        <ShareButton text={text} />
      </Actions>
    </>
  );
}

function Chat({ reply, onRetry }: CompanionResults['chat'] & { onRetry?: () => void }) {
  return (
    <>
      <ReplyText text={reply} />
      <Actions>
        <CopyButton text={plainText(reply)} />
        <ShareButton text={plainText(reply)} />
        {onRetry && <Button title={strings.reply.retry} icon="rotate-ccw" variant="ghost" size="small" onPress={onRetry} />}
      </Actions>
    </>
  );
}

export type ResultViewProps = {
  mode: CompanionMode;
  result: CompanionResult;
  /** The saved message's id (saved date ideas are keyed by it). */
  messageId: string;
  /** Asks the question behind this reply again; given only to the latest chat reply, when Evy can be asked. */
  onRetry?: () => void;
};

/** Evy's answer for each mode, with what can be done with it (use, copy, share, save, open). */
export function ResultView({ mode, result, messageId, onRetry }: ResultViewProps) {
  switch (mode) {
    case 'draft':
      return <Drafts {...(result as CompanionResults['draft'])} />;
    case 'starters':
      return <Starters {...(result as CompanionResults['starters'])} />;
    case 'date_ideas':
      return <DateIdeas {...(result as CompanionResults['date_ideas'])} messageId={messageId} />;
    case 'gifts':
      return <Gifts {...(result as CompanionResults['gifts'])} />;
    case 'checkin_summary':
      return <CheckinSummary {...(result as CompanionResults['checkin_summary'])} />;
    case 'memory_search':
      return <MemoryMatches {...(result as CompanionResults['memory_search'])} />;
    case 'recap':
      return <Recap {...(result as CompanionResults['recap'])} />;
    case 'chat':
      return <Chat {...(result as CompanionResults['chat'])} onRetry={onRetry} />;
  }
}

const styles = StyleSheet.create({
  item: {
    gap: Spacing.two,
  },
  draft: {
    paddingTop: Spacing.one,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.three,
  },
  numbered: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  badge: {
    alignSelf: 'flex-start',
  },
  row: {
    marginHorizontal: -Spacing.three,
  },
});
