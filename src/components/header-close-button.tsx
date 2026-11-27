import { HeaderIconButton } from '@/components/header-icon-button';
import { UI_STRINGS } from '@/components/ui/strings';

export type HeaderCloseButtonProps = {
  onPress: () => void;
  /** What it does, for screen readers: Close by default, Cancel for a form that discards its edits. */
  accessibilityLabel?: string;
};

/** The X that closes a sheet: the app's one round button, the same as the back button. */
export function HeaderCloseButton({ onPress, accessibilityLabel = UI_STRINGS.close }: HeaderCloseButtonProps) {
  return <HeaderIconButton icon="x" accessibilityLabel={accessibilityLabel} onPress={onPress} />;
}

/**
 * Screen options that put the close button in a sheet's header. iOS gets it as a custom item with the system's shared
 * glass hidden, so the one circle is the button's own (a plain `headerRight` gets wrapped in a capsule wider than tall,
 * which made the X an oval in Bubblie); Android's header draws nothing, so a plain header slot is enough.
 */
export function headerCloseOptions(props: HeaderCloseButtonProps, side: 'left' | 'right' = 'left') {
  const button = <HeaderCloseButton {...props} />;
  if (process.env.EXPO_OS === 'ios') {
    const items = () => [{ type: 'custom' as const, element: button, hidesSharedBackground: true }];
    return side === 'left' ? { unstable_headerLeftItems: items } : { unstable_headerRightItems: items };
  }
  return side === 'left' ? { headerLeft: () => button } : { headerRight: () => button };
}
