import type { PressableProps } from 'react-native';

import { Button } from './button';
import { HeaderControl } from './header-control';

export type HeaderButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
};

/**
 * A text button in a screen's native header (Save, Cancel). iOS 26 draws its own glass capsule around header items, so
 * there it's a plain text button; Android's header draws nothing, so there it's the app's small secondary button, with
 * room around it so the header doesn't clip it.
 */
export function HeaderButton({ title, ...rest }: HeaderButtonProps) {
  if (process.env.EXPO_OS === 'ios') return <Button title={title} variant="ghost" size="small" {...rest} />;
  return (
    <HeaderControl>
      <Button title={title} variant="secondary" size="small" {...rest} />
    </HeaderControl>
  );
}
