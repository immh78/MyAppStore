import type { GitHubRelease } from './types';

export const STORE_REPO = 'immh78/MyAppStore';

/** 릴리즈를 마지막 페이지까지 모두 읽는다. 하나라도 실패하면 예외를 던진다. */
export async function fetchReleases(repo: string, token?: string): Promise<GitHubRelease[]> {
  const all: GitHubRelease[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) throw new Error(`${repo} 릴리즈를 불러오지 못했습니다 (HTTP ${res.status}).`);
    const batch = (await res.json()) as GitHubRelease[];
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}
