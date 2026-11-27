import { YearRecapScreen } from '@/features/recap';
import { PlusGate } from '@/features/subscription';

/** Year in Love: a plain push from the Us tab. EverUs Pro; Free is sent to the paywall for it instead. */
export default function RecapRoute() {
  return (
    <PlusGate feature="year_recap">
      <YearRecapScreen />
    </PlusGate>
  );
}
