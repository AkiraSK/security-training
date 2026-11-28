// 演習 2：XSS（商品の検索）
import { db, getMode } from './state.ts';
import { escapeHtml, log } from './page.ts';

type Product = { name: string; price: number };

function search(q: string): Product[] {
  return db.prepare("SELECT name, price FROM products WHERE name LIKE '%' || ? || '%'").all(q) as Product[];
}

function resultTable(items: Product[]): string {
  if (items.length === 0) return '<p>見つかりませんでした。</p>';
  const rows = items.map((p) => `<tr><td>${escapeHtml(p.name)}</td><td>${p.price} 円</td></tr>`).join('');
  return `<table><tr><th>商品</th><th>値段</th></tr>${rows}</table>`;
}

// ▼ 脆弱なコード
// 入力された文字列を、そのまま HTML に埋め込んでいる
function searchResultVulnerable(q: string): string {
  return `<p>「${q}」の検索結果</p>` + resultTable(search(q));
}
// ▲ 脆弱なコード

// ▼ 対策したコード
// 入力された文字列をエスケープしてから HTML に埋め込む
function searchResultFixed(q: string): string {
  return `<p>「${escapeHtml(q)}」の検索結果</p>` + resultTable(search(q));
}
// ▲ 対策したコード

export function searchResult(q: string): string {
  log('検索', `検索された文字列：${q}`);
  return getMode() === 'vulnerable' ? searchResultVulnerable(q) : searchResultFixed(q);
}
