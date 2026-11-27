import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { SettingsGroup } from '@/components/ui/settings-group';
import { LEGAL_URLS } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { track } from '@/lib/analytics';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { celebrateProAfterClose } from '@/lib/pro-celebration';
import { openLink } from '@/lib/open-link';

import { manageSubscription, purchasePlan, purchasesMode, refreshCustomer, restorePlan } from '../api/customer';
import { purchases } from '../api/purchases';
import { usePartnerName } from '../hooks/use-partner-name';
import { useCustomer, useSubscriptionStatus } from '../hooks/use-plan';
import { dayOf, describeEntitlement, periodEndDate } from '../lib/describe';
import type { PaywallReason } from '../lib/features';
import { isCurrentPlan, isLongerPlan, isManagedHere, planChangeTiming, whereToManage, type PlanChangeTiming } from '../lib/plan-change';
import { yearlySaving, type Period } from '../lib/products';
import type { SubscriptionStatus } from '../lib/status';
import type { ActiveEntitlement, Offering, PlanPackage } from '../lib/types';
import { SUBSCRIPTION_STRINGS as S } from '../strings';
import { PaywallHero } from './paywall-hero';
import { PlanCard } from './plan-card';
import { PlanComparison } from './plan-comparison';
import { ProFeatureList } from './pro-feature-list';

export type PaywallScreenProps = {
  reason: PaywallReason;
};

type OfferingState = { phase: 'loading' } | { phase: 'error' } | { phase: 'ready'; offering: Offering | null };
type Active = Extract<SubscriptionStatus, { kind: 'active' }>;

const storeName = process.env.EXPO_OS === 'ios' ? S.stores.ios : S.stores.android;

/**
 * The plans, laid out as Pawfetti's paywall (owner's call, 2026-11-23: "copy the same paywall"): a compact hero on the
 * brand gradient with why it opened and a close button, the two plans first (yearly with what it saves, monthly), the
 * Free and Pro table, and a pinned footer with one button to buy the plan picked, what the store will charge and
 * when, Terms and Privacy, and Restore. EverUs sells one plan, EverUs Pro (RevenueCat entitlement `everus_pro`,
 * products `yearly` and `monthly`); prices are the store's own, never typed into the app. Someone who already has
 * Pro sees their plan, not the sales page.
 */
export function PaywallScreen({ reason }: PaywallScreenProps) {
  const router = useRouter();
  const status = useSubscriptionStatus();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // The plan may have changed elsewhere (bought on the partner's phone, renewed): ask once on open.
  useEffect(() => {
    void refreshCustomer();
  }, []);

  if (status.kind === 'active') return <SubscriberView status={status} onClose={close} />;
  return <ShopView reason={reason} onClose={close} />;
}

type ShopViewProps = { reason: PaywallReason; onClose: () => void };

function ShopView({ reason, onClose }: ShopViewProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<Period>('yearly');
  const [offering, setOffering] = useState<OfferingState>({ phase: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const copy = S.reasons[reason];
  const test = purchasesMode === 'mock';

  // Once per opening, for the plans (the screen of someone who already has Pro is not a sales view).
  useEffect(() => {
    track('paywall_viewed', { reason });
  }, [reason]);

  useEffect(() => {
    if (purchasesMode === 'unavailable') return;
    let current = true;
    purchases
      .getOffering()
      .then((result) => current && setOffering({ phase: 'ready', offering: result }))
      .catch(() => current && setOffering({ phase: 'error' }));
    return () => {
      current = false;
    };
  }, [attempt]);

  const packages = offering.phase === 'ready' ? (offering.offering?.packages ?? []) : [];
  const byPeriod = (period: Period) => packages.find((pkg) => pkg.period === period) ?? null;
  // Yearly first, as Pawfetti lists the longer plan first.
  const plans = (['yearly', 'monthly'] as const).map(byPeriod).filter((pkg): pkg is PlanPackage => pkg !== null);
  const selected = plans.find((pkg) => pkg.period === selectedPeriod) ?? plans[0] ?? null;
  const saving = yearlySaving(byPeriod('monthly')?.price ?? null, byPeriod('yearly')?.price ?? null);

  const buy = async () => {
    if (!selected) return;
    tapFeedback();
    setBusy(selected.id);
    track('purchase_started', { package_type: selected.period });
    let answered = false;
    try {
      const { outcome, info } = await purchasePlan(selected);
      answered = true;
      if (outcome === 'purchased') track('purchase_completed', { package_type: selected.period });
      else if (outcome === 'pending') track('purchase_pending', { package_type: selected.period });
      else track('purchase_cancelled', { package_type: selected.period });
      if (outcome === 'purchased') {
        // Celebrate only once the plan really is on (the entitlement can lag the store's reply by a moment): a purchase
        // that the app can't see as Pro yet says so instead of cheering over screens that still say Free.
        const confirmed = info ?? (await refreshCustomer({ force: true }));
        if (confirmed?.plus || confirmed?.ai) {
          // The paywall closes, then Evy celebrates over the screen beneath it (iOS drops a modal shown mid-close).
          onClose();
          celebrateProAfterClose();
        } else {
          Alert.alert(S.activating, S.activatingBody);
        }
      } else if (outcome === 'pending') {
        Alert.alert(S.pending, S.pendingBody);
      }
    } catch {
      // Only a purchase the store failed, not a later step (reading the plan back) that did.
      if (!answered) track('purchase_failed', { package_type: selected.period });
      Alert.alert(S.purchaseFailed, S.purchaseFailedBody);
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    tapFeedback();
    setBusy('restore');
    try {
      const info = await restorePlan();
      track('purchases_restored', { found: !!(info.plus || info.ai) });
      if (info.plus || info.ai) {
        successFeedback();
        Alert.alert(S.restored, undefined, [{ text: S.ok }]);
      } else {
        Alert.alert(S.restoredNothing, S.restoredNothingBody);
      }
    } catch {
      Alert.alert(S.errorTitle, S.errorBody);
    } finally {
      setBusy(null);
    }
  };

  const yearly = selected?.period === 'yearly';
  const shown = selected ? (test ? S.testPrice(selected.priceString) : selected.priceString) : null;
  const priceLine = shown ? (yearly ? S.perYear(shown) : S.perMonth(shown)) : null;
  const buttonTitle = selected?.trialDays ? S.startTrial(selected.trialDays) : priceLine ? S.subscribeFor(priceLine) : S.plans;
  const disclosure = selected ? (selected.trialDays ? S.renewalTrial(selected.trialDays, selected.priceString, yearly, storeName) : S.renewal(selected.priceString, yearly, storeName)) : null;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen
        footer={
          <View style={styles.footer}>
            <Button title={buttonTitle} loading={busy !== null && busy !== 'restore'} disabled={!selected || busy !== null || purchasesMode === 'unavailable'} onPress={() => void buy()} />
            {disclosure && (
              <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
                {disclosure}
              </ThemedText>
            )}
            {/* Terms and Privacy, required beside a subscription offer, even when the plans didn't load. */}
            <View style={styles.legal}>
              <Button title={S.terms} variant="ghost" size="small" onPress={() => void openLink(LEGAL_URLS.terms)} />
              <Button title={S.privacy} variant="ghost" size="small" onPress={() => void openLink(LEGAL_URLS.privacy)} />
            </View>
            <Pressable accessibilityRole="button" hitSlop={14} disabled={busy !== null || purchasesMode === 'unavailable'} onPress={() => void restore()} style={styles.restore}>
              <ThemedText type="caption" themeColor="textSecondary" style={styles.link}>
                {busy === 'restore' ? S.restoring : S.restore}
              </ThemedText>
            </Pressable>
          </View>
        }>
        <PaywallHero title={copy.title} subtitle={copy.body} onClose={onClose} />

        {test && <Notice tone="info" message={`${S.testStore}. ${S.testStoreBody}`} />}

        <View style={styles.plans}>
          <ThemedText type="overline" themeColor="textSecondary" style={styles.sectionTitle} accessibilityRole="header">
            {S.choosePlan.toUpperCase()}
          </ThemedText>
          {purchasesMode === 'unavailable' ? (
            <Notice tone="info" message={`${S.unavailableTitle}. ${S.unavailableBody}`} />
          ) : offering.phase === 'loading' ? (
            <View style={styles.loading} accessible accessibilityLabel={S.loading}>
              <ActivityIndicator />
            </View>
          ) : offering.phase === 'error' || plans.length === 0 ? (
            <View style={styles.plansError}>
              <Notice tone="warning" message={offering.phase === 'error' ? `${S.errorTitle}. ${S.errorBody}` : S.noPackages} />
              <Button
                title={S.retry}
                variant="secondary"
                size="small"
                icon="refresh-cw"
                onPress={() => {
                  setOffering({ phase: 'loading' });
                  setAttempt((value) => value + 1);
                }}
                style={styles.inline}
              />
            </View>
          ) : (
            <View style={styles.planList} accessibilityRole="radiogroup">
              {plans.map((pkg) => (
                <PlanCard key={pkg.id} pkg={pkg} test={test} saving={pkg.period === 'yearly' ? saving : null} selected={pkg.id === selected?.id} disabled={busy !== null} onSelect={() => setSelectedPeriod(pkg.period)} />
              ))}
            </View>
          )}
        </View>

        <PlanComparison />
        <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
          {S.freeNote}
        </ThemedText>
        <ProFeatureList />
      </Screen>
    </>
  );
}

type SubscriberViewProps = { status: Active; onClose: () => void };

/**
 * With Pro, Ulamin's plan screen (owner's request, 2026-11-24: "copy exactly what is in Ulamin"): the plan and its
 * status, a payment problem or a cancelled plan with the way back, the other plan to switch to, Cancel subscription, and
 * what Pro adds; the footer goes straight to the store's own subscription page with Manage subscription. Where the
 * partner pays, it only says so. Everything comes from RevenueCat's entitlement; changes go through the store and the
 * plan here updates from what it reports.
 */
function SubscriberView({ status, onClose }: SubscriberViewProps) {
  const { info } = useCustomer();
  const entitlement = info?.ai ?? info?.plus ?? null;
  const partnerName = usePartnerName() ?? S.partnerFallback;
  const [opening, setOpening] = useState(false);
  const mine = status.payer === 'me' && !!entitlement;
  const managedHere = !!entitlement && isManagedHere(entitlement);
  const periodEnd = entitlement ? periodEndDate(entitlement) : null;
  const day = status.until ? dayOf(status.until) : null;
  const partnerLine = [S.status.paidByPartner(partnerName), day ? S.usRow.ends(day) : null].filter(Boolean).join(' · ');

  const openStore = () => {
    tapFeedback();
    setOpening(true);
    void manageSubscription()
      .catch(() => Alert.alert(S.title, S.openStoreFailed(storeName)))
      // The plan may have changed in the store's page: read it again when it returns.
      .finally(() => {
        setOpening(false);
        void refreshCustomer({ force: true });
      });
  };
  const cancel = () => {
    if (!periodEnd) return;
    Alert.alert(S.cancelTitle, S.cancelMessage(periodEnd, storeName), [
      { text: S.keepPro, style: 'cancel' },
      { text: S.continue, onPress: openStore },
    ]);
  };
  const whereText = (value: ActiveEntitlement) => {
    const where = whereToManage(value);
    return where === 'granted' ? S.manageGranted : where === 'app_store' ? S.manageOnAppStore : where === 'play_store' ? S.manageOnPlay : S.manageElsewhere;
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen
        footer={
          <View style={styles.footer}>
            {mine ? (
              <>
                <Button title={S.manage} icon="settings" loading={opening} onPress={() => (managedHere ? openStore() : entitlement && Alert.alert(S.title, whereText(entitlement)))} />
                <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
                  {S.manageHint}
                </ThemedText>
              </>
            ) : (
              <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
                {S.status.partnerManages(partnerName)}
              </ThemedText>
            )}
          </View>
        }>
        <PaywallHero title={S.activeTitle} subtitle={S.activeHint} onClose={onClose} />
        <SettingsGroup title={S.plan}>
          <ListRow icon="crown" title={S.title} subtitle={mine && entitlement ? describeEntitlement(entitlement) : partnerLine} showChevron={false} />
        </SettingsGroup>
        {mine && entitlement && managedHere && periodEnd && entitlement.billingIssue && (
          <View style={styles.notice}>
            <Notice tone="danger" message={`${S.paymentProblemTitle}. ${S.paymentProblemMessage(storeName)}`} />
            <Button title={S.updatePayment} variant="secondary" loading={opening} onPress={openStore} />
          </View>
        )}
        {mine && entitlement && managedHere && periodEnd && !entitlement.willRenew && !entitlement.billingIssue && (
          <View style={styles.notice}>
            {/* A cancelled trial says when it ends and that nothing is charged; EverUs Pro stays until the store's expiry. */}
            <Notice tone="info" message={entitlement.trial ? `${S.cancelledTrialTitle}. ${S.cancelledTrialMessage(periodEnd, storeName)}` : `${S.cancelledTitle}. ${S.cancelledMessage(periodEnd, storeName)}`} />
            <Button title={S.keepPro} variant="secondary" loading={opening} onPress={openStore} />
          </View>
        )}
        {mine &&
          entitlement &&
          (managedHere ? (
            <PlanChange entitlement={entitlement} periodEnd={periodEnd} />
          ) : (
            <Notice tone="info" message={whereText(entitlement)} />
          ))}
        {mine && entitlement && managedHere && entitlement.willRenew && periodEnd && (
          // Back to the free plan: cancel at the store; EverUs Pro lasts until the period already paid for ends.
          <SettingsGroup>
            <ListRow icon="calendar" title={S.cancelSubscription} subtitle={S.cancelHint(periodEnd)} onPress={cancel} />
          </SettingsGroup>
        )}
        <ProFeatureList />
      </Screen>
    </>
  );
}

/** Under "Switch to …": when the new plan starts. Google Play follows `playReplacement`, so it is known; the App Store decides by how the plans rank in the subscription group. */
function changeNote(target: PlanPackage, current: ActiveEntitlement, renewsOn: string | null): string {
  if (process.env.EXPO_OS === 'ios' && current.store === 'app_store') return S.changeNoteAppStore(renewsOn);
  return isLongerPlan(current.period, target.period) ? S.changeNoteNow : S.changeNoteAtRenewal(renewsOn);
}

/** The other plan to switch to, with when the switch would start (Ulamin's "Change plan"). */
function PlanChange({ entitlement, periodEnd }: { entitlement: ActiveEntitlement; periodEnd: string | null }) {
  const test = purchasesMode === 'mock';
  const [packages, setPackages] = useState<PlanPackage[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    purchases
      .getOffering()
      .then((offering) => current && setPackages(offering?.packages ?? []))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  const current = packages.find((pkg) => isCurrentPlan(pkg, entitlement)) ?? null;
  const target = packages.find((pkg) => pkg !== current) ?? null;
  if (!target || !current) return null;
  const targetName = target.period === 'yearly' ? S.yearly : S.monthly;
  const price = target.period === 'yearly' ? S.perYear(target.priceString) : S.perMonth(target.priceString);
  const note = changeNote(target, entitlement, periodEnd);
  const saving = target.period === 'yearly' ? yearlySaving(current.price, target.price) : null;

  const change = async () => {
    tapFeedback();
    setBusy(true);
    try {
      const { outcome, info } = await purchasePlan(target, { replacing: entitlement });
      if (outcome === 'pending') {
        Alert.alert(S.pending, S.changePendingMessage);
      } else if (outcome === 'purchased') {
        successFeedback();
        const timing: PlanChangeTiming = planChangeTiming(target, info?.ai ?? info?.plus ?? null);
        if (timing === 'now') Alert.alert(S.changedTitle(targetName), S.changedMessage(price));
        else Alert.alert(S.changeScheduledTitle(targetName), S.changeScheduledMessage(periodEnd, targetName, price));
      }
    } catch {
      Alert.alert(S.purchaseFailed, S.purchaseFailedBody);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={S.changePlan}>
      <View style={styles.planList}>
        <PlanCard pkg={current} test={test} saving={current.period === 'yearly' ? yearlySaving(target.price, current.price) : null} selected={false} current disabled onSelect={() => undefined} />
        <PlanCard pkg={target} test={test} saving={saving} selected disabled={busy} onSelect={() => undefined} />
      </View>
      <View style={styles.change}>
        <Button title={S.switchTo(targetName)} loading={busy} onPress={() => void change()} />
        <ThemedText type="caption" themeColor="textTertiary">
          {note}
        </ThemedText>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  sectionTitle: {
    paddingHorizontal: Spacing.two,
  },
  plans: {
    gap: Spacing.two,
  },
  planList: {
    gap: Spacing.three,
    // Room for the pill that overhangs the card's top edge.
    paddingTop: Spacing.two,
  },
  loading: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  plansError: {
    gap: Spacing.two,
  },
  inline: {
    alignSelf: 'flex-start',
  },
  notice: {
    gap: Spacing.two,
  },
  change: {
    gap: Spacing.two,
  },
  restore: {
    alignSelf: 'center',
    paddingVertical: Spacing.one,
  },
  link: {
    textDecorationLine: 'underline',
  },
  legal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  footer: {
    gap: Spacing.two,
  },
});
