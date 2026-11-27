import { useLocalSearchParams } from 'expo-router';

import { isPlanKind, PlanFormScreen } from '@/features/plans';

/** New plan (`?kind=` the collection, `?date=` a day from the calendar) or, with `?edit=<id>`, edit one. */
export default function NewPlanRoute() {
  const { kind, edit, date } = useLocalSearchParams<{ kind?: string; edit?: string; date?: string }>();
  return <PlanFormScreen kind={isPlanKind(kind) ? kind : 'date_idea'} editId={edit || null} day={date || null} />;
}
