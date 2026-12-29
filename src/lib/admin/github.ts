import { buildCatalog, parseAppInfo } from '../catalog';
import { fetchReleases, STORE_REPO } from '../releases';
import type { App, AppInfo } from '../types';

const BRANCH = 'main';
const ROOT = 'public/content/apps';
const IMAGE = /\.(webp|png|jpe?g)$/i;

export class GitHubError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

interface TreeEntry { path: string; type: string; sha: string }

/** 저장소에 있는 이미지는 sha를, 새로 고른 이미지는 base64를 가진다. */
export interface ImageDraft { url: string; ext: string; sha?: string; base64?: string }

export interface AppDraft { info: AppInfo; icon?: ImageDraft; screenshots: ImageDraft[] }

export interface LoadedApp extends AppDraft {
  /** 읽은 시점의 폴더 상태. 저장할 때 다른 곳에서 바뀌었는지 비교한다. */
  revision: string;
  /** app.json 원본. 이 화면이 모르는 필드를 보존한다. */
  raw: Record<string, unknown>;
}

export interface AdminApp {
  app: App;
  /** 미리보기용 data URL. 재빌드 전에도 보이도록 저장소에서 직접 읽는다. */
  iconUrl?: string;
  registered: boolean;
  preOnly: boolean;
}

function explain(status: number): string {
  if (status === 401) return '토큰이 올바르지 않거나 만료되었습니다.';
  if (status === 403) return '권한이 없거나 요청 한도를 넘었습니다. 토큰의 Contents 권한이 ‘Read and write’인지 확인하세요.';
  if (status === 404) return '저장소를 찾을 수 없습니다. 토큰에 MyAppStore 저장소가 포함되어 있는지 확인하세요.';
  return `GitHub 요청이 실패했습니다 (HTTP ${status}).`;
}

async function api<T>(token: string, path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${STORE_REPO}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new GitHubError(explain(res.status), res.status);
  return res.json() as Promise<T>;
}

async function readHead(token: string) {
  const ref = await api<{ object: { sha: string } }>(token, `/git/ref/heads/${BRANCH}`);
  const commit = await api<{ tree: { sha: string } }>(token, `/git/commits/${ref.object.sha}`);
  const tree = await api<{ tree: TreeEntry[]; truncated: boolean }>(token, `/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated) throw new Error('저장소의 파일이 너무 많아 목록을 모두 읽지 못했습니다.');
  return { commit: ref.object.sha, tree: commit.tree.sha, files: tree.tree.filter((e) => e.type === 'blob') };
}

const inFolder = (files: TreeEntry[], slug: string) => files.filter((f) => f.path.startsWith(`${ROOT}/${slug}/`));
const revisionOf = (files: TreeEntry[]) => files.map((f) => `${f.path}:${f.sha}`).sort().join('\n');

export async function verifyToken(token: string): Promise<void> {
  await api(token, '');
}

/** 릴리즈가 있는 앱 목록. 시험 배포만 있는 앱도 미리 등록할 수 있게 포함한다. */
export async function listApps(token: string): Promise<AdminApp[]> {
  const pending = fetchReleases(STORE_REPO, token);
  pending.catch(() => {}); // 아래에서 readHead가 먼저 실패해도 처리되지 않은 오류로 남지 않게 한다.
  // 토큰 만료(401)를 GitHubError로 구분할 수 있도록 readHead의 오류를 먼저 확인한다.
  const head = await readHead(token);
  const releases = await pending;
  const none = () => undefined;
  const official = new Map(buildCatalog(releases, none).map((a) => [a.slug, a]));
  const all = buildCatalog(releases.map((r) => ({ ...r, prerelease: false })), none);
  return Promise.all(
    all.map(async (found) => {
      const app = official.get(found.slug) ?? found;
      const files = inFolder(head.files, app.slug);
      const json = files.find((f) => f.path === `${ROOT}/${app.slug}/app.json`);
      const icon = findIcon(files, app.slug);
      const [name, iconUrl] = await Promise.all([
        json && readJson(token, json.sha).then((raw) => parseAppInfo(raw).name),
        icon && readImage(token, icon).then((image) => image.url),
      ]);
      return {
        app: { ...app, name: name ?? app.name },
        iconUrl,
        registered: Boolean(json),
        preOnly: !official.has(found.slug),
      };
    }),
  );
}

async function readBlob(token: string, sha: string): Promise<string> {
  const blob = await api<{ content: string }>(token, `/git/blobs/${sha}`);
  return blob.content.replace(/\s/g, '');
}

const findIcon = (files: TreeEntry[], slug: string) =>
  files.find((f) => f.path.startsWith(`${ROOT}/${slug}/icon.`) && IMAGE.test(f.path));

async function readImage(token: string, file: TreeEntry): Promise<ImageDraft> {
  const ext = IMAGE.exec(file.path)![1].toLowerCase();
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  return { ext, sha: file.sha, url: `data:image/${mime};base64,${await readBlob(token, file.sha)}` };
}

async function readJson(token: string, sha: string): Promise<Record<string, unknown>> {
  const bytes = Uint8Array.from(atob(await readBlob(token, sha)), (c) => c.charCodeAt(0));
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** 배포된 사이트는 재빌드 전이라 오래됐을 수 있으므로 main 브랜치에서 직접 읽는다. */
export async function loadApp(token: string, slug: string): Promise<LoadedApp> {
  const files = inFolder((await readHead(token)).files, slug);
  const base = `${ROOT}/${slug}/`;
  const json = files.find((f) => f.path === `${base}app.json`);
  const icon = findIcon(files, slug);
  const shots = files
    .filter((f) => f.path.startsWith(`${base}screenshots/`) && IMAGE.test(f.path))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  const [raw, iconDraft, screenshots] = await Promise.all([
    json ? readJson(token, json.sha) : {},
    icon ? readImage(token, icon) : undefined,
    Promise.all(shots.map((f) => readImage(token, f))),
  ]);
  return { raw, info: parseAppInfo(raw), icon: iconDraft, screenshots, revision: revisionOf(files) };
}

/** 모든 변경을 커밋 하나로 저장한다. 바뀐 내용이 없으면 false. */
export async function saveApp(
  token: string,
  slug: string,
  draft: AppDraft,
  loaded: Pick<LoadedApp, 'raw' | 'revision'>,
): Promise<boolean> {
  const conflict = '다른 곳에서 먼저 수정되어 저장하지 않았습니다. 새로 고침한 뒤 다시 입력하세요.';
  const head = await readHead(token);
  const current = inFolder(head.files, slug);
  if (revisionOf(current) !== loaded.revision) throw new Error(conflict);

  const base = `${ROOT}/${slug}/`;
  const upload = async (image: ImageDraft) =>
    image.sha ?? (await api<{ sha: string }>(token, '/git/blobs', 'POST', { content: image.base64, encoding: 'base64' })).sha;

  const next = new Map<string, { sha: string } | { content: string }>();
  next.set(`${base}app.json`, { content: toJson(loaded.raw, draft.info) });
  if (draft.icon) next.set(`${base}icon.${draft.icon.ext}`, { sha: await upload(draft.icon) });
  for (const [i, shot] of draft.screenshots.entries()) {
    next.set(`${base}screenshots/${String(i + 1).padStart(2, '0')}.${shot.ext}`, { sha: await upload(shot) });
  }

  // 이 화면이 관리하는 이미지 중 더 이상 쓰지 않는 것만 지운다.
  const managed = (path: string) =>
    IMAGE.test(path) && (path.startsWith(`${base}icon.`) || path.startsWith(`${base}screenshots/`));
  const removed = current.filter((f) => managed(f.path) && !next.has(f.path));

  const file = { mode: '100644', type: 'blob' };
  const tree = await api<{ sha: string }>(token, '/git/trees', 'POST', {
    base_tree: head.tree,
    tree: [
      ...[...next].map(([path, value]) => ({ path, ...file, ...value })),
      ...removed.map(({ path }) => ({ path, ...file, sha: null })),
    ],
  });
  if (tree.sha === head.tree) return false;

  const commit = await api<{ sha: string }>(token, '/git/commits', 'POST', {
    message: `content: ${slug} 앱 정보 수정`,
    tree: tree.sha,
    parents: [head.commit],
  });
  try {
    await api(token, `/git/refs/heads/${BRANCH}`, 'PATCH', { sha: commit.sha, force: false });
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) {
      throw new Error('저장하는 동안 저장소가 바뀌었습니다. 저장을 다시 눌러 주세요.');
    }
    throw e;
  }
  return true;
}

function toJson(raw: Record<string, unknown>, info: AppInfo): string {
  const merged: Record<string, unknown> = { ...raw };
  for (const key of ['name', 'summary', 'description', 'category'] as const) {
    const value = info[key]?.trim();
    if (value) merged[key] = value;
    else delete merged[key];
  }
  return `${JSON.stringify(merged, null, 2)}\n`;
}
