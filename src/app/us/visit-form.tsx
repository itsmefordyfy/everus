import { useLocalSearchParams } from 'expo-router';

import { VisitPlanFormScreen } from '@/features/distance';

/** Plan a visit or, with `?edit=<id>`, edit one; `?start=<day>` suggests the first day. */
export default function VisitFormRoute() {
  const { edit, start } = useLocalSearchParams<{ edit?: string; start?: string }>();
  return <VisitPlanFormScreen editId={edit || null} start={start || null} />;
}
