// 演習 1：SQL インジェクション（ログイン）
import { db, getMode } from './state.ts';
import { log } from './page.ts';

type LoginResult = { email: string; name: string } | undefined;

// ▼ 脆弱なコード
// 入力された文字列を、そのままつなげて SQL 文を組み立てている
function loginVulnerable(email: string, password: string): LoginResult {
  const sql = "SELECT email, name FROM users WHERE email = '" + email + "' AND password = '" + password + "'";
  log('SQL', sql);
  return db.prepare(sql).get() as LoginResult;
}
// ▲ 脆弱なコード

// ▼ 対策したコード
// SQL 文には ? （プレースホルダ）だけを書き、入力は別に渡す
function loginFixed(email: string, password: string): LoginResult {
  const sql = 'SELECT email, name FROM users WHERE email = ? AND password = ?';
  log('SQL', `${sql}  （? に入る値：${JSON.stringify([email, password])}）`);
  return db.prepare(sql).get(email, password) as LoginResult;
}
// ▲ 対策したコード

export function login(email: string, password: string): LoginResult {
  return getMode() === 'vulnerable' ? loginVulnerable(email, password) : loginFixed(email, password);
}
