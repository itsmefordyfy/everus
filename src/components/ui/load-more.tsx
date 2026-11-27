import { Button } from './button';
import { UI_STRINGS } from './strings';

export type LoadMoreProps = {
  /** Rows not drawn yet (`usePagedList().remaining`); nothing shows at 0. */
  remaining: number;
  onPress: () => void;
};

/**
 * The end of a paged list (`usePagedList`): the next page also arrives by itself as the reader scrolls near it; this
 * button is the visible, accessible way to ask (VoiceOver and Switch Control don't scroll to the end the same way).
 */
export function LoadMore({ remaining, onPress }: LoadMoreProps) {
  if (remaining <= 0) return null;
  return <Button title={UI_STRINGS.showMore(remaining)} variant="ghost" size="small" icon="chevron-down" onPress={onPress} />;
}
