import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useRequirePlus } from '@/features/subscription';

import { MONEY_STRINGS } from '../strings';

export type LimitReachedProps = { title: string; message: string };

/** Free's room for a budget or a savings account is used (a link or an old tab got here): says so, with the way to Pro. */
export function LimitReached({ title, message }: LimitReachedProps) {
  const gate = useRequirePlus();
  return <EmptyState illustration={<Evy pose="thinking" size={130} />} title={title} message={message} action={<Button title={MONEY_STRINGS.limit.see} icon="lock" onPress={() => gate.requirePlus('money')} />} />;
}
