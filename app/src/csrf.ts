// 演習 3：CSRF（ポイントを送る）
import { db, getMode } from './state.ts';
import type { Session } from './state.ts';
import { escapeHtml } from './page.ts';

// ポイントを送るフォーム
export function transferForm(session: Session): string {
  // 対策済みのモードでは、フォームに合言葉（CSRF トークン）を隠して入れておく
  const token = getMode() === 'fixed' ? `<input type="hidden" name="csrf_token" value="${escapeHtml(session.csrfToken)}">` : '';
  return `<form method="post" action="/transfer">
  ${token}
  <p>送り先のメールアドレス：<input type="text" name="to" value="admin@example.com"></p>
  <p>送るポイント：<input type="number" name="amount" value="100"></p>
  <p><button>送る</button></p>
</form>`;
}

type Check = { ok: true } | { ok: false; reason: string };

// ▼ 脆弱なコード
// ログイン中か（クッキーがあるか）だけを確かめて、ポイントを送ってしまう
function checkVulnerable(_session: Session, _form: URLSearchParams): Check {
  return { ok: true };
}
// ▲ 脆弱なコード

// ▼ 対策したコード
// フォームに隠した合言葉（CSRF トークン）が、ログイン中の人のものと一致するかも確かめる
// わなのページは合言葉を知らないので、送ってくることができない
function checkFixed(session: Session, form: URLSearchParams): Check {
  if (form.get('csrf_token') !== session.csrfToken) {
    return { ok: false, reason: 'CSRF トークンがない、または一致しない' };
  }
  return { ok: true };
}
// ▲ 対策したコード

export function transfer(session: Session, form: URLSearchParams): Check {
  const check = getMode() === 'vulnerable' ? checkVulnerable(session, form) : checkFixed(session, form);
  if (!check.ok) return check;
  const to = form.get('to') ?? '';
  const amount = Number(form.get('amount'));
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: '送るポイントが正しくない' };
  const from = db.prepare('SELECT points FROM users WHERE email = ?').get(session.email) as { points: number };
  if (from.points < amount) return { ok: false, reason: 'ポイントが足りない' };
  const changed = db.prepare('UPDATE users SET points = points + ? WHERE email = ?').run(amount, to);
  if (changed.changes === 0) return { ok: false, reason: '送り先が見つからない' };
  db.prepare('UPDATE users SET points = points - ? WHERE email = ?').run(amount, session.email);
  return { ok: true };
}
