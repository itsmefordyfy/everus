import { router, type Href } from 'expo-router';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

import type { CompanionAccess } from '../lib/access';
import { companionStrings as strings } from '../strings';

export type CompanionUnavailableProps = {
  /** Why Evy can't help right now (`limit`: today's fair use is used). */
  reason: Exclude<CompanionAccess, 'ready'> | 'limit' | 'free_limit';
  /** Smaller, inside a chat, under the conversation. */
  compact?: boolean;
};

/** A calm state for each reason Ask Evy can't be used, with the one step that changes it. */
export function CompanionUnavailable({ reason, compact = false }: CompanionUnavailableProps) {
  const s = strings.states;
  const size = compact ? 96 : 140;
  switch (reason) {
    case 'not_configured':
      return <EmptyState illustration={<Evy pose="sleepy" size={size} />} title={s.notConfiguredTitle} message={s.notConfiguredMessage} />;
    case 'not_linked':
      return (
        <EmptyState
          illustration={<Evy pose="hero" size={size} />}
          title={s.notLinkedTitle}
          message={s.notLinkedMessage}
          action={<Button title={s.connect} icon="qr-code" onPress={() => router.push('/link' as Href)} />}
        />
      );
    case 'no_plan':
      return (
        <EmptyState
          illustration={<Evy pose="cheerful" size={size} />}
          title={s.noPlanTitle}
          message={s.noPlanMessage}
          action={<Button title={s.seePlans} icon="sparkles" onPress={() => router.push('/paywall?reason=ai' as Href)} />}
        />
      );
    case 'free_limit':
      return (
        <EmptyState
          illustration={<Evy pose="thinking" size={size} />}
          title={s.freeLimitTitle}
          message={s.freeLimitMessage}
          action={<Button title={s.seePlans} icon="lock" onPress={() => router.push('/paywall?reason=ai' as Href)} />}
        />
      );
    case 'limit':
      return <EmptyState illustration={<Evy pose="sleepy" size={size} />} title={s.limitTitle} message={s.limitMessage} />;
  }
}
