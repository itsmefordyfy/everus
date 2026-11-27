import { useLocalSearchParams } from 'expo-router';

import { SavingsEntryFormScreen } from '@/features/money';

/** Put money into (`?kind=deposit`) or take some out of (`?kind=withdrawal`) the account in `?account=`, or with `?edit=<id>` change or remove one entry. */
export default function SavingsEntryFormRoute() {
  const { account, kind, edit } = useLocalSearchParams<{ account: string; kind?: string; edit?: string }>();
  return <SavingsEntryFormScreen accountId={account} kind={kind === 'withdrawal' ? 'withdrawal' : 'deposit'} editId={edit || null} />;
}
