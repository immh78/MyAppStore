import { buildCatalog } from './catalog';
import { readContent } from './content';
import { fetchReleases, STORE_REPO } from './releases';
import type { App } from './types';

let cached: Promise<App[]> | undefined;

/** 빌드 한 번에 릴리즈를 한 번만 읽는다. 실패하면 빌드도 실패해 기존 사이트가 유지된다. */
export function getApps(): Promise<App[]> {
  // 개발 서버에서 한 번 실패한 결과가 계속 남지 않도록 비운다.
  return (cached ??= load().catch((e) => { cached = undefined; throw e; }));
}

async function load(): Promise<App[]> {
  const warn = (message: string) => console.warn(`[store] ${message}`);
  const repo = import.meta.env.RELEASE_REPO || process.env.RELEASE_REPO || STORE_REPO;
  const releases = await fetchReleases(repo, process.env.GITHUB_TOKEN);
  const apps = buildCatalog(releases, (slug) => readContent(slug, warn), warn);
  if (apps.length === 0) {
    const message = `${repo}에 표시할 정식 릴리즈가 없습니다.`;
    if (import.meta.env.PROD) throw new Error(`${message} 빈 스토어는 배포하지 않습니다.`);
    warn(message);
  }
  return apps;
}
