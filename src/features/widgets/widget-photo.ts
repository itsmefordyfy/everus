import { requireOptionalNativeModule } from 'expo';
import { Directory, File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Wide enough for a large widget at 3x without filling the widget's small memory budget. */
const WIDTH = 900;
const PREFIX = 'cover-';

/** The folder the widgets can read (expo-widgets' `widgetsDirectory`: the App Group on iOS), or null on a build without it. */
function widgetsFolder(): string | null {
  const module = requireOptionalNativeModule<{ widgetsDirectory?: string | null }>('ExpoWidgets');
  const folder = module?.widgetsDirectory;
  return folder ? folder : null;
}

const made = new Map<string, string>();
/** One copy per photo at a time: the four widgets ask together, and parallel copies collided on the same file name. */
const inFlight = new Map<string, Promise<string | null>>();

/**
 * A widget runs in its own process (iOS) and reads only the shared folder, so the couple's cover photo is
 * copied there small, once per photo: a new photo gets a new file name, so WidgetKit never shows a stale one,
 * and older copies are removed. Null when there's no photo, no folder, or the photo can't be read.
 */
export function widgetPhoto(uri: string | null): Promise<string | null> {
  const folder = widgetsFolder();
  if (!uri || !folder) return Promise.resolve(null);
  const known = made.get(uri);
  if (known && new File(known).exists) return Promise.resolve(known);
  const running = inFlight.get(uri);
  if (running) return running;
  const job = copyToWidgets(uri, folder).finally(() => inFlight.delete(uri));
  inFlight.set(uri, job);
  return job;
}

async function copyToWidgets(uri: string, folder: string): Promise<string | null> {
  const name = (uri.split('/').pop() ?? 'photo').replace(/\.[^.]*$/, '').replace(/[^\w-]/g, '').slice(0, 80) || 'photo';
  const directory = new Directory(folder);
  const target = new File(directory, `${PREFIX}${name}.jpg`);
  try {
    if (!target.exists) {
      const image = await ImageManipulator.manipulate(uri).resize({ width: WIDTH, height: null }).renderAsync();
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      new File(saved.uri).move(target, { overwrite: true });
    }
    for (const entry of directory.list()) {
      if (entry instanceof File && entry.name.startsWith(PREFIX) && entry.uri !== target.uri) entry.delete();
    }
    made.set(uri, target.uri);
    return target.uri;
  } catch {
    // A photo that can't be read (deleted, not downloaded) leaves the widget's own placeholder.
    return null;
  }
}
