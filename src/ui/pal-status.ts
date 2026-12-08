import type { ReadStatus } from '../domain/pal.ts';

/** French UI label of each PAL status, shared by the Home sections, the /pal view and the move menu. */
export const STATUS_LABEL: Record<ReadStatus, string> = {
  READ: 'Finis',
  ABANDONED: 'Abandonnés',
  READING: 'En cours',
  TO_READ: 'À lire',
};
