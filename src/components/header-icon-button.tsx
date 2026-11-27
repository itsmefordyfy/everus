import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { HeaderControl } from '@/components/ui/header-control';
import type { IconName } from '@/components/ui/icon';
import type { ThemeColor } from '@/constants/theme';

export type HeaderIconButtonProps = {
  icon: IconName;
  accessibilityLabel: string;
  color?: ThemeColor;
  /** A solid circle in this color with a white glyph (an add button), instead of glass with a colored glyph. */
  tint?: ThemeColor;
  /** Nudges the glyph sideways for one that doesn't sit centered in its own box. */
  iconOffsetX?: number;
  onPress: () => void;
};

/**
 * An icon action in a native stack header: the app's one round floating button (GlassIconButton), the same as the back
 * button. On iOS 26 place it with the system's shared glass hidden (`hidesSharedBackground`), so there's one circle,
 * not glass inside glass.
 */
export function HeaderIconButton({ icon, accessibilityLabel, color = 'text', tint, iconOffsetX, onPress }: HeaderIconButtonProps) {
  return (
    <HeaderControl>
      <GlassIconButton icon={icon} color={color} tint={tint} iconOffsetX={iconOffsetX} accessibilityLabel={accessibilityLabel} onPress={onPress} />
    </HeaderControl>
  );
}
