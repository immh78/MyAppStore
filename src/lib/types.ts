/** GitHub 릴리즈 응답 중 사용하는 필드. */
export interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  assets: GitHubAsset[];
}

export interface GitHubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

/** public/content/apps/{slug}/app.json. 모든 필드는 선택이다. */
export interface AppInfo {
  name?: string;
  summary?: string;
  description?: string;
  category?: string;
}

/** 앱 정보 파일과, public/ 기준 이미지 경로. */
export interface AppContent {
  info: AppInfo;
  icon?: string;
  screenshots: string[];
}

export type Platform = 'android' | 'windows';

export interface AppDownload {
  size: number;
  url: string;
}

/** 릴리즈 하나. 안드로이드와 윈도우 파일 중 하나 이상을 가진다. */
export interface AppVersion {
  version: string;
  publishedAt: string;
  notes: string;
  downloads: Partial<Record<Platform, AppDownload>>;
}

export interface App {
  slug: string;
  name: string;
  summary?: string;
  description?: string;
  category?: string;
  icon?: string;
  screenshots: string[];
  /** 플랫폼을 가리지 않은 최신 버전. 플랫폼별 최신은 catalog.ts의 latestFor로 찾는다. */
  latest: AppVersion;
  /** 최신 버전을 뺀 나머지. 높은 버전부터. */
  previous: AppVersion[];
}
