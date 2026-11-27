import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { NOTE_ROUTES, useDiscardGuard, useNow, usePartner } from '@/features/notes';
import { notifyPartner } from '@/features/notify';
import { successFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';

import { addToCapsule } from '../api/capsules';
import { EMPTY_ITEMS, itemCount, keepItems, type ItemsDraft } from '../api/keep';
import { useCapsule } from '../hooks/use-capsules';
import { capsuleLock } from '../lib/capsule-state';
import { CAPSULE_STRINGS } from '../strings';
import { ItemsEditor } from './items-editor';

export type CapsuleAddItemsProps = { capsuleId: string };

const S = CAPSULE_STRINGS.capsules;
const A = S.addItem;

/** Adding to a locked capsule: either of us may, and what's added stays hidden from the other until it opens. */
export function CapsuleAddItems({ capsuleId }: CapsuleAddItemsProps) {
  const partner = usePartner();
  const now = useNow();
  const query = useCapsule(capsuleId);
  const [formId] = useState(newId);
  const [items, setItems] = useState<ItemsDraft>(EMPTY_ITEMS);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const count = itemCount(items);
  const guard = useDiscardGuard(!saved && count > 0, { title: S.discardTitle, message: S.discardMessage, discard: S.discard, keep: S.keep });

  useEffect(() => {
    if (!saved) return;
    if (router.canGoBack()) router.back();
    else router.replace(NOTE_ROUTES.capsule(capsuleId));
  }, [saved, capsuleId]);

  const options = <Stack.Screen options={{ title: A.title }} />;
  if (query.isPending) {
    return (
      <>
        {options}
        <LoadingState />
      </>
    );
  }
  if (query.error) {
    return (
      <>
        {options}
        <ErrorState message={CAPSULE_STRINGS.loadError} onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }
  const capsule = query.data?.capsule;
  if (!capsule || capsule.kind !== 'capsule') {
    return (
      <>
        {options}
        <NotFoundState icon="hourglass" title={S.notFound.title} message={S.notFound.message} />
      </>
    );
  }
  const locked = capsuleLock(capsule, query.data?.opens ?? [], partner.me, now) === 'locked';

  const save = async () => {
    if (saving || recording || !locked) return;
    if (count === 0) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const kept = await keepItems(items);
      await addToCapsule(capsule, formId, kept, partner.me);
      void notifyPartner('capsule', { url: `/capsules/${capsule.id}` });
      successFeedback();
      setSaved(true);
    } catch {
      setSaveError(A.errors.save);
      setSaving(false);
    }
  };

  return (
    <>
      {options}
      <Screen footer={locked ? <Button title={A.seal} icon="lock" loading={saving} disabled={recording} onPress={() => void save()} /> : undefined}>
        <ThemedText type="title">{capsule.title}</ThemedText>
        {locked ? (
          <ItemsEditor
            title={S.compose.inside}
            footer={S.compose.insideHint(partner.name)}
            letterLabel={A.letterLabel}
            letterPlaceholder={A.letterPlaceholder}
            value={items}
            onChange={setItems}
            onRecordingChange={setRecording}
            error={showErrors && count === 0 ? A.errors.empty : null}
          />
        ) : (
          <Notice tone="info" message={A.locked} />
        )}
        {saveError && <Notice tone="danger" message={saveError} />}
      </Screen>
      {guard}
    </>
  );
}
