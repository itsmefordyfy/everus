/**
 * Where automatic backups go: the phone's own cloud. iCloud on iPhone (a private container only EverUs can see, which
 * follows the person's Apple Account to a new phone). Android has no cloud provider yet (Google Drive needs an OAuth
 * client the owner hasn't set up), so it reports `unavailable` and the backup file is its way.
 */
export type CloudProviderId = 'icloud';

/**
 * `available`: ready to back up. `signed_out`: no Apple Account, or iCloud Drive is off (for everything or for EverUs).
 * `unavailable`: this phone or build can't (no iCloud container, Android, the web).
 */
export type CloudStatus = 'available' | 'signed_out' | 'unavailable';

/** `queued`: handed to iCloud, which hasn't uploaded it yet (offline, or slow): not a success until it has. */
export type CloudErrorCode = Exclude<CloudStatus, 'available'> | 'full' | 'timeout' | 'failed' | 'queued';

export class CloudError extends Error {
  constructor(readonly code: CloudErrorCode) {
    super(code);
    this.name = 'CloudError';
  }
}

/** A backup stored in the cloud. */
export type CloudBackupEntry = { id: string; name: string; modified: string; size: number };

export type CloudProvider = {
  id: CloudProviderId;
  status(): Promise<CloudStatus>;
  upload(fileUri: string, name: string): Promise<void>;
  /** Newest first. */
  list(): Promise<CloudBackupEntry[]>;
  download(entry: CloudBackupEntry, destinationUri: string): Promise<void>;
  remove(entry: CloudBackupEntry): Promise<void>;
  /** Copies one kept file (a photo, video or voice note) into the cloud under `relativePath` (inside its Media folder). */
  uploadMedia?(fileUri: string, relativePath: string): Promise<void>;
  /** Brings one of those files back to `destinationUri`; throws when it isn't there or doesn't arrive in time. */
  downloadMedia?(relativePath: string, destinationUri: string, timeoutSeconds: number): Promise<void>;
  /**
   * Whether an uploaded backup has really reached the cloud: iCloud copies the file into its container and uploads it
   * later, and with the person's iCloud storage full it never goes up, so a copy on the phone is not a success.
   */
  confirmUpload?(name: string): Promise<'uploaded' | 'uploading' | 'full' | 'failed'>;
  /** Calls `onChange` when a backup may have arrived in the cloud (iCloud's live query), so a new phone restores at once. Returns a stop function. */
  watch?(onChange: () => void): () => void;
};
