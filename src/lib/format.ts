const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** ISO 시각 → 한국 시간 기준 "2026.12.18" */
export function formatDate(iso: string): string {
  const p = Object.fromEntries(parts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}.${p.month}.${p.day}`;
}

/** 바이트 → "4.9MB" */
export function formatSize(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)}MB`;
}
