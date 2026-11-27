import { HeaderIconButton, type HeaderIconButtonProps } from '@/components/header-icon-button';

/**
 * Stack options that put one round action at the header's end (Write, Add). As `headerCloseOptions` does for the X:
 * iOS gets a custom item with the system's shared glass hidden (the button brings its own circle), Android a plain slot.
 */
export function headerActionOptions(props: HeaderIconButtonProps) {
  const button = <HeaderIconButton {...props} />;
  if (process.env.EXPO_OS === 'ios') return { unstable_headerRightItems: () => [{ type: 'custom' as const, element: button, hidesSharedBackground: true }] };
  return { headerRight: () => button };
}
