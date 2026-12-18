import { File } from 'expo-file-system';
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

/**
 * Size of a local file in bytes, or -1 if it cannot be read.
 * fetch(file://).blob() reports 0 bytes on Android (seen on HONOR REA-AN00, Expo Go SDK 58,
 * 2026-12-18), so read the size from the file system first.
 */
export async function fileSize(uri: string): Promise<number> {
  try {
    const size = new File(uri).size;
    if (size > 0) return size;
  } catch {
    // fall through
  }
  try {
    const size = (await (await fetch(uri)).blob()).size;
    return size > 0 ? size : -1;
  } catch {
    return -1;
  }
}
