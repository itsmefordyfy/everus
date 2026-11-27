import { CapsuleComposer } from '@/features/capsules';
import { PlusGate } from '@/features/subscription';

/** Making a time capsule: EverUs Plus (opening one on its day stays open to both). */
export default function NewCapsuleScreen() {
  return (
    <PlusGate feature="capsules">
      <CapsuleComposer />
    </PlusGate>
  );
}
