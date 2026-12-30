import { curateOrder, isCodeArt, isRetireQueued, type WallpaperEntry } from './utils';
import {
  diversifyTopDesktopPure,
  HOME_LEAD_CARDS,
  HOME_MAX_PER_DEVICE,
  HOME_MORE_URL,
  HOME_PAGE_SIZES,
  homeGalleryPure,
  screenBucketOf,
  type RankedCard,
} from './home-gallery-pure';

export {
  HOME_LEAD_CARDS,
  HOME_MAX_PER_DEVICE,
  HOME_MORE_URL,
  HOME_PAGE_SIZES,
  screenBucketOf,
  type RankedCard,
};

export function diversifyTopDesktop<T extends WallpaperEntry>(desktopCurated: T[]): T[] {
  return diversifyTopDesktopPure(desktopCurated, { isCodeArt, isRetireQueued });
}

/**
 * Homepage gallery split across 5 physical screen buckets (desktop 16:9, phone, ultrawide 21:9, dual 32:9, triple 48:9).
 * Both the homepage and /home-more/ call this in the same build, so Featured ranks match seamlessly.
 */
export function homeGallery<T extends WallpaperEntry>(all: T[]) {
  return homeGalleryPure(all, { isCodeArt, isRetireQueued, curate: curateOrder });
}
