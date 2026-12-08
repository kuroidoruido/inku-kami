import { PalItem } from '../pal/pal.ts';

/**
 * The home screen's PAL data, resolved by `palResolver` on the /home route (routes.ts)
 * before the route activates and handed to HomeComponent's `pal` input
 * (withComponentInputBinding).
 */
export interface PalData {
  /** READING items of the current PAL year's file. */
  reading: PalItem[];
  /** TO_READ items of the current PAL year's file. */
  toRead: PalItem[];
  /** `implicitTags.source` from config.json: the source value not worth displaying. */
  implicitSource: string | null;
}
