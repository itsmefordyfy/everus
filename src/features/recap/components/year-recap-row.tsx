import { router, type Href } from 'expo-router';

import { ListRow } from '@/components/ui/list-row';
import { PlusBadge, useRequirePlus } from '@/features/subscription';
import { tapFeedback } from '@/lib/haptics';

import { RECAP_STRINGS } from '../strings';

/**
 * The Us tab's "Year in Love" row. EverUs Pro: Free sees the row with the Plus pill, and its tap opens the paywall for
 * this feature (never the recap).
 */
export function YearRecapRow() {
  const gate = useRequirePlus();
  const locked = gate.locked('year_recap');
  return (
    <ListRow
      icon="sparkles"
      title={RECAP_STRINGS.row.title}
      subtitle={RECAP_STRINGS.row.subtitle}
      trailing={locked ? <PlusBadge /> : undefined}
      onPress={() => {
        tapFeedback();
        gate.requirePlus('year_recap', () => router.push('/recap' as Href));
      }}
    />
  );
}
