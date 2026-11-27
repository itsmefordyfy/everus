import { CloudError, type CloudProvider } from './types';

/** Android and the web: no cloud provider yet, so backups there are files only (the file backup is Plus). */
export const cloudProvider: CloudProvider = {
  id: 'icloud',
  status: async () => 'unavailable',
  upload: async () => {
    throw new CloudError('unavailable');
  },
  list: async () => [],
  download: async () => {
    throw new CloudError('unavailable');
  },
  remove: async () => undefined,
};
