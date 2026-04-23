#!/usr/bin/env node
// Build a GAS project for push:
//   - tsc で src/*.ts を dist/*.js にコンパイル
//   - appsscript.json を dist/ にコピー
// 呼び出し側は PROJECT env var を設定していること。

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

function collectTsFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const full = resolve(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (entry.endsWith('.ts')) {
      files.push(full);
    }
  }
  return files;
}

const REPO_ROOT = resolve(new URL('..', import.meta.url).pathname);

function fail(message) {
  console.error(`❌ build: ${message}`);
  process.exit(1);
}

const project = process.env.PROJECT;
if (!project) {
  fail('PROJECT env var が未設定です。  例: PROJECT=hello-world pnpm gas:push');
}

const projectDir = resolve(REPO_ROOT, 'projects', project);
if (!existsSync(projectDir)) {
  fail(`projects/${project}/ が存在しません。`);
}

const srcDir = resolve(projectDir, 'src');
const distDir = resolve(projectDir, 'dist');
const appsscriptSrc = resolve(projectDir, 'appsscript.json');

if (!existsSync(srcDir)) {
  fail(`projects/${project}/src/ がありません。TypeScript ソースを置いてください。`);
}
if (!existsSync(appsscriptSrc)) {
  fail(
    `projects/${project}/appsscript.json がありません。プロジェクト直下に置いてください。`
  );
}

// 1. clean
rmSync(distDir, { recursive: true, force: true });

// 2. tsc compile: src/ → dist/
const tscArgs = [
  '--outDir', distDir,
  '--rootDir', srcDir,
  '--target', 'ES2020',
  '--module', 'None',
  '--lib', 'ES2020',
  '--types', 'google-apps-script',
  '--strict',
  '--skipLibCheck',
  '--forceConsistentCasingInFileNames',
];
const tsFiles = collectTsFiles(srcDir);
if (tsFiles.length === 0) {
  fail(`projects/${project}/src/ に .ts ファイルがありません。`);
}

const tsc = spawnSync(
  'tsc',
  [...tscArgs, ...tsFiles],
  { stdio: 'inherit', cwd: REPO_ROOT }
);
if (tsc.status !== 0) {
  fail('tsc compile に失敗しました。');
}

// 3. copy appsscript.json → dist/
cpSync(appsscriptSrc, resolve(distDir, 'appsscript.json'));

console.log(`✅ build: projects/${project}/dist/ ready`);
