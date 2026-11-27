import type { CaptionHelperSlot } from '@/features/story';

import { EvyDraftHelper } from './evy-draft-helper';

/**
 * Evy's help with a memory's caption, handed to the memory form by its route (Story can't import Evy: her feature reads the
 * story). It sends only what is on the form (title, day, place) and the words typed to her; no photo, no other memory.
 */
export const memoryCaptionHelper: CaptionHelperSlot = ({ facts, body, onChangeBody }) => (
  <EvyDraftHelper
    what="a short caption for a photo memory"
    facts={facts}
    partnerName={null}
    body={body}
    onChangeBody={onChangeBody}
    copy={{ title: 'Need a caption?', subtitle: 'Evy can write a few from the title and where it happened.', hintPlaceholder: 'What made this moment special?' }}
  />
);
