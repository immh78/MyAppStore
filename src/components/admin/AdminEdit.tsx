import { useEffect, useState, type ChangeEvent } from 'react';
import { listApps, loadApp, saveApp, type AdminApp, type ImageDraft, type LoadedApp } from '../../lib/admin/github';
import { encodeIcon, encodeScreenshot } from '../../lib/admin/image';
import { getToken } from '../../lib/admin/session';
import { isSlug } from '../../lib/catalog';
import type { AppInfo } from '../../lib/types';
import { withBase } from '../../lib/url';
import { AppIcon, Glyph, messageOf } from './shared';

interface Data { entry: AdminApp; loaded: LoadedApp }

export function AdminEdit() {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState('');
  const token = getToken();
  const slug = new URLSearchParams(location.search).get('app') ?? '';

  const load = async () => {
    if (!token) return location.replace(withBase('admin/'));
    if (!isSlug(slug)) throw new Error('앱을 찾을 수 없습니다.');
    const [apps, loaded] = await Promise.all([listApps(token), loadApp(token, slug)]);
    const entry = apps.find((a) => a.app.slug === slug);
    if (!entry) throw new Error('릴리즈가 없는 앱입니다.');
    setData({ entry, loaded });
  };
  useEffect(() => { load().catch((e) => setError(messageOf(e))); }, []);

  return (
    <div className="wrap">
      <nav><a className="back" href={withBase('admin/')}><Glyph name="back" />앱 정보 관리</a></nav>
      {data && token ? (
        <Editor key={data.loaded.revision} token={token} data={data} onSaved={load} />
      ) : (
        <main className="stack gap-m" style={{ paddingTop: 16 }}>
          {error ? <p className="error" role="alert">{error}</p> : <p role="status">앱 정보를 불러오는 중입니다.</p>}
        </main>
      )}
    </div>
  );
}

type Shot = ImageDraft & { id: number };
let nextId = 0;
const withId = (image: ImageDraft): Shot => ({ ...image, id: nextId++ });

function Editor({ token, data: { entry, loaded }, onSaved }: { token: string; data: Data; onSaved: () => Promise<void> }) {
  const { app, preOnly } = entry;
  const [info, setInfo] = useState<AppInfo>({ ...loaded.info, name: loaded.info.name ?? app.name });
  const [icon, setIcon] = useState(loaded.icon);
  const [shots, setShots] = useState<Shot[]>(() => loaded.screenshots.map(withId));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(readFlash);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  const touch = () => { setDirty(true); setSaved(''); setError(''); };
  const edit = (key: keyof AppInfo) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setInfo({ ...info, [key]: e.target.value });
    touch();
  };

  const pick = async (e: ChangeEvent<HTMLInputElement>, use: (files: File[]) => Promise<void>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (files.length === 0) return;
    touch();
    setBusy(true);
    try { await use(files); } catch (err) { setError(messageOf(err)); }
    setBusy(false);
  };
  const pickIcon = async ([file]: File[]) => setIcon(await encodeIcon(file));
  const addShots = async (files: File[]) => {
    for (const file of files) {
      const shot = withId(await encodeScreenshot(file));
      setShots((list) => [...list, shot]);
    }
  };
  const move = (from: number, to: number) => {
    const list = [...shots];
    list.splice(to, 0, ...list.splice(from, 1));
    setShots(list);
    touch();
  };

  const save = async () => {
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const changed = await saveApp(token, app.slug, { info, icon, screenshots: shots }, loaded);
      setDirty(false);
      const message = changed ? '저장했습니다. 스토어에는 몇 분 뒤 반영됩니다.' : '바뀐 내용이 없습니다.';
      setSaved(message);
      if (changed) {
        // 저장된 상태를 다시 읽으면 화면이 새로 그려지므로 안내 문구를 넘겨준다.
        flash = message;
        try {
          await onSaved();
        } catch {
          flash = '';
          setError('저장은 되었지만 화면을 갱신하지 못했습니다. 더 수정하려면 새로 고침하세요.');
        }
      }
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };

  return (
    <main className="stack gap-l" style={{ paddingTop: 16 }}>
      <div>
        <h1 className="title">{app.name}</h1>
        <p className="muted">{app.slug}, {preOnly ? '시험 배포' : '최신'} {app.latest.version}</p>
      </div>

      <section className="icon-row">
        <AppIcon slug={app.slug} name={info.name || app.name} src={icon?.url} size={88} />
        <div className="stack gap-s" style={{ alignItems: 'flex-start' }}>
          <label className="button small outline file" aria-disabled={busy}>
            아이콘 선택
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => pick(e, pickIcon)} />
          </label>
          <p className="muted">정사각형 이미지를 권장합니다.</p>
        </div>
      </section>

      <Field label="앱 이름" id="name"><input id="name" className="input" maxLength={40} value={info.name ?? ''} onChange={edit('name')} /></Field>
      <Field label="한 줄 설명" id="summary"><input id="summary" className="input" maxLength={80} value={info.summary ?? ''} onChange={edit('summary')} /></Field>
      <Field label="카테고리" id="category"><input id="category" className="input" maxLength={20} value={info.category ?? ''} onChange={edit('category')} /></Field>
      <Field label="상세 설명" id="description"><textarea id="description" className="input" rows={5} value={info.description ?? ''} onChange={edit('description')} /></Field>

      <section className="stack gap-m">
        <div>
          <h2 className="label">스크린샷</h2>
          <p className="muted">왼쪽부터 순서대로 보입니다.</p>
        </div>
        <div className="shot-list">
          {shots.map((shot, i) => {
            const name = `스크린샷 ${i + 1}`;
            return (
              <div className="shot" key={shot.id}>
                <img src={shot.url} alt={name} />
                <div className="shot-tools">
                  <button type="button" className="icon-button" aria-label={`${name} 앞으로 이동`} disabled={busy || i === 0} onClick={() => move(i, i - 1)}><Glyph name="back" /></button>
                  <button type="button" className="icon-button" aria-label={`${name} 뒤로 이동`} disabled={busy || i === shots.length - 1} onClick={() => move(i, i + 1)}><Glyph name="next" /></button>
                  <button type="button" className="icon-button danger" aria-label={`${name} 삭제`} disabled={busy} onClick={() => { setShots(shots.filter((s) => s !== shot)); touch(); }}><Glyph name="trash" /></button>
                </div>
              </div>
            );
          })}
          <label className="shot-add file" aria-disabled={busy}>
            <Glyph name="plus" />
            이미지 추가
            <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => pick(e, addShots)} />
          </label>
        </div>
        <p className="notice">이름, 전화번호, 결제 내역이 보이면 가린 뒤 올리세요. 삭제해도 공개된 저장 이력에는 남습니다.</p>
      </section>

      <div className="stack gap-m">
        <button type="button" className="button" disabled={busy} onClick={save}>{busy ? '처리 중' : '저장'}</button>
        <div role="alert">{error && <p className="error">{error}</p>}</div>
        <div role="status">{saved && <p className="success">{saved}</p>}</div>
      </div>
    </main>
  );
}

let flash = '';
function readFlash() {
  const message = flash;
  flash = '';
  return message;
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="stack gap-s">
      <label className="label" htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}
