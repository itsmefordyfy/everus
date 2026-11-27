import { Stack, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DateField } from '@/components/ui/date-field';
import { DateTimeField } from '@/components/ui/date-time-field';
import { Divider } from '@/components/ui/divider';
import { FactRow } from '@/components/ui/fact-row';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { PrivateBadge } from '@/components/ui/private-badge';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import type { PlanRow, PlanStatus, PlanVote } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { localDay } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { notificationsAllowed } from '@/lib/notifications';
import { isPrivate, isShared } from '@/lib/sharing';

import { castVote, deletePlan, updatePlan } from '../api/plans';
import { usePeopleNames, usePlan, usePlanVotes } from '../hooks/use-plans';
import { formatMoney } from '../lib/money';
import { phoneCurrency } from '../lib/phone-currency';
import { PlanSpending } from '@/features/money';
import { notifyPartner } from '@/features/notify';
import { headerActionOptions } from '@/features/notes';
import { noteMilestone } from '@/features/review';
import { useRequirePlus } from '@/features/subscription';

import { addToPhoneCalendar, type PhoneCalendarResult } from '../lib/phone-calendar';
import { defaultPlanTime, PLAN_STATUSES, targetDayTime } from '../lib/plans';
import { summarizeVotes } from '../lib/votes';
import { planRoutes } from '../routes';
import { PLANS_STRINGS } from '../strings';
import { clockWords, dayWords, KIND_ICONS } from './plan-look';
import { VoteChooser } from './vote-chooser';
import { VotePill } from './vote-pill';

const S = PLANS_STRINGS;

export type PlanDetailScreenProps = { id: string };

/** One plan: what and when, its details, both votes, and what to do next (plan it, add to the calendar, done, a memory). */
export function PlanDetailScreen({ id }: PlanDetailScreenProps) {
  const plan = usePlan(id);
  if (plan.isPending) return <LoadingState />;
  if (plan.isError) return <ErrorState message={S.errorBody} onRetry={() => void plan.refetch()} illustration={<Evy pose="sorry" size={120} />} />;
  if (!plan.data) return <NotFoundState icon="calendar-heart" title={S.detail.notFound} message={S.detail.notFoundBody} />;
  return <PlanDetail plan={plan.data} />;
}

function PlanDetail({ plan }: { plan: PlanRow }) {
  const router = useRouter();
  const { votesFor, myId } = usePlanVotes();
  const { partnerName, linked } = usePeopleNames();
  const votes = votesFor(plan.id);
  // The date being picked (Plan it / Change the date); null while the picker is closed.
  const [picking, setPicking] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [calendarResult, setCalendarResult] = useState<PhoneCalendarResult | null>(null);
  const [addingToCalendar, setAddingToCalendar] = useState(false);

  const write = useDbMutation(async (changes: { status?: PlanStatus; planned_for?: string | null }) => updatePlan(plan.id, changes));
  const vote = useDbMutation(async (next: PlanVote | null) => castVote(plan.id, myId, next));
  const gate = useRequirePlus();
  const remove = useDbMutation(async () => deletePlan(plan.id));

  const isGoal = plan.kind === 'goal';
  const now = new Date();
  const when = plan.planned_for;
  const budget = plan.budget_cents ? formatMoney(plan.budget_cents, plan.currency ?? phoneCurrency()) : null;

  const setStatus = (status: PlanStatus) => {
    if (status === plan.status) return;
    write.mutate(
      { status },
      {
        onSuccess: () => {
          if (status !== 'done') return;
          successFeedback();
          noteMilestone('plan_done', plan.id);
        },
      },
    );
  };

  const saveDate = () => {
    if (!picking) return;
    // A goal's date is its target; anything else with a date is planned.
    const changes = isGoal ? { planned_for: picking } : { planned_for: picking, status: plan.status === 'idea' ? ('planned' as const) : plan.status };
    write.mutate(changes, {
      onSuccess: () => {
        setPicking(null);
        if (!isGoal) void notificationsAllowed(true).catch(() => false);
        if (!isGoal && plan.status === 'idea' && isShared(plan)) void notifyPartner('plan', { url: `/plan/${plan.id}` });
      },
    });
  };

  const addToCalendar = async () => {
    if (!when) return;
    setAddingToCalendar(true);
    const result = await addToPhoneCalendar({ title: plan.title, start: when, place: plan.place_name, notes: plan.notes, link: plan.link });
    setAddingToCalendar(false);
    setCalendarResult(result);
    if (result === 'added') successFeedback();
  };

  const openLink = () => {
    if (plan.link) void WebBrowser.openBrowserAsync(plan.link).catch(() => Linking.openURL(plan.link ?? ''));
  };

  return (
    <>
      <Stack.Screen options={{ title: '', ...headerActionOptions({ icon: 'pencil', accessibilityLabel: S.detail.edit, onPress: () => router.push(planRoutes.editPlan(plan.id)) }) }} />
      <Screen>
        <View style={styles.hero}>
          <View style={styles.kind}>
            <Icon name={KIND_ICONS[plan.kind]} size={16} color="primary" />
            <ThemedText type="overline" themeColor="primary">
              {S.kindsSingular[plan.kind].toUpperCase()}
            </ThemedText>
          </View>
          <ThemedText type="largeTitle" accessibilityRole="header" selectable>
            {plan.title}
          </ThemedText>
          {isPrivate(plan) && <PrivateBadge />}
          <ChipSelect label={S.detail.status} value={plan.status} onChange={setStatus} options={PLAN_STATUSES.map((value) => ({ value, label: S.statuses[value] }))} wrap />
        </View>

        {(write.isError || vote.isError || remove.isError) && <Notice tone="danger" message={S.detail.saveFailed} />}

        <Card>
          <View style={styles.block}>
            <ThemedText type="overline" themeColor="textSecondary">
              {(isGoal ? S.detail.targetDate : S.detail.when).toUpperCase()}
            </ThemedText>
            {when ? (
              <>
                <ThemedText type="special" themeColor="primary">
                  {dayWords(when, now, S.card)}
                </ThemedText>
                {!isGoal && (
                  <ThemedText type="bodySemiBold" tabular>
                    {clockWords(when)}
                  </ThemedText>
                )}
              </>
            ) : (
              <ThemedText type="body" themeColor="textSecondary">
                {S.detail.notPlanned}
              </ThemedText>
            )}

            {picking !== null ? (
              <View style={styles.picker}>
                {isGoal ? (
                  <DateField label={S.detail.date} value={localDay(new Date(picking))} placeholder={S.detail.date} onChange={(day) => day && setPicking(targetDayTime(day))} />
                ) : (
                  <DateTimeField dateLabel={S.detail.date} timeLabel={S.detail.time} value={picking} onChange={setPicking} />
                )}
                <View style={styles.buttons}>
                  <Button title={S.detail.cancel} variant="outline" onPress={() => setPicking(null)} style={styles.flex} />
                  <Button title={S.detail.saveDate} icon="calendar-heart" onPress={saveDate} loading={write.isPending} style={styles.flex} />
                </View>
              </View>
            ) : (
              <View style={styles.buttons}>
                {(plan.status === 'idea' || plan.status === 'planned' || isGoal) && (
                  <Button
                    title={when ? S.detail.changeDate : S.detail.planIt}
                    icon="calendar-plus"
                    variant={when ? 'secondary' : 'primary'}
                    size={when ? 'small' : 'medium'}
                    locked={!when && gate.locked(isGoal ? 'goals' : 'planning')}
                    onPress={() => {
                      const pick = () => setPicking(when ?? (isGoal ? targetDayTime(localDay(now)) : defaultPlanTime(now)));
                      // "Plan it" is full date planning (Plus); changing a date set earlier stays open.
                      if (when) pick();
                      else gate.requirePlus(isGoal ? 'goals' : 'planning', pick);
                    }}
                  />
                )}
                {when && !isGoal && plan.status !== 'skipped' && (
                  <Button title={S.detail.addToCalendar} icon="calendar-days" variant="outline" size="small" locked={gate.locked('planning')} onPress={() => gate.requirePlus('planning', () => void addToCalendar())} loading={addingToCalendar} />
                )}
              </View>
            )}

            {calendarResult === 'added' && <Notice tone="success" message={S.detail.addedToCalendar} />}
            {calendarResult === 'denied' && (
              <Notice tone="warning">
                <ThemedText type="secondary">{S.detail.calendarDenied}</ThemedText>
                <Button title={S.detail.openSettings} variant="ghost" size="small" onPress={() => void Linking.openSettings()} style={styles.start} />
              </Notice>
            )}
            {calendarResult === 'no-calendar' && <Notice tone="warning" message={S.detail.calendarNone} />}
            {calendarResult === 'failed' && <Notice tone="danger" message={S.detail.calendarFailed} />}
          </View>
        </Card>

        {(plan.place_name || plan.link || budget) && (
          <Card padded={false}>
            {plan.place_name && <FactRow label={S.detail.place} value={plan.place_name} />}
            {plan.place_name && (plan.link || budget) && <Divider />}
            {plan.link && <FactRow label={S.detail.link} value={hostOf(plan.link)} onPress={openLink} accessibilityHint={S.detail.openLink} />}
            {plan.link && budget && <Divider />}
            {budget && <FactRow label={plan.kind === 'wishlist' ? S.detail.price : S.detail.budget} value={budget} />}
          </Card>
        )}

        {/* What the date or trip cost (Money's expenses tied to it); a wishlist's price and a goal have no spending. */}
        {plan.kind !== 'wishlist' && plan.kind !== 'goal' && <PlanSpending planId={plan.id} currency={plan.currency ?? phoneCurrency()} budgetCents={plan.budget_cents} />}

        {plan.notes && (
          <View style={styles.block}>
            <ThemedText type="overline" themeColor="textSecondary">
              {S.detail.notes.toUpperCase()}
            </ThemedText>
            <ThemedText type="body" selectable>
              {plan.notes}
            </ThemedText>
          </View>
        )}

        <Card>
          <View style={styles.block}>
            <ThemedText type="section">{S.detail.votesTitle}</ThemedText>
            <ThemedText type="date" themeColor="primary">
              {S.voteSummary(summarizeVotes(votes), partnerName)}
            </ThemedText>
            <VoteChooser value={votes.mine} onChange={(next) => vote.mutate(next)} disabled={vote.isPending} />
            <View style={styles.partner}>
              <ThemedText type="secondary" themeColor="textSecondary" style={styles.flex}>
                {S.detail.partnerVote(partnerName)}
              </ThemedText>
              {votes.partner ? <VotePill who={S.votes[votes.partner]} vote={votes.partner} /> : <ThemedText type="secondary" themeColor="textTertiary">{S.detail.partnerNotVoted}</ThemedText>}
            </View>
            {!linked && !votes.partner && (
              <ThemedText type="caption" themeColor="textSecondary">
                {S.detail.soloVotes}
              </ThemedText>
            )}
          </View>
        </Card>

        {plan.status === 'done' && (
          <Card tone="backgroundSecondary">
            <View style={styles.done}>
              <Evy pose="hero" size={88} />
              <View style={styles.doneText}>
                <ThemedText type="section">{S.detail.doneTitle}</ThemedText>
                <ThemedText type="secondary" themeColor="textSecondary">
                  {S.detail.doneBody}
                </ThemedText>
              </View>
            </View>
            {plan.memory_id ? (
              <Button title={S.detail.seeMemory} icon="images" variant="secondary" onPress={() => router.push(planRoutes.memory(plan.memory_id ?? ''))} />
            ) : (
              <Button title={S.detail.turnIntoMemory} icon="camera" onPress={() => router.push(planRoutes.memoryFromPlan(plan, now))} />
            )}
          </Card>
        )}

        <View style={styles.actions}>
          {(plan.status === 'idea' || plan.status === 'planned') && (
            <>
              <Button title={S.detail.markDone} icon="circle-check" variant={plan.status === 'planned' ? 'primary' : 'secondary'} onPress={() => setStatus('done')} />
              <Button title={S.detail.skip} variant="outline" onPress={() => setStatus('skipped')} />
            </>
          )}
          {(plan.status === 'done' || plan.status === 'skipped') && <Button title={S.detail.reopen} variant="outline" icon="rotate-ccw" onPress={() => setStatus('idea')} />}
          <Button title={S.detail.remove} variant="ghost" icon="trash-2" onPress={() => setRemoving(true)} style={styles.remove} />
        </View>
      </Screen>

      <ConfirmationDialog
        visible={removing}
        title={S.detail.removeTitle(plan.title)}
        message={S.detail.removeBody}
        confirmLabel={S.detail.removeConfirm}
        destructive
        busy={remove.isPending}
        onCancel={() => setRemoving(false)}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              setRemoving(false);
              router.back();
            },
            onError: () => setRemoving(false),
          })
        }
      />
    </>
  );
}

/** The site's name for a link ("shop.example.com"), shorter than the whole address. */
function hostOf(link: string): string {
  return link.replace(/^https?:\/\//i, '').split(/[/?#]/)[0] || link;
}

const styles = StyleSheet.create({
  hero: {
    gap: Spacing.two,
  },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  block: {
    gap: Spacing.two,
  },
  picker: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  flex: {
    flex: 1,
  },
  start: {
    alignSelf: 'flex-start',
  },
  partner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 32,
  },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  doneText: {
    flex: 1,
    gap: Spacing.one,
  },
  actions: {
    gap: Spacing.two,
  },
  remove: {
    alignSelf: 'center',
    marginTop: Spacing.two,
  },
});
