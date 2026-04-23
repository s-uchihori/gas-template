#!/usr/bin/env node
// clasp login helper:
//   1. 既存 ~/.clasprc.json があれば clasp logout で消す
//   2. .env の CLASP_CREDS_PATH (未設定時は ~/.config/claude-gas/client_secret.json) を解決
//   3. .clasp-scopes.txt を読み込み --extra-scopes に渡して clasp login
//   4. clasp show-authorized-user を流して (user-provided) を確認

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const REPO_ROOT = resolve(new URL('..', import.meta.url).pathname);
const SCOPES_PATH = resolve(REPO_ROOT, '.clasp-scopes.txt');
const CLASPRC_PATH = resolve(homedir(), '.clasprc.json');

function fail(message) {
  console.error(`❌ ${message}`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (result.status !== 0) {
    fail(`command failed: ${cmd} ${args.join(' ')}`);
  }
  return result;
}

function runCapture(cmd, args) {
  return spawnSync(cmd, args, { encoding: 'utf8' });
}

function resolveCredsPath() {
  const raw = process.env.CLASP_CREDS_PATH;
  if (raw && raw.trim() !== '') {
    return raw.startsWith('~')
      ? resolve(homedir(), raw.slice(raw.startsWith('~/') ? 2 : 1))
      : resolve(raw);
  }
  return resolve(homedir(), '.config/claude-gas/client_secret.json');
}

function loadScopes() {
  if (!existsSync(SCOPES_PATH)) {
    fail(
      `.clasp-scopes.txt が見つかりません: ${SCOPES_PATH}\n` +
        '  cp .clasp-scopes.txt.example .clasp-scopes.txt してください。\n' +
        '  必要なスコープを追加する場合も .clasp-scopes.txt を編集してから再実行。'
    );
  }
  const raw = readFileSync(SCOPES_PATH, 'utf8').trim();
  if (!raw) fail('.clasp-scopes.txt is empty');
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(',');
}

const credsPath = resolveCredsPath();
if (!existsSync(credsPath)) {
  fail(
    `OAuth client JSON not found at ${credsPath}\n` +
      '  1. Google Cloud Console で Desktop 型 OAuth クライアント ID を発行\n' +
      `  2. mkdir -p ${resolve(credsPath, '..')}\n` +
      `  3. ダウンロードした JSON を ${credsPath} に配置 (chmod 600)`
  );
}

const scopes = loadScopes();

if (existsSync(CLASPRC_PATH)) {
  console.log(`ℹ️  existing ${CLASPRC_PATH} found, logging out first...`);
  run('clasp', ['logout']);
}

console.log(`ℹ️  logging in with --creds ${credsPath}`);
run('clasp', ['login', '--creds', credsPath, '--extra-scopes', scopes]);

console.log('\nℹ️  verifying with clasp show-authorized-user:');
const who = runCapture('clasp', ['show-authorized-user']);
process.stdout.write(who.stdout ?? '');
process.stderr.write(who.stderr ?? '');

if (who.status !== 0) {
  fail('clasp show-authorized-user failed');
}
if (!(who.stdout ?? '').includes('(user-provided)')) {
  fail(
    'OAuth client is NOT (user-provided). ' +
      '--creds が反映されていません。clasp logout してから再実行してください。'
  );
}

console.log('\n✅ login OK (user-provided client).');
