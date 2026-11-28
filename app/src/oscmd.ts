// 演習 4：OS コマンドインジェクション（サーバーの疎通確認）
import { exec, execFile } from 'node:child_process';
import { getMode } from './state.ts';
import { log } from './page.ts';

type Result = { output: string };

// ▼ 脆弱なコード
// 入力された文字列を、そのままつなげてシェルのコマンドを組み立てている
function pingVulnerable(host: string): Promise<Result> {
  const command = 'ping -c 1 -W 1 ' + host;
  log('コマンド', command);
  return new Promise((resolve) => {
    exec(command, { timeout: 5000 }, (_err, stdout, stderr) => resolve({ output: stdout + stderr }));
  });
}
// ▲ 脆弱なコード

// ▼ 対策したコード
// 1. 入力が IP アドレスかホスト名の形かを確かめる
// 2. シェルを通さずに ping を起動し、入力は引数として別に渡す
function pingFixed(host: string): Promise<Result> {
  if (!/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(host)) {
    log('コマンド', `実行しなかった（ホスト名として正しくない）：${host}`);
    return Promise.resolve({ output: 'ホスト名として正しくないので、実行しませんでした。' });
  }
  log('コマンド', `ping ${JSON.stringify(['-c', '1', '-W', '1', host])}（シェルを通さない）`);
  return new Promise((resolve) => {
    execFile('ping', ['-c', '1', '-W', '1', host], { timeout: 5000 }, (_err, stdout, stderr) => resolve({ output: stdout + stderr }));
  });
}
// ▲ 対策したコード

export function ping(host: string): Promise<Result> {
  return getMode() === 'vulnerable' ? pingVulnerable(host) : pingFixed(host);
}
