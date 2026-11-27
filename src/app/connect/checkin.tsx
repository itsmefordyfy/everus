import { CheckinScreen } from '@/features/connect';
import { PlusGate } from '@/features/subscription';

/** The weekly check-in: EverUs Plus. */
export default function CheckinRoute() {
  return (
    <PlusGate feature="checkins">
      <CheckinScreen />
    </PlusGate>
  );
}
