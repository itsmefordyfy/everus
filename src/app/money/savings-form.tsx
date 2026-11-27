import { useLocalSearchParams } from 'expo-router';

import { SavingsFormScreen } from '@/features/money';

/** New savings account or, with `?edit=<id>`, edit one. */
export default function SavingsFormRoute() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  return <SavingsFormScreen editId={edit || null} />;
}
