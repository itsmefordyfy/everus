/**
 * The Us tab and its settings pages, and the Connect (link) screens: show my code / scan theirs, "Connect with …?",
 * reconnect a new phone, unlink (explained first), backup and restore (`.everus` file), delete everything.
 */
export { UsTab } from './components/us-tab';
export { SettingsScreen } from './components/settings-screen';
export { LinkScreen, confirmHref, type LinkScreenProps, type LinkMode } from './components/link-screen';
export { ConfirmLinkScreen, type ConfirmLinkScreenProps } from './components/confirm-link-screen';
export { ProfileScreen, LOVE_LANGUAGES, type LoveLanguage } from './components/profile-screen';
export { CoupleScreen } from './components/couple-screen';
export { PartnerScreen } from './components/partner-screen';
export { UnlinkScreen } from './components/unlink-screen';
export { NotificationsScreen } from './components/notifications-screen';
export { BackupScreen } from './components/backup-screen';
export { DeleteScreen } from './components/delete-screen';
export { AppearanceScreen, PrivacyScreen, AboutScreen } from './components/info-screens';
export { usePeopleView, useCoupleProfile, useEarlierStory, useConnectionWatch, useSyncLine, type PeopleView, type SyncLine } from './hooks/use-us';
export { inviteProblemFor, type InviteProblem } from './lib/invite-problems';
export { ARCHIVE_PENDING_KEY, isArchivePending, markArchivePending } from './lib/link-memory';
export { exportBackup, pickBackupFile, restoreBackup } from './api/backup-file';
export { CloudBackupSync } from './components/cloud-backup-sync';
export { CloudAutoRestore } from './components/cloud-auto-restore';
export { startFresh, unlinkPartner, deleteEverythingOnPhone } from './api/reset-flows';

/**
 * Plus surfaces in the Us module, for the gating task (Task 11) to wire:
 * - `accents`: theme colors other than Rose (`ThemeSelector`'s `lockedAccents` / `onLockedAccentPress` on the Us tab
 *   and `/us/appearance`; the spec: all themes are Plus, Rose is free).
 * - `subscription_row`: the Us tab's Subscription row opens `/paywall` (shows the plan's status once it exists).
 * - `backup_file`: Export and Choose a backup file on Backup and export (`requirePlus('backup')`, the Plus pill).
 * Connecting, unlinking, automatic iCloud backup and delete everything are free for everyone; exporting and restoring a
 * backup FILE is Plus (`backup`).
 */
export const PLUS_SURFACES = ['accents', 'subscription_row', 'backup_file'] as const;
