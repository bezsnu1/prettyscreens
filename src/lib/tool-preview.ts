/**
 * Tools open with the 1600 px preview of a wallpaper (about 0.2 MB) instead of its full download
 * (often 2 MB and more), so the picture shows up sooner and a short visit costs little data.
 */
export interface FileSized {
  width: number;
  height: number;
  /** Size of the download, set in the search index only when it differs from the picture itself. */
  dlSize?: [number, number];
}

export const previewUrl = (thumb: string): string => thumb.replace(/thumb\.webp$/, 'preview.webp');

/** Pixel size of the file a visitor would download. */
export const fileSize = (item: FileSized): { width: number; height: number } =>
  item.dlSize ? { width: item.dlSize[0], height: item.dlSize[1] } : { width: item.width, height: item.height };

/**
 * The preview always shows the whole picture, but some downloads are a crop of it. A tool that
 * positions or crops the download may only stand in the preview when both have the same shape.
 */
export function previewShowsWholeFile(item: FileSized): boolean {
  const file = fileSize(item);
  return Math.abs(file.width * item.height - file.height * item.width) <= 0.005 * file.height * item.width;
}

/** Sizes for a tool's built-in samples, in the same form as the search index. */
export function sampleSizes(data: {
  width: number;
  height: number;
  downloads: readonly { width: number; height: number }[];
}): FileSized {
  const file = [...data.downloads].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const same = !file || (file.width === data.width && file.height === data.height);
  return { width: data.width, height: data.height, ...(same ? {} : { dlSize: [file.width, file.height] as [number, number] }) };
}
