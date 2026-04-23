# CLAUDE.md

このリポジトリで Claude Code が作業するときの指針。

## リポジトリの性格

- 複数の Google Apps Script (GAS) を 1 つのリポで管理するワークスペース
- 各 GAS は `projects/<name>/` に 1 ディレクトリずつ。`.clasp.json` / `appsscript.json` / `src/*.ts` が同居
- ソースは **TypeScript**。`tools/build.mjs` が `tsc` で `src/*.ts` → `dist/*.js` を生成し、`appsscript.json` もコピー。`clasp` はそれを push する（clasp 3.x は TS を自動トランスパイルしないため）
- `dist/` は `.gitignore` 対象（`pnpm gas:push` のたびに再生成）
- clasp は **3.3 以上**（`--extra-scopes` 前提）。pnpm の devDep として固定
- Node / pnpm は **mise** で管理 (`mise.toml`)

## 基本の開発ループ

Claude Code (Bash) から回すループ:

```bash
PROJECT=<name> pnpm gas:push                # ローカル TS を push
PROJECT=<name> pnpm gas:run <functionName>  # 実行して戻り値を確認
PROJECT=<name> pnpm gas:logs                # 例外時は Cloud Logging
```

- 失敗時は stderr にスタックトレース + 非ゼロ終了。パース不要でそのまま読める
- JSON で処理したい場合は `pnpm gas:run --json <fn>`
- 引数は `pnpm gas:run <fn> -p '[1,2,3]'`

## 新しい GAS を作るとき

```bash
pnpm gas:new <kebab-case-name>
```

- `projects/<name>/` を作り、`clasp create-script` してから **必ずブラウザで GCP 紐付け**が必要
- 紐付けを飛ばすとすべて認証成功でも実行時 `PERMISSION_DENIED` になる
- スクリプト末尾に URL と手順が出るのでその通りに進めてもらう

## 避けるべき落とし穴

- **`clasp push` はリモート全置換**。他人が GAS エディタで直接編集している可能性があるなら、
  必ず `pnpm gas:pull` を先に実行してから編集
- **時刻条件スキップ版の関数を本番に残さない**。「毎日 10 時にしか送らないリマインドの時刻チェックを外したテスト関数」が残っていると、
  GAS エディタから誰かが手動で実行した瞬間に本番通知が飛ぶ。検証時は
  (a) 送信せず文字列だけ返すプレビュー関数、または
  (b) テストデータを用意して本番関数を呼ぶ、の 2 パターンで済ませる
- **使い捨て関数は `_` 始まりのファイル** (`_debugTools.ts` など) に分離。検証後は `rm` → `pnpm gas:push`
- **`pnpm gas:who` が `(default)` を返した場合**、clasp 内蔵クライアントでログインしている。
  実行スコープが足りないので `clasp logout` → `pnpm gas:login` で再認証

## スクリプトプロパティの使い分け

- **入れる**: Webhook URL / API トークン / DB パスワード / ランタイム状態（最終実行時刻など）
- **入れない**: `prod` / `dev` のような環境フラグ（ソース定数で git 履歴に残す方が追跡しやすい）

## コミット前のチェック

以下が `git status` に混じっていないことを確認:

- `.env`（`.env.example` は OK）
- `node_modules/`
- `*.clasprc.json`（`~/.clasprc.json` もリポには入れない）
- `client_secret*.json`

（`.gitignore` で除外済みだが、念のため）

## ファイル配置の規約

- 1 つの GAS の TypeScript は `projects/<name>/src/*.ts` に置く
- `appsscript.json` は **プロジェクト直下** (`projects/<name>/appsscript.json`)
- `.clasp.json` の `rootDir` は `"dist"`（`pnpm gas:new` がそう作る）
- `dist/` はビルド成果物。**手で編集せず**、`pnpm gas:push` で再生成させる
- 共有ライブラリが欲しくなっても **今は作らない**（GAS Library 機能か、必要になってから symlink を検討）

## よく使うコマンド（再掲）

| 目的 | コマンド |
|---|---|
| 新規 GAS 作成 | `pnpm gas:new <name>` |
| ログイン | `pnpm gas:login` |
| 認証状態確認 | `pnpm gas:who` |
| build のみ | `PROJECT=<name> pnpm gas:build` |
| push (build込み) | `PROJECT=<name> pnpm gas:push` |
| pull | `PROJECT=<name> pnpm gas:pull` |
| 関数実行 | `PROJECT=<name> pnpm gas:run <fn>` |
| ログ | `PROJECT=<name> pnpm gas:logs [--watch]` |
| 型チェック | `pnpm typecheck` |
