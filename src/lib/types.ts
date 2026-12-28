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

export interface AppVersion {
  version: string;
  publishedAt: string;
  size: number;
  downloadUrl: string;
  notes: string;
}

export interface App {
  slug: string;
  name: string;
  summary?: string;
  description?: string;
  category?: string;
  icon?: string;
  screenshots: string[];
  latest: AppVersion;
  /** 최신 버전을 뺀 나머지. 높은 버전부터. */
  previous: AppVersion[];
}
