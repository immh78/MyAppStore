const COLORS: [background: string, text: string][] = [
  ['#123B2E', '#F2F6F3'],
  ['#C9DDF2', '#12211C'],
  ['#F3DDA6', '#12211C'],
  ['#E3D3EC', '#12211C'],
  ['#C8E3D3', '#12211C'],
  ['#F2CFC4', '#12211C'],
  ['#CFE3E8', '#12211C'],
  ['#D8D6EE', '#12211C'],
];

/** 아이콘이 없을 때 쓰는 기본 아이콘. 색은 slug로 정해 항상 같게 유지한다. */
export function fallbackIcon(slug: string, name: string) {
  let hash = 0;
  for (const c of slug) hash = (hash * 31 + c.codePointAt(0)!) >>> 0;
  const [background, color] = COLORS[hash % COLORS.length];
  return { letter: ([...name.trim()][0] ?? '?').toUpperCase(), background, color };
}
