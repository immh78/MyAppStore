import { fallbackIcon } from '../../lib/icon';

export const messageOf = (e: unknown) =>
  e instanceof TypeError ? 'GitHub에 연결하지 못했습니다. 인터넷 연결을 확인하세요.' : e instanceof Error ? e.message : '알 수 없는 오류입니다.';

const PATHS = {
  back: 'M12.5 4 6.5 10l6 6',
  next: 'M7.5 4l6 6-6 6',
  trash: 'M3.5 5.5h13M8 5.5v-2h4v2M5.5 5.5l.7 11h7.6l.7-11',
  plus: 'M10 4v12M4 10h12',
};

export function Glyph({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function AppIcon({ slug, name, src, size }: { slug: string; name: string; src?: string; size: number }) {
  const box = { width: size, height: size, borderRadius: size / 4 };
  if (src) return <span className="app-icon" style={box}><img src={src} alt="" /></span>;
  const { letter, background, color } = fallbackIcon(slug, name);
  return <span className="app-icon" aria-hidden="true" style={{ ...box, background, color, fontSize: size * 0.44 }}>{letter}</span>;
}
