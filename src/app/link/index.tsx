import { useLocalSearchParams } from 'expo-router';

import { LinkScreen } from '@/features/us';

/** Connect: `?mode=code|scan`, `?kind=reconnect` (Us → Partner), `?from=onboarding`, `?newphone=1` (onboarding's "I'm on a new phone"), and the deep link `?invite=<code>`. */
export default function LinkRoute() {
  const { mode, kind, from, invite, newphone } = useLocalSearchParams<{ mode?: string; kind?: string; from?: string; invite?: string; newphone?: string }>();
  return <LinkScreen mode={mode === 'scan' ? 'scan' : 'code'} kind={kind === 'reconnect' ? 'reconnect' : 'link'} from={from} invite={invite} newPhone={newphone === '1'} />;
}
