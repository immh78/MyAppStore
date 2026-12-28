import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseAppInfo } from './catalog';
import type { AppContent } from './types';

const IMAGE = /\.(?:webp|png|jpe?g)$/i;

/** 빌드할 때 public/content/apps/{slug}/를 읽는다. 폴더가 없으면 undefined. */
export function readContent(
  slug: string,
  warn: (message: string) => void = () => {},
  publicDir = join(process.cwd(), 'public'),
): AppContent | undefined {
  const base = `content/apps/${slug}`;
  const dir = join(publicDir, base);
  if (!existsSync(dir)) return undefined;

  let info: AppContent['info'] = {};
  const json = join(dir, 'app.json');
  if (existsSync(json)) {
    try {
      info = parseAppInfo(JSON.parse(readFileSync(json, 'utf8')), (m) => warn(`${slug}: ${m}`));
    } catch {
      warn(`${slug}: app.json을 읽을 수 없습니다.`);
    }
  }

  const icon = readdirSync(dir).find((f) => /^icon\./i.test(f) && IMAGE.test(f));
  const shots = join(dir, 'screenshots');
  return {
    info,
    icon: icon && `${base}/${icon}`,
    screenshots: existsSync(shots)
      ? readdirSync(shots).filter((f) => IMAGE.test(f)).sort().map((f) => `${base}/screenshots/${f}`)
      : [],
  };
}
