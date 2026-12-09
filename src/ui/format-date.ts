/** "yyyy-MM-dd HH:mm", local time, zero-padded — the commit dates of /settings and /debug. */
export function formatDateTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * "dd/MM/yyyy" from an ISO "yyyy-MM-dd" date (the PAL frontmatter's startOfYear/endOfYear),
 * for the year bounds of /pal. An unparseable input is returned unchanged.
 */
export function formatDateDMY(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}
