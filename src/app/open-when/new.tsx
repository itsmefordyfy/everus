import { OpenWhenComposer } from '@/features/capsules';
import { PlusGate } from '@/features/subscription';

/** Writing an Open-When letter: EverUs Plus (reading and opening the ones written stays open to both). */
export default function NewOpenWhenScreen() {
  return (
    <PlusGate feature="open_when">
      <OpenWhenComposer />
    </PlusGate>
  );
}
