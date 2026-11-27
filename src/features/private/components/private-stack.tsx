import { Stack, router, useNavigation, type Href } from 'expo-router';
import { useLayoutEffect } from 'react';

import { HeaderBackButton } from '@/components/header-back-button';
import { HeaderIconButton } from '@/components/header-icon-button';
import { IconButton } from '@/components/ui/icon-button';
import { IconSize } from '@/constants/theme';
import { useStackHeaderOptions } from '@/hooks/use-stack-header-options';

import { PrivateLockProvider } from '../hooks/private-lock';
import { PRIVATE_STRINGS } from '../strings';
import { PrivateGate } from './private-gate';

const S = PRIVATE_STRINGS;
const WRITE_ROUTE: Href = { pathname: '/private/new', params: { kind: 'entry' } };

/**
 * The private space's own stack (`app/private/_layout.tsx`): its pages are pushed inside it, never presented over it,
 * so the lock cover hides all of them. The root stack's header for the space is hidden from here, so the space's own
 * header is the only one; the lead may also register `private` with `headerShown: false` in the root layout.
 */
export function PrivateStack() {
  const parent = useNavigation();
  const headerOptions = useStackHeaderOptions();

  useLayoutEffect(() => {
    parent.setOptions({ headerShown: false });
  }, [parent]);

  const leave = () => {
    if (parent.canGoBack()) parent.goBack();
    else router.replace('/');
  };

  // The space's first page has nothing to go back to inside its own stack, so it gets the way out explicitly.
  const homeOptions =
    process.env.EXPO_OS === 'ios'
      ? {
          headerTitle: '',
          title: S.headerTitle,
          unstable_headerLeftItems: () => [{ type: 'custom' as const, element: <HeaderBackButton />, hidesSharedBackground: true }],
          unstable_headerRightItems: () => [{ type: 'custom' as const, element: <HeaderIconButton icon="plus" tint="primary" accessibilityLabel={S.newEntry} onPress={() => router.push(WRITE_ROUTE)} />, hidesSharedBackground: true }],
        }
      : {
          headerTitle: '',
          title: S.headerTitle,
          headerLeft: () => <IconButton icon="arrow-left" background="none" color="text" iconSize={IconSize.large} accessibilityLabel={S.back} onPress={leave} />,
          headerRight: () => <IconButton icon="plus" background="primary" color="onPrimary" iconSize={IconSize.medium} accessibilityLabel={S.newEntry} onPress={() => router.push(WRITE_ROUTE)} />,
        };

  return (
    <PrivateLockProvider>
      <PrivateGate onLeave={leave}>
        <Stack screenOptions={headerOptions}>
          <Stack.Screen name="index" options={homeOptions} />
          <Stack.Screen name="new" />
          <Stack.Screen name="[id]" />
        </Stack>
      </PrivateGate>
    </PrivateLockProvider>
  );
}
