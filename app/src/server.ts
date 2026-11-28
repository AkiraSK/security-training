// れんしゅう商店のサーバー
// 3000 番：お店　3001 番：CSRF の演習で使う「わなのページ」
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createSession, findUser, getMode, modeLabel, sessions, setMode } from './state.ts';
import type { Session, User } from './state.ts';
import { escapeHtml, layout, log, send } from './page.ts';
import { login } from './sqli.ts';
import { searchResult } from './xss.ts';
import { transfer, transferForm } from './csrf.ts';
import { ping } from './oscmd.ts';

function readBody(req: IncomingMessage): Promise<URLSearchParams> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString('utf8')));
    req.on('end', () => resolve(new URLSearchParams(body)));
  });
}

function currentSession(req: IncomingMessage): Session | undefined {
  const cookie = req.headers.cookie ?? '';
  const id = /(?:^|;\s*)session=([0-9a-f]+)/.exec(cookie)?.[1];
  return id ? sessions.get(id) : undefined;
}

function redirect(res: ServerResponse, to: string, headers: Record<string, string> = {}): void {
  res.writeHead(303, { Location: to, ...headers });
  res.end();
}

const needLogin = '<p class="notice">この機能を使うには、先に <a href="/login">ログイン</a> してください。</p>';

async function shop(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1:3000');
  const session = currentSession(req);
  const user: User | undefined = session ? findUser(session.email) : undefined;
  log('リクエスト', `${req.method} ${url.pathname}${url.search}`);

  if (url.pathname === '/status') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`れんしゅう商店は動いています。いまのモード：${modeLabel()}\n`);
    return;
  }

  if (url.pathname === '/') {
    return send(res, 200, layout('ようこそ', user, `
<p>研修の演習のために、わざと脆弱に作ったお店です。自分の PC の中でだけ動いています。</p>
<ul>
  <li><a href="/login">ログイン</a>：演習 1（SQL インジェクション）</li>
  <li><a href="/search">商品をさがす</a>：演習 2（XSS）</li>
  <li><a href="/points">ポイントを送る</a>：演習 3（CSRF）</li>
  <li><a href="/ping">サーバーの疎通確認</a>：演習 4（OS コマンドインジェクション）</li>
  <li><a href="/mode">モードの切り替え</a>：脆弱なコードと対策したコードを切り替える</li>
</ul>`));
  }

  if (url.pathname === '/login' && req.method === 'POST') {
    const form = await readBody(req);
    let found;
    try {
      found = login(form.get('email') ?? '', form.get('password') ?? '');
    } catch (e) {
      log('SQL', `エラー：${(e as Error).message}`);
      return send(res, 500, layout('ログイン', user, `<p class="error">データベースでエラーが起きました：${escapeHtml((e as Error).message)}</p><p><a href="/login">戻る</a></p>`));
    }
    if (!found) {
      log('ログイン', '失敗');
      return send(res, 401, layout('ログイン', user, '<p class="error">メールアドレスかパスワードが違います。</p><p><a href="/login">戻る</a></p>'));
    }
    const id = createSession(found.email);
    log('ログイン', `成功：${found.email}`);
    return redirect(res, '/login', { 'Set-Cookie': `session=${id}; Path=/` });
  }

  if (url.pathname === '/login') {
    const done = user ? `<p class="ok">${escapeHtml(user.name)}（${escapeHtml(user.email)}）としてログインしています。</p>` : '';
    return send(res, 200, layout('ログイン', user, `${done}
<form method="post" action="/login">
  <p>メールアドレス：<input type="text" name="email"></p>
  <p>パスワード：<input type="password" name="password"></p>
  <p><button>ログイン</button></p>
</form>
<p>練習用のアカウント：メールアドレス <code>alice@example.com</code>、パスワード <code>alice-pass</code></p>`));
  }

  if (url.pathname === '/logout') {
    return redirect(res, '/', { 'Set-Cookie': 'session=; Path=/; Max-Age=0' });
  }

  if (url.pathname === '/search') {
    const q = url.searchParams.get('q');
    const result = q === null ? '' : searchResult(q);
    return send(res, 200, layout('商品をさがす', user, `
<form method="get" action="/search">
  <p><input type="text" name="q" value=""> <button>さがす</button></p>
</form>
${result}`));
  }

  if (url.pathname === '/points') {
    if (!session || !user) return send(res, 200, layout('ポイントを送る', user, needLogin));
    const msg = url.searchParams.get('msg') ?? '';
    return send(res, 200, layout('ポイントを送る', user, `
${msg ? `<p class="notice">${escapeHtml(msg)}</p>` : ''}
<p>${escapeHtml(user.name)} さんのポイント：<strong>${user.points}</strong> ポイント</p>
${transferForm(session)}`));
  }

  if (url.pathname === '/transfer' && req.method === 'POST') {
    const form = await readBody(req);
    log('ポイント', `送金のリクエスト　送られてきたページ（Origin）：${req.headers.origin ?? 'なし'}　クッキー：${req.headers.cookie ? 'あり' : 'なし'}　送り先：${form.get('to')}　ポイント：${form.get('amount')}　CSRF トークン：${form.get('csrf_token') ?? 'なし'}`);
    if (!session) {
      log('ポイント', '断った：ログインしていない');
      return send(res, 401, layout('ポイントを送る', user, needLogin));
    }
    const result = transfer(session, form);
    if (!result.ok) {
      log('ポイント', `断った：${result.reason}`);
      return send(res, 403, layout('ポイントを送る', user, `<p class="error">送れませんでした：${escapeHtml(result.reason)}</p><p><a href="/points">戻る</a></p>`));
    }
    log('ポイント', `送った：${session.email} → ${form.get('to')}　${form.get('amount')} ポイント`);
    return redirect(res, `/points?msg=${encodeURIComponent(`${form.get('to')} に ${form.get('amount')} ポイント送りました。`)}`);
  }

  if (url.pathname === '/ping') {
    if (!user) return send(res, 200, layout('サーバーの疎通確認', user, needLogin));
    let result = '';
    if (req.method === 'POST') {
      const form = await readBody(req);
      const { output } = await ping(form.get('host') ?? '');
      result = `<p>結果：</p><pre>${escapeHtml(output)}</pre>`;
    }
    return send(res, 200, layout('サーバーの疎通確認', user, `
<p>入力したホストに ping を 1 回送り、つながるかを確かめます。</p>
<form method="post" action="/ping">
  <p>ホスト：<input type="text" name="host" value="127.0.0.1"> <button>確かめる</button></p>
</form>
${result}`));
  }

  if (url.pathname === '/mode' && req.method === 'POST') {
    const form = await readBody(req);
    const next = form.get('mode') === 'fixed' ? 'fixed' : 'vulnerable';
    setMode(next);
    log('モード', `${modeLabel(next)} に切り替えた`);
    return redirect(res, '/mode');
  }

  if (url.pathname === '/mode') {
    return send(res, 200, layout('モードの切り替え', user, `
<p>いまは <strong>${modeLabel()}</strong> のモードです。</p>
<ul>
  <li><strong>脆弱</strong>：src の各ファイルの「▼ 脆弱なコード」が動きます</li>
  <li><strong>対策済み</strong>：src の各ファイルの「▼ 対策したコード」が動きます</li>
</ul>
<form method="post" action="/mode">
  <button name="mode" value="vulnerable">脆弱にする</button>
  <button name="mode" value="fixed">対策済みにする</button>
</form>`));
  }

  send(res, 404, layout('ページが見つかりません', user, '<p><a href="/">トップに戻る</a></p>'));
}

// わなのページ。本物の攻撃では、攻撃者が用意した別のサイトにあたる
function trap(_req: IncomingMessage, res: ServerResponse): void {
  send(res, 200, `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>抽選に当たりました！</title></head>
<body style="font-family: sans-serif; max-width: 640px; margin: 40px auto; text-align: center;">
  <h1>🎉 おめでとうございます！</h1>
  <p>あなたは抽選で当たりました。下のボタンを押して景品を受け取ってください。</p>
  <!-- 見た目は景品の受け取りだが、実際はれんしゅう商店にポイントを送るリクエストを送る -->
  <form method="post" action="http://127.0.0.1:3000/transfer">
    <input type="hidden" name="to" value="trap@example.com">
    <input type="hidden" name="amount" value="5000">
    <button style="font-size: 1.2rem; padding: 8px 24px;">景品を受け取る</button>
  </form>
</body>
</html>`);
}

createServer((req, res) => {
  shop(req, res).catch((e: unknown) => {
    log('エラー', String(e));
    if (!res.headersSent) send(res, 500, 'エラーが起きました');
  });
}).listen(3000, () => log('起動', `お店を 3000 番で動かしています（モード：${modeLabel(getMode())}）`));

createServer(trap).listen(3001, () => log('起動', 'わなのページを 3001 番で動かしています'));
