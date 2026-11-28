// 画面の HTML を組み立てる部品と、サーバーのログ
import type { ServerResponse } from 'node:http';
import { getMode, modeLabel } from './state.ts';
import type { User } from './state.ts';

// HTML の中で特別な意味を持つ文字を、ただの文字に置き換える（エスケープ）
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// サーバーのログ。docker compose logs で見られる
export function log(kind: string, message: string): void {
  const time = new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' });
  console.log(`${time} [${kind}] ${message}`);
}

const style = `
  body { font-family: 'Hiragino Sans', 'Noto Sans JP', sans-serif; max-width: 760px; margin: 0 auto; padding: 16px; line-height: 1.7; color: #1f2328; }
  header { border-bottom: 2px solid #c2410c; margin-bottom: 16px; }
  header a { margin-right: 12px; }
  .mode { display: inline-block; padding: 2px 10px; border-radius: 999px; color: #fff; font-size: 0.85rem; }
  .mode.vulnerable { background: #b91c1c; }
  .mode.fixed { background: #15803d; }
  .notice { padding: 8px 12px; border-radius: 8px; background: #fef3c7; }
  .error { padding: 8px 12px; border-radius: 8px; background: #fee2e2; }
  .ok { padding: 8px 12px; border-radius: 8px; background: #dcfce7; }
  input[type=text], input[type=password], input[type=number] { font: inherit; padding: 4px 8px; width: 280px; }
  button { font: inherit; padding: 4px 16px; }
  pre { background: #f5f7fa; padding: 8px 12px; overflow-x: auto; }
  table { border-collapse: collapse; } td, th { border: 1px solid #e2e5ea; padding: 4px 12px; }
`;

export function layout(title: string, user: User | undefined, body: string): string {
  const m = getMode();
  const who = user ? `${escapeHtml(user.name)} さんとしてログイン中（<a href="/logout">ログアウト</a>）` : '<a href="/login">ログイン</a>';
  return `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>${escapeHtml(title)}｜れんしゅう商店</title><style>${style}</style></head>
<body>
<header>
  <p><strong><a href="/">れんしゅう商店</a></strong>（研修用にわざと脆弱に作ったお店）
  <span class="mode ${m}">いまのモード：${modeLabel(m)}</span></p>
  <p><a href="/search">商品をさがす</a><a href="/points">ポイントを送る</a><a href="/ping">サーバーの疎通確認</a><a href="/mode">モードの切り替え</a></p>
  <p>${who}</p>
</header>
<h1>${escapeHtml(title)}</h1>
${body}
</body>
</html>`;
}

export function send(res: ServerResponse, status: number, html: string, headers: Record<string, string> = {}): void {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(html);
}
