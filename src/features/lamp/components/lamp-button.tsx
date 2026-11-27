import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { usePartner } from '@/features/notes';

import { useHeartWaiting } from '../hooks/use-heart-waiting';
import { LAMP_STRINGS } from '../strings';
import { HeartLamp } from './heart-lamp';

export type LampButtonProps = {
  /** Opens the lamp screen. */
  onPress: () => void;
  /** `dark` over the cover photo (Home's header), `theme` elsewhere. */
  appearance?: 'theme' | 'dark';
};

/** The lamp as a round button next to Home's bell (owner, 2026-11-24): the real lamp in miniature, dark until a heart is waiting, then it glows and beats. */
export function LampButton({ onPress, appearance = 'theme' }: LampButtonProps) {
  const partner = usePartner();
  const waiting = useHeartWaiting();
  return (
    <GlassIconButton
      appearance={appearance}
      glyph={<HeartLamp mood={waiting ? 'them' : 'dark'} size={32} />}
      accessibilityLabel={waiting ? LAMP_STRINGS.buttonWaiting(partner.name) : LAMP_STRINGS.button}
      onPress={onPress}
    />
  );
}
