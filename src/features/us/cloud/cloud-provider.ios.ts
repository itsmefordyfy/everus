import { iCloudBackup } from '@/modules/icloud-backup';

import { uriToPath } from '../lib/cloud-backup';
import { CloudError, type CloudErrorCode, type CloudProvider, type CloudStatus } from './types';

const DOWNLOAD_TIMEOUT_SECONDS = 120;

/** The module's reasons (signed_out, unavailable, full, timeout, failed) as the app's codes. */
function rethrow(error: unknown): never {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : '';
  const known: CloudErrorCode[] = ['signed_out', 'unavailable', 'full', 'timeout', 'failed'];
  throw new CloudError(known.find((candidate) => code.endsWith(candidate)) ?? 'failed');
}

/**
 * iCloud (modules/icloud-backup): backups are files in the app's iCloud container, uploaded and downloaded by iCloud
 * Drive itself. No sign-in in the app: the phone's Apple Account is used, and the person turns iCloud Drive on for
 * EverUs in Settings if it's off.
 */
export const cloudProvider: CloudProvider = {
  id: 'icloud',
  async status(): Promise<CloudStatus> {
    if (!iCloudBackup) return 'unavailable';
    try {
      return await iCloudBackup.statusAsync();
    } catch {
      return 'unavailable';
    }
  },
  async upload(fileUri, name) {
    if (!iCloudBackup) throw new CloudError('unavailable');
    await iCloudBackup.uploadAsync(uriToPath(fileUri), name).catch(rethrow);
  },
  async list() {
    if (!iCloudBackup) throw new CloudError('unavailable');
    const files = await iCloudBackup.listAsync().catch(rethrow);
    return files.map((file) => ({ id: file.name, name: file.name, modified: new Date(file.modified).toISOString(), size: file.size }));
  },
  async download(entry, destinationUri) {
    if (!iCloudBackup) throw new CloudError('unavailable');
    await iCloudBackup.downloadAsync(entry.name, uriToPath(destinationUri), DOWNLOAD_TIMEOUT_SECONDS).catch(rethrow);
  },
  async remove(entry) {
    await iCloudBackup?.deleteAsync(entry.name).catch(() => undefined);
  },
  async uploadMedia(fileUri, relativePath) {
    if (!iCloudBackup?.uploadMediaAsync) throw new CloudError('unavailable');
    await iCloudBackup.uploadMediaAsync(uriToPath(fileUri), relativePath).catch(rethrow);
  },
  async downloadMedia(relativePath, destinationUri, timeoutSeconds) {
    if (!iCloudBackup?.downloadMediaAsync) throw new CloudError('unavailable');
    await iCloudBackup.downloadMediaAsync(relativePath, uriToPath(destinationUri), timeoutSeconds).catch(rethrow);
  },
  async confirmUpload(name) {
    if (!iCloudBackup) return 'failed';
    const status = await iCloudBackup.uploadStatusAsync(name).catch(() => 'error' as const);
    return status === 'uploaded' || status === 'uploading' || status === 'full' ? status : 'failed';
  },
  watch(onChange) {
    const module = iCloudBackup;
    if (!module?.startWatching) return () => undefined;
    const subscription = module.addListener('onBackupsChanged', onChange);
    module.startWatching();
    return () => {
      subscription.remove();
      module.stopWatching();
    };
  },
};
