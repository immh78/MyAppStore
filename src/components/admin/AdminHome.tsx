import { useEffect, useState } from 'react';
import { GitHubError, listApps, verifyToken, type AdminApp } from '../../lib/admin/github';
import { clearToken, getToken, setToken, takeFlash } from '../../lib/admin/session';
import { withBase } from '../../lib/url';
import { AppIcon, Glyph, messageOf } from './shared';

export function AdminHome() {
  const [token, setCurrent] = useState(getToken);
  const [notice, setNotice] = useState('');
  const logout = (message = '') => {
    clearToken();
    setNotice(message);
    setCurrent(null);
  };
  return token ? (
    <AppList token={token} onLogout={logout} />
  ) : (
    <Login notice={notice} onLogin={(t) => { setToken(t); setCurrent(t); }} />
  );
}

const StoreLink = () => (
  <nav><a className="back" href={withBase('/')}><Glyph name="back" />MyAppStore</a></nav>
);

function Login({ notice, onLogin }: { notice: string; onLogin: (token: string) => void }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice);

  const submit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    const token = value.trim();
    if (!token) return setError('토큰을 입력하세요.');
    setBusy(true);
    setError('');
    try {
      await verifyToken(token);
      onLogin(token);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  return (
    <div className="wrap">
      <header className="admin-head"><StoreLink /></header>
      <main className="stack gap-l" style={{ paddingTop: 48 }}>
        <h1 className="title">GitHub 토큰으로 시작하세요</h1>
        <form className="stack gap-m" onSubmit={submit}>
          <div className="stack gap-s">
            <label className="label" htmlFor="token">GitHub 토큰</label>
            <input id="token" className="input" type="password" autoComplete="off" spellCheck={false} placeholder="github_pat_" value={value} onChange={(e) => setValue(e.target.value)} />
            <p className="muted">이 브라우저에 보관해 다음부터는 묻지 않습니다. 여럿이 쓰는 기기에서는 사용 후 로그아웃하세요.</p>
          </div>
          <button className="button" disabled={busy}>{busy ? '확인 중' : '시작하기'}</button>
          <div role="alert">{error && <p className="error">{error}</p>}</div>
        </form>
        <section className="stack gap-s divided">
          <h2 className="label">토큰이 없다면</h2>
          <p>저장소는 MyAppStore 하나만 고르고, Contents 권한을 ‘Read and write’로 설정하세요.</p>
          <a className="link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">GitHub에서 토큰 만들기</a>
        </section>
      </main>
    </div>
  );
}

function AppList({ token, onLogout }: { token: string; onLogout: (message?: string) => void }) {
  const [apps, setApps] = useState<AdminApp[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saved] = useState(takeFlash);

  useEffect(() => {
    let active = true;
    setError('');
    listApps(token).then(
      (list) => active && setApps(list),
      (e) => {
        if (!active) return;
        if (e instanceof GitHubError && e.status === 401) onLogout(e.message);
        else setError(messageOf(e));
      },
    );
    return () => { active = false; };
  }, [token, attempt]);

  return (
    <div className="wrap">
      <header className="admin-head">
        <StoreLink />
        <button className="text-button" onClick={() => onLogout()}>로그아웃</button>
      </header>
      <main className="stack gap-l" style={{ paddingTop: 16 }}>
        <div>
          <h1 className="title">앱 정보 관리</h1>
          <p className="muted">릴리즈가 올라온 앱이 자동으로 나타납니다.</p>
        </div>
        {saved && <p className="success" role="status">{saved}</p>}
        {error ? (
          <div className="stack gap-m" role="alert">
            <p className="error">앱 목록을 불러오지 못했습니다. {error}</p>
            <button className="button" onClick={() => setAttempt(attempt + 1)}>다시 시도</button>
          </div>
        ) : !apps ? (
          <p role="status">앱 목록을 불러오는 중입니다.</p>
        ) : apps.length === 0 ? (
          <p>아직 릴리즈가 올라온 앱이 없습니다. 앱 저장소에서 먼저 배포하세요.</p>
        ) : (
          <>
            <Group title="미등록" apps={apps.filter((a) => !a.registered)} />
            <Group title="등록됨" apps={apps.filter((a) => a.registered)} />
          </>
        )}
      </main>
    </div>
  );
}

function Group({ title, apps }: { title: string; apps: AdminApp[] }) {
  if (apps.length === 0) return null;
  return (
    <section>
      <h2 className="label">{title}</h2>
      <ul>
        {apps.map(({ app, iconUrl, registered, preOnly }) => (
          <li className="row" key={app.slug}>
            <a className="row-main" href={withBase(`admin/edit/?app=${app.slug}`)}>
              <AppIcon slug={app.slug} name={app.name} src={iconUrl} size={52} />
              <span className="row-text" style={{ flex: '1 1 0' }}>
                <strong>{app.name}</strong>
                <span className="muted">{app.slug}, {preOnly ? '시험 배포' : '최신'} {app.latest.version}</span>
              </span>
              <span className={`button small${registered ? ' outline' : ''}`}>{registered ? '수정' : '등록'}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
