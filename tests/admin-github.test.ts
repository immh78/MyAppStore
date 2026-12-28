import { afterEach, expect, it, vi } from 'vitest';
import { listApps, loadApp, saveApp } from '../src/lib/admin/github';

const ROOT = 'public/content/apps/foodpay/';
const b64 = (s: string) => Buffer.from(s).toString('base64');

const release = (slug: string) => ({
  tag_name: `${slug}-v1.0.0`, name: `${slug} v1.0.0`, body: '', draft: false, prerelease: false,
  published_at: '2026-12-01T00:00:00Z', assets: [{ name: 'a.apk', size: 1, browser_download_url: 'u' }],
});

/** 커밋에 필요한 GitHub API만 흉내 낸다. */
function mockGitHub(over: { patchStatus?: number; treeSha?: string } = {}) {
  const files = [
    { path: `${ROOT}app.json`, type: 'blob', sha: 'json1' },
    { path: `${ROOT}icon.png`, type: 'blob', sha: 'icon1' },
    { path: `${ROOT}screenshots/01.webp`, type: 'blob', sha: 's1' },
    { path: `${ROOT}screenshots/02.webp`, type: 'blob', sha: 's2' },
    { path: `${ROOT}memo.txt`, type: 'blob', sha: 'memo' },
    { path: 'src/x.ts', type: 'blob', sha: 'x' },
  ];
  const calls: { method: string; path: string; body: any }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const path = url.replace('https://api.github.com/repos/immh78/MyAppStore', '');
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    if (method !== 'GET') calls.push({ method, path, body });
    const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
    if (path.startsWith('/releases?')) return json(['foodpay', 'notifyon'].map(release));
    if (path === '/git/ref/heads/main') return json({ object: { sha: 'head' } });
    if (path === '/git/commits/head') return json({ tree: { sha: 'tree1' } });
    if (path.startsWith('/git/trees/tree1')) return json({ tree: files, truncated: false });
    if (path === '/git/blobs/json1') return json({ content: b64('{"name":"푸드페이","extra":1}') });
    if (path.startsWith('/git/blobs/')) return json({ content: b64('img') });
    if (path === '/git/blobs') return json({ sha: 'new' }, 201);
    if (path === '/git/trees') return json({ sha: over.treeSha ?? 'tree2' }, 201);
    if (path === '/git/commits') return json({ sha: 'commit2' }, 201);
    if (path === '/git/refs/heads/main') return json({}, over.patchStatus ?? 200);
    throw new Error(`unexpected ${method} ${path}`);
  });
  return { files, calls };
}
afterEach(() => vi.unstubAllGlobals());

it('앱 목록에 등록된 이름과 아이콘을 넣는다', async () => {
  mockGitHub();
  const [foodpay, notifyon] = await listApps('t');
  expect(foodpay).toMatchObject({ registered: true, app: { name: '푸드페이' }, iconUrl: `data:image/png;base64,${b64('img')}` });
  expect(notifyon).toMatchObject({ registered: false, app: { name: 'notifyon' } });
  expect(notifyon.iconUrl).toBeUndefined();
});

it('한글 앱 정보와 이미지를 읽는다', async () => {
  mockGitHub();
  const app = await loadApp('t', 'foodpay');
  expect(app.info).toEqual({ name: '푸드페이' });
  expect(app.icon?.sha).toBe('icon1');
  expect(app.screenshots.map((s) => s.sha)).toEqual(['s1', 's2']);
});

it('커밋 하나로 저장하고, 쓰지 않는 이미지만 지우고, 모르는 필드는 보존한다', async () => {
  const { calls } = mockGitHub();
  const app = await loadApp('t', 'foodpay');
  const draft = {
    info: { name: '푸드페이', summary: ' 식대 ' },
    icon: { url: '', ext: 'webp', base64: 'AAAA' },
    screenshots: [app.screenshots[1]],
  };
  expect(await saveApp('t', 'foodpay', draft, app)).toBe(true);
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
    'POST /git/blobs', 'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/main',
  ]);
  const { base_tree, tree } = calls[1].body;
  expect(base_tree).toBe('tree1');
  const byPath = Object.fromEntries(tree.map((e: any) => [e.path.replace(ROOT, ''), e]));
  expect(JSON.parse(byPath['app.json'].content)).toEqual({ name: '푸드페이', extra: 1, summary: '식대' });
  expect(byPath['icon.webp'].sha).toBe('new');
  expect(byPath['icon.png'].sha).toBeNull();
  expect(byPath['screenshots/01.webp'].sha).toBe('s2');
  expect(byPath['screenshots/02.webp'].sha).toBeNull();
  expect(byPath['memo.txt']).toBeUndefined();
  expect(calls[2].body.parents).toEqual(['head']);
  expect(calls[3].body.force).toBe(false);
});

it('불러온 뒤 다른 곳에서 바뀌었으면 아무것도 쓰지 않는다', async () => {
  const { files, calls } = mockGitHub();
  const app = await loadApp('t', 'foodpay');
  files[0].sha = 'changed';
  await expect(saveApp('t', 'foodpay', app, app)).rejects.toThrow('다른 곳에서 먼저 수정');
  expect(calls).toEqual([]);
});

it('바뀐 내용이 없으면 커밋하지 않는다', async () => {
  const { calls } = mockGitHub({ treeSha: 'tree1' });
  const app = await loadApp('t', 'foodpay');
  expect(await saveApp('t', 'foodpay', app, app)).toBe(false);
  expect(calls.some((c) => c.path === '/git/commits')).toBe(false);
});

it('푸시가 거부되면 다시 시도하도록 안내한다', async () => {
  mockGitHub({ patchStatus: 422 });
  const app = await loadApp('t', 'foodpay');
  await expect(saveApp('t', 'foodpay', app, app)).rejects.toThrow('다시 눌러');
});
