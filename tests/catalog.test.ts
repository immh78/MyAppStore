import { describe, expect, it, vi } from 'vitest';
import { appsFor, buildCatalog, cleanNotes, compareVersions, parseAppInfo, parseTag } from '../src/lib/catalog';
import { formatDate, formatSize } from '../src/lib/format';
import type { GitHubRelease } from '../src/lib/types';

const release = (tag: string, over: Partial<GitHubRelease> = {}): GitHubRelease => ({
  tag_name: tag,
  name: tag.replace(/^foodpay-/, 'FoodPay '),
  body: '변경',
  draft: false,
  prerelease: false,
  published_at: '2026-12-01T00:00:00Z',
  assets: [{ name: 'App.apk', size: 4_947_609, browser_download_url: `https://github.com/x/${tag}.apk` }],
  ...over,
});

describe('parseTag', () => {
  it('slug와 버전을 나눈다', () => {
    expect(parseTag('foodpay-v1.22.3')).toEqual({ slug: 'foodpay', version: '1.22.3' });
    expect(parseTag('notice-save-db-v0.6.3')).toEqual({ slug: 'notice-save-db', version: '0.6.3' });
    expect(parseTag('my-v2-app-v1.0.0')).toEqual({ slug: 'my-v2-app', version: '1.0.0' });
  });
  it('규칙에 맞지 않으면 null', () => {
    for (const t of ['v1.0.0', 'foodpay-1.0.0', 'foodpay-v1.0', 'foodpay-v1.0.0-beta.1', '../x-v1.0.0', 'Food-v1.0.0']) {
      expect(parseTag(t), t).toBeNull();
    }
  });
});

it('버전을 숫자로 비교한다', () => {
  expect(['1.9.0', '1.22.3', '1.3.10', '1.3.9'].sort(compareVersions)).toEqual(['1.3.9', '1.3.10', '1.9.0', '1.22.3']);
});

it('본문에서 트레일러를 빼고 줄바꿈은 유지한다', () => {
  expect(cleanNotes('위젯 변경\r\n- 하나\r\n- 둘\r\n\r\nCo-Authored-By: Claude <a@b.c>\r\n\r\n')).toBe('위젯 변경\n- 하나\n- 둘');
  expect(cleanNotes(null)).toBe('');
});

it('app.json의 잘못된 필드만 버린다', () => {
  const warn = vi.fn();
  expect(parseAppInfo({ name: ' A ', summary: 3, category: '' }, warn)).toEqual({ name: 'A' });
  expect(warn).toHaveBeenCalledTimes(1);
  expect(parseAppInfo([], warn)).toEqual({});
});

describe('buildCatalog', () => {
  const none = () => undefined;

  it('응답 순서와 관계없이 가장 높은 버전을 최신으로 고른다', () => {
    const [app] = buildCatalog(['foodpay-v1.9.0', 'foodpay-v1.22.3', 'foodpay-v1.3.7'].map((t) => release(t)), none);
    expect(app.latest.version).toBe('1.22.3');
    expect(app.previous.map((v) => v.version)).toEqual(['1.9.0', '1.3.7']);
    expect(app.name).toBe('FoodPay');
  });

  it('draft, prerelease, 설치 파일 없는 릴리즈, 잘못된 태그를 제외한다', () => {
    const warn = vi.fn();
    const apps = buildCatalog(
      [
        release('foodpay-v1.0.0'),
        release('foodpay-v3.0.0', { prerelease: true }),
        release('foodpay-v2.0.0', { draft: true }),
        release('qrsend-v1.0.0', { assets: [] }),
        release('v9.9.9'),
      ],
      none,
      warn,
    );
    expect(apps.map((a) => [a.slug, a.latest.version, a.previous.length])).toEqual([['foodpay', '1.0.0', 0]]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('앱 정보를 우선 쓰고 최근 업데이트순으로 정렬한다', () => {
    const apps = buildCatalog(
      [release('foodpay-v1.0.0'), release('family-find-v0.1.0', { published_at: '2026-12-20T00:00:00Z' })],
      (slug) => (slug === 'family-find' ? { info: { name: '가족 위치' }, icon: 'i.webp', screenshots: ['1.webp'] } : undefined),
    );
    expect(apps.map((a) => a.name)).toEqual(['가족 위치', 'FoodPay']);
    expect(apps[0].icon).toBe('i.webp');
    expect(apps[1].screenshots).toEqual([]);
  });
});

describe('appsFor', () => {
  const file = (name: string) => ({ name, size: 1, browser_download_url: `u/${name}` });
  const apps = buildCatalog(
    [
      // 두 플랫폼을 지원하지만 최신 릴리즈에는 APK만 있다.
      release('both-v2.0.0', { published_at: '2026-12-20T00:00:00Z', assets: [file('Both-v2.0.0.apk')] }),
      release('both-v1.0.0', { published_at: '2026-12-01T00:00:00Z', assets: [file('Both-v1.0.0.EXE'), file('Both-v1.0.0.apk')] }),
      release('pc-v1.0.0', { published_at: '2026-12-10T00:00:00Z', assets: [file('latest.yml'), file('Pc-v1.0.0.exe')] }),
      release('phone-v1.0.0', { published_at: '2026-12-15T00:00:00Z', assets: [file('Phone-v1.0.0.apk')] }),
    ],
    () => undefined,
  );
  const view = (p: 'android' | 'windows') => appsFor(apps, p).map((a) => [a.app.slug, a.version.version, a.download.url]);

  it('플랫폼별 최신 파일을 골라 그 플랫폼의 업데이트순으로 정렬한다', () => {
    expect(view('android')).toEqual([['both', '2.0.0', 'u/Both-v2.0.0.apk'], ['phone', '1.0.0', 'u/Phone-v1.0.0.apk']]);
    expect(view('windows')).toEqual([['pc', '1.0.0', 'u/Pc-v1.0.0.exe'], ['both', '1.0.0', 'u/Both-v1.0.0.EXE']]);
  });
});

it('날짜는 한국 시간, 용량은 MB로 표시한다', () => {
  expect(formatDate('2026-12-17T15:40:10Z')).toBe('2026.12.18');
  expect(formatDate('2026-12-17T14:59:59Z')).toBe('2026.12.17');
  expect(formatSize(4_947_609)).toBe('4.9MB');
});
