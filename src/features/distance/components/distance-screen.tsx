import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { FormSection } from '@/components/ui/form-section';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import { useDiscardGuard } from '@/features/notes';
import { LockedRow, useRequirePlus } from '@/features/subscription';
import { todayISO } from '@/lib/calendar';

import { saveDistance } from '../api/distance';
import { useDistance, type DistanceView } from '../hooks/use-distance';
import { useVisitPlans } from '../hooks/use-visit-plans';
import { deviceTimeZone } from '../lib/zones';
import { distanceRoutes } from '../routes';
import { DISTANCE_STRINGS } from '../strings';

const S = DISTANCE_STRINGS.screen;
const P = DISTANCE_STRINGS.planner;

/** Us → Long distance: the "We're apart" switch, the two days, and where each of you is. */
export function DistanceScreen() {
  const distance = useDistance();
  const header = <Stack.Screen options={{ title: S.title }} />;
  if (distance.loading)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (distance.error)
    return (
      <>
        {header}
        <ErrorState onRetry={distance.refetch} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  return (
    <>
      {header}
      <DistanceForm distance={distance} />
    </>
  );
}

function DistanceForm({ distance }: { distance: DistanceView }) {
  const [apart, setApart] = useState(distance.apart);
  const [since, setSince] = useState<string | null>(distance.apartSince);
  const [visit, setVisit] = useState<string | null>(distance.nextVisit);
  const [note, setNote] = useState(distance.note ?? '');
  const [city, setCity] = useState(distance.me.city ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const zone = deviceTimeZone();
  const router = useRouter();
  const gate = useRequirePlus();
  const plans = useVisitPlans();
  const planCount = plans.data?.length ?? 0;

  const dirty = apart !== distance.apart || since !== distance.apartSince || visit !== distance.nextVisit || note !== (distance.note ?? '') || city !== (distance.me.city ?? '');
  const guard = useDiscardGuard(dirty && !saving, DISTANCE_STRINGS.dirty);

  const save = async () => {
    setProblem(null);
    setSaved(false);
    setSaving(true);
    try {
      await saveDistance({ apart, apartSince: since, nextVisit: visit, nextVisitNote: note }, { city, timeZone: apart ? zone : null });
      setSaved(true);
    } catch {
      setProblem(S.saveFailed);
    }
    setSaving(false);
  };

  const partner = distance.partner;
  const partnerPlace = [partner.city, partner.zone?.replace(/_/g, ' ')].filter(Boolean).join(' · ');
  return (
    <Screen footer={<Button title={S.save} loading={saving} onPress={() => void save()} />}>
      <View style={styles.form}>
        {problem && <Notice tone="danger" message={problem} />}
        {saved && !dirty && <Notice tone="success" message={S.saved} />}
        <Card style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <ThemedText type="cardTitle" style={styles.toggleTitle}>
              {S.toggle}
            </ThemedText>
            <Toggle value={apart} onValueChange={setApart} accessibilityLabel={S.toggle} />
          </View>
          <ThemedText type="secondary" themeColor="textSecondary">
            {S.toggleHint}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {S.sharedNote}
          </ThemedText>
        </Card>

        {apart && (
          <>
            <FormSection title={S.group}>
              <DateField label={S.lastTogether} placeholder={S.lastTogetherPlaceholder} hint={S.lastTogetherHint} value={since} onChange={setSince} maximumDate={todayISO()} />
              <DateField label={S.nextTime} placeholder={S.nextTimePlaceholder} clearLabel={S.clearDate} value={visit} onChange={setVisit} />
              <TextField label={S.note} hint={S.noteHint} value={note} onChangeText={setNote} maxLength={80} />
            </FormSection>

            <SettingsGroup title={S.plannerGroup}>
              {gate.locked('visit_planner') && planCount === 0 ? (
                <LockedRow title={P.rowTitle} subtitle={P.rowLocked} onPress={() => gate.requirePlus('visit_planner')} />
              ) : (
                <ListRow icon="plane" title={P.rowTitle} subtitle={planCount > 0 ? P.rowCount(planCount) : P.rowEmpty} onPress={() => router.push(distanceRoutes.planner)} />
              )}
            </SettingsGroup>

            <FormSection title={S.placeGroup} footer={zone ? S.zone(zone) : S.zoneUnknown}>
              <TextField label={S.city} hint={S.cityHint} value={city} onChangeText={setCity} autoCapitalize="words" maxLength={60} />
            </FormSection>

            <FormSection title={S.partnerGroup}>
              <ThemedText type="secondary" themeColor="textSecondary">
                {!distance.linked ? S.partnerSolo : partner.zone ? S.partnerPlace(partner.name, partnerPlace) : S.partnerNoZone(partner.name)}
              </ThemedText>
            </FormSection>
          </>
        )}
      </View>
      {guard}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  toggleCard: {
    gap: Spacing.two,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  toggleTitle: {
    flex: 1,
  },
});
