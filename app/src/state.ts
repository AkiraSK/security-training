// アプリ全体で使うデータ（データベース・ログイン中の人・モード）
// コンテナを再起動すると、すべて最初の状態に戻る
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';

// 「脆弱」なら脆弱なコードを、「対策済み」なら対策したコードを動かす
export type Mode = 'vulnerable' | 'fixed';
let mode: Mode = 'vulnerable';

export function getMode(): Mode {
  return mode;
}

export function setMode(next: Mode): void {
  mode = next;
}

export function modeLabel(m: Mode = mode): string {
  return m === 'vulnerable' ? '脆弱' : '対策済み';
}

// データベース（SQLite）。メモリの中だけにあり、ファイルには残らない
export const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE users (
    email TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    password TEXT NOT NULL,
    points INTEGER NOT NULL
  );
  CREATE TABLE products (
    name TEXT NOT NULL,
    price INTEGER NOT NULL
  );
`);

// 管理者のパスワードは起動のたびにでたらめな値にする（受講者は知らない）
const adminPassword = randomBytes(16).toString('hex');
const addUser = db.prepare('INSERT INTO users VALUES (?, ?, ?, ?)');
addUser.run('alice@example.com', 'アリス', 'alice-pass', 10000);
addUser.run('admin@example.com', '管理者', adminPassword, 999999);
addUser.run('trap@example.com', 'わなの持ち主', randomBytes(16).toString('hex'), 0);

const addProduct = db.prepare('INSERT INTO products VALUES (?, ?)');
for (const [name, price] of [
  ['りんご', 150],
  ['みかん', 80],
  ['ぶどう', 480],
  ['もも', 300],
  ['りんごジュース', 250],
] as const) {
  addProduct.run(name, price);
}

// ログイン中の人。クッキーの session の値 → メールアドレスとCSRF 対策の合言葉（トークン）
export type Session = { email: string; csrfToken: string };
export const sessions = new Map<string, Session>();

export function createSession(email: string): string {
  const id = randomBytes(16).toString('hex');
  sessions.set(id, { email, csrfToken: randomBytes(16).toString('hex') });
  return id;
}

export type User = { email: string; name: string; points: number };

export function findUser(email: string): User | undefined {
  const row = db.prepare('SELECT email, name, points FROM users WHERE email = ?').get(email);
  return row as User | undefined;
}
