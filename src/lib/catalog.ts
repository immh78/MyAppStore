import { PLATFORM_INFO, PLATFORMS } from './platform';
import type { App, AppContent, AppDownload, AppInfo, AppVersion, GitHubAsset, GitHubRelease, Platform } from './types';

type Warn = (message: string) => void;

const TAG = /^(.+)-v(\d+)\.(\d+)\.(\d+)$/;
/** URL과 폴더 이름으로 그대로 쓰므로 허용 문자를 제한한다. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TRAILER = /^\s*(?:co-authored-by|signed-off-by|reviewed-by|claude-session)\s*:/i;
const GENERATED = /^\s*(?:🤖\s*)?generated with \[?claude code/i;

export function isSlug(value: string): boolean {
  return SLUG.test(value);
}

export function parseTag(tag: string): { slug: string; version: string } | null {
  const m = TAG.exec(tag);
  if (!m || !isSlug(m[1])) return null;
  return { slug: m[1], version: `${m[2]}.${m[3]}.${m[4]}` };
}

/** 오름차순 비교. 문자열이 아니라 숫자로 비교한다. */
export function compareVersions(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] - y[i];
  }
  return 0;
}

/** 커밋 메시지에서 온 본문에서 사용자에게 필요 없는 줄을 뺀다. */
export function cleanNotes(body: string | null): string {
  return (body ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => !TRAILER.test(line) && !GENERATED.test(line))
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** app.json 내용을 검증한다. 잘못된 필드는 버리고 나머지는 살린다. */
export function parseAppInfo(value: unknown, warn: Warn = () => {}): AppInfo {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    warn('app.json이 객체가 아닙니다.');
    return {};
  }
  const source = value as Record<string, unknown>;
  const info: AppInfo = {};
  for (const key of ['name', 'summary', 'description', 'category'] as const) {
    const field = source[key];
    if (field === undefined) continue;
    if (typeof field !== 'string') {
      warn(`app.json의 ${key}가 문자열이 아닙니다.`);
      continue;
    }
    if (field.trim()) info[key] = field.trim();
  }
  return info;
}

/** "FoodPay v1.22.3" → "FoodPay". 제목이 없으면 slug. */
function nameFromTitle(title: string | null, version: string, slug: string): string {
  const name = (title ?? '').trim();
  const suffix = ` v${version}`;
  return (name.endsWith(suffix) ? name.slice(0, -suffix.length).trim() : name) || slug;
}

/** 릴리즈 파일에서 플랫폼별 설치 파일을 확장자로 찾는다. */
function findDownloads(assets: GitHubAsset[]): AppVersion['downloads'] {
  const downloads: AppVersion['downloads'] = {};
  for (const platform of PLATFORMS) {
    const asset = assets.find((a) => a.name.toLowerCase().endsWith(PLATFORM_INFO[platform].extension));
    if (asset) downloads[platform] = { size: asset.size, url: asset.browser_download_url };
  }
  return downloads;
}

/** 해당 플랫폼 파일이 있는 가장 높은 버전. 한쪽 파일만 올린 릴리즈가 있어도 다른 쪽을 계속 받을 수 있다. */
export function latestFor(app: App, platform: Platform): { version: AppVersion; download: AppDownload } | undefined {
  for (const version of [app.latest, ...app.previous]) {
    const download = version.downloads[platform];
    if (download) return { version, download };
  }
  return undefined;
}

/** 해당 플랫폼을 지원하는 앱. 그 플랫폼의 최근 업데이트순. */
export function appsFor(apps: App[], platform: Platform) {
  return apps
    .flatMap((app) => {
      const found = latestFor(app, platform);
      return found ? [{ app, ...found }] : [];
    })
    .sort((a, b) => b.version.publishedAt.localeCompare(a.version.publishedAt));
}

/** 릴리즈와 앱 정보를 합쳐 최근 업데이트순 앱 목록을 만든다. */
export function buildCatalog(
  releases: GitHubRelease[],
  getContent: (slug: string) => AppContent | undefined,
  warn: Warn = () => {},
): App[] {
  const groups = new Map<string, { title: string | null; version: AppVersion }[]>();

  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    const tag = parseTag(release.tag_name);
    if (!tag) {
      warn(`태그 형식이 맞지 않아 건너뜁니다: ${release.tag_name}`);
      continue;
    }
    const downloads = findDownloads(release.assets);
    if (Object.keys(downloads).length === 0 || !release.published_at) {
      warn(`APK나 EXE가 없어 건너뜁니다: ${release.tag_name}`);
      continue;
    }
    const list = groups.get(tag.slug) ?? [];
    list.push({
      title: release.name,
      version: {
        version: tag.version,
        publishedAt: release.published_at,
        notes: cleanNotes(release.body),
        downloads,
      },
    });
    groups.set(tag.slug, list);
  }

  const apps = [...groups].map(([slug, list]): App => {
    list.sort((a, b) => compareVersions(b.version.version, a.version.version));
    const [latest, ...previous] = list;
    const content = getContent(slug);
    return {
      slug,
      ...content?.info,
      name: content?.info.name ?? nameFromTitle(latest.title, latest.version.version, slug),
      icon: content?.icon,
      screenshots: content?.screenshots ?? [],
      latest: latest.version,
      previous: previous.map((p) => p.version),
    };
  });

  return apps.sort((a, b) => b.latest.publishedAt.localeCompare(a.latest.publishedAt));
}
