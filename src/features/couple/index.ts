/**
 * Couple linking and sync: the public API other features use. Mount `<CoupleSync />` once (root
 * layout). Everything else works the same whether the phone is solo or linked: features write rows
 * with `writeRow` and the sync takes care of the rest.
 */
export { CoupleSync, type CoupleSyncProps } from './components/couple-sync';
export { MediaImage, type MediaImageProps } from './components/media-image';
export { useCouple, useMyMemberId, useSyncStatus, useConflicts, useLocalMedia, type CoupleView, type SyncStatusView } from './hooks/use-couple';
export { createInvite, previewInvite, acceptInvite, refreshCoupleState, unlink, deleteEverything, type Invite, type LinkResult } from './api/linking';
export { CoupleError, isCoupleError, type CoupleErrorCode, type InviteKind, type InvitePreview } from './api/protocol';
export { buildInviteUrl, parseInviteCode, isInviteCode, msUntilRenewal } from './lib/codes';
export { listConflicts, countConflicts, resolveConflict, type SyncConflict } from './lib/conflicts';
export { readCoupleState } from './lib/couple-store';
export type { CoupleState, CoupleStatus, Partner } from './lib/state';
export { requestSync } from './sync/status';
export { useAnsweredByPartner } from './hooks/use-answered-by-partner';
export { refreshAnsweredGates } from './api/answered-gates';
export { ensureLocalMedia } from './sync/media';
