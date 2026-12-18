import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Client-side compression before upload (FR-F5-02, PoC-3 target < 1 MB).
 * Resize the long side to at most 1024 px and save as JPEG at 0.7 quality.
 */
export async function compressPhoto(uri: string, width: number, height: number): Promise<{ uri: string; bytes: number; width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > 1024) {
    ctx.resize(width >= height ? { width: 1024, height: null } : { width: null, height: 1024 });
  }
  const rendered = await ctx.renderAsync();
  const out = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return { uri: out.uri, bytes: await fileSize(out.uri), width: out.width, height: out.height };
}

export async function fileSize(uri: string): Promise<number> {
  try {
    const blob = await (await fetch(uri)).blob();
    return blob.size;
  } catch {
    return -1;
  }
}
