import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Pictures go in about 1000 px wide: sharp on a printed page, small enough to keep the PDF light. */
const IMAGE_WIDTH = 1000;
const IMAGE_QUALITY = 0.72;

/** A kept file as a small base64 JPEG data URI for a printed page, or null when it isn't on this phone or can't be read. */
export async function imageDataUri(fileUri: string | null): Promise<string | null> {
  if (!fileUri) return null;
  try {
    const context = ImageManipulator.manipulate(fileUri);
    let image = await context.renderAsync();
    if (image.width > IMAGE_WIDTH) {
      context.resize({ width: IMAGE_WIDTH, height: null });
      image = await context.renderAsync();
    }
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: IMAGE_QUALITY, base64: true });
    return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : null;
  } catch {
    return null;
  }
}
