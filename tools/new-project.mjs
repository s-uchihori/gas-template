#!/usr/bin/env node
// Scaffold a new GAS project under projects/<name>/.
//   - validate name (kebab-case)
//   - require .env GCP_PROJECT_ID
//   - refuse if projects/<name>/ already exists
//   - lay out src/main.ts (TS), appsscript.json (at project root), README.md
//   - run `clasp create-script --type standalone --rootDir .`
//   - replace the clasp-default appsscript.json with our full-scope version
//   - update .clasp.json: rootDir="./dist" (build output), inject projectId

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO_ROOT = resolve(new URL('..', import.meta.url).pathname);

function fail(message) {
  console.error(`❌ ${message}`);
  process.exit(1);
}

const name = process.argv[2];
if (!name) {
  console.error('Usage: pnpm gas:new <project-name>');
  console.error('  <project-name>: kebab-case (英数字とハイフンのみ、先頭は英字)');
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]*$/.test(name)) {
  fail(
    `invalid name: "${name}"\n` +
      '  kebab-case (^[a-z][a-z0-9-]*$) のみ許可。例: hello-world, my-bot'
  );
}

const gcpProjectId = process.env.GCP_PROJECT_ID;
if (!gcpProjectId || gcpProjectId === 'your-gcp-project-id') {
  fail(
    '.env の GCP_PROJECT_ID が未設定です。\n' +
      '  cp .env.example .env してから実 GCP プロジェクト ID を書いてください。'
  );
}

const projectDir = resolve(REPO_ROOT, 'projects', name);
if (existsSync(projectDir)) {
  fail(
    `projects/${name}/ が既に存在します。\n` +
      '  別の名前にするか、既存ディレクトリを削除してから再実行してください。'
  );
}

const srcDir = resolve(projectDir, 'src');
mkdirSync(srcDir, { recursive: true });

const appsscript = {
  timeZone: 'Asia/Tokyo',
  dependencies: {},
  exceptionLogging: 'STACKDRIVER',
  runtimeVersion: 'V8',
  executionApi: { access: 'MYSELF' },
  oauthScopes: [
    'https://www.googleapis.com/auth/script.scriptapp',
    'https://www.googleapis.com/auth/script.external_request',
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/datastore',
    'https://www.googleapis.com/auth/sqlservice',
    'https://www.googleapis.com/auth/chat.messages',
  ],
};

const mainTs = `function helloWorld(): string {
  const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  return \`Hello from ${name}! time=\${now}\`;
}
`;

const projectReadme = `# ${name}

このGASの目的・機能メモ。

## 開発ループ

\`\`\`bash
PROJECT=${name} pnpm gas:push                 # ソースを反映
PROJECT=${name} pnpm gas:run helloWorld       # 関数を実行
PROJECT=${name} pnpm gas:logs --watch         # ログを見る
\`\`\`
`;

writeFileSync(resolve(srcDir, 'main.ts'), mainTs);
writeFileSync(resolve(projectDir, 'README.md'), projectReadme);

console.log(`ℹ️  scaffolded projects/${name}/ (src/main.ts, README.md)`);
console.log(`ℹ️  running clasp create-script --type standalone --title ${name} --rootDir .`);

const result = spawnSync(
  'clasp',
  ['create-script', '--type', 'standalone', '--title', name, '--rootDir', '.'],
  { cwd: projectDir, stdio: 'inherit' }
);
if (result.status !== 0) {
  fail(
    `clasp create-script に失敗しました。\n` +
      '  pnpm gas:login が完了しているか、.env の GCP_PROJECT_ID が正しいか確認してください。'
  );
}

// clasp が作った空の appsscript.json を、フルスコープ版で上書き
writeFileSync(
  resolve(projectDir, 'appsscript.json'),
  `${JSON.stringify(appsscript, null, 2)}\n`
);

const claspJsonPath = resolve(projectDir, '.clasp.json');
if (!existsSync(claspJsonPath)) {
  fail(`.clasp.json が生成されませんでした: ${claspJsonPath}`);
}
const claspConfig = JSON.parse(readFileSync(claspJsonPath, 'utf8'));
// build 出力の dist/ を push 対象にする
claspConfig.rootDir = 'dist';
claspConfig.projectId = gcpProjectId;
writeFileSync(claspJsonPath, `${JSON.stringify(claspConfig, null, 2)}\n`);

const scriptId = claspConfig.scriptId ?? '<scriptId>';

console.log('\n✅ scaffold done.');
console.log('\nNext steps:');
console.log(`  1. ブラウザで https://script.google.com/d/${scriptId}/edit を開く`);
console.log('  2. 歯車アイコン → Google Cloud Platform プロジェクト → プロジェクトを変更');
console.log(`     プロジェクト番号 (数字のみ) を入力して保存`);
console.log(`     ※ プロジェクトID (${gcpProjectId}) ではなく、コンソールで隣に表示される「プロジェクト番号」`);
console.log(`  3. PROJECT=${name} pnpm gas:push       # tsc build + clasp push`);
console.log(`  4. PROJECT=${name} pnpm gas:run helloWorld`);
console.log(`  5. PROJECT=${name} pnpm gas:logs`);
