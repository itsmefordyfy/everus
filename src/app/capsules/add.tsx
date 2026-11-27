import { useLocalSearchParams } from 'expo-router';

import { CapsuleAddItems } from '@/features/capsules';
import { PlusGate } from '@/features/subscription';

/** Adding to a capsule: EverUs Plus. */
export default function AddToCapsuleScreen() {
  const { capsule } = useLocalSearchParams<{ capsule: string }>();
  return (
    <PlusGate feature="capsules">
      <CapsuleAddItems capsuleId={capsule} />
    </PlusGate>
  );
}
