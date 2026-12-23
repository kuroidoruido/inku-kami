import type { MessageKey } from '../domain/i18n/translate.ts';
import type { ReadStatus } from '../domain/pal.ts';

/**
 * Message KEY of each PAL status's UI label, shared by the Home sections, the /pal view and
 * the move menu. The UI resolves the keys through the Translate service (pal-status labels are
 * displayed text; the domain manages only keys).
 */
export const STATUS_KEY: Record<ReadStatus, MessageKey> = {
  READ: 'pal.status.READ',
  ABANDONED: 'pal.status.ABANDONED',
  READING: 'pal.status.READING',
  TO_READ: 'pal.status.TO_READ',
};
