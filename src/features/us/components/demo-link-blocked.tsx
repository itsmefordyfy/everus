import { router, Stack } from 'expo-router';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { tapFeedback } from '@/lib/haptics';
import { useAppDispatch } from '@/store/hooks';
import { demoChanged } from '@/store/settings-slice';

import { US_STRINGS } from '../strings';

/**
 * Connecting while demo data is on would link this phone's real identity while the sample database is open, so the
 * Connect screens stop here and offer to leave demo first.
 */
export function DemoLinkBlocked() {
  const dispatch = useAppDispatch();
  const S = US_STRINGS.settings;
  return (
    <>
      <Stack.Screen options={{ title: US_STRINGS.link.title }} />
      <Screen>
        <EmptyState
          illustration={<Evy pose="thinking" size={140} />}
          title={S.demoLinkTitle}
          message={S.demoLinkMessage}
          action={
            <Button
              title={S.demoTurnOff}
              onPress={() => {
                tapFeedback();
                dispatch(demoChanged(false));
                router.replace('/');
              }}
            />
          }
        />
      </Screen>
    </>
  );
}
