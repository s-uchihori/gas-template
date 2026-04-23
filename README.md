# gas-template

複数の Google Apps Script (GAS) を 1 リポジトリで管理し、Claude Code から
`push` → `run` → `logs` のループを自律で回すための **テンプレートリポジトリ**。

- 使い方: GitHub の **Use this template** ボタンから新しいリポジトリを作成

## このテンプレートが前提にしているもの

- **Node 22 / pnpm 10**（`mise.toml` で固定。`mise` があれば自動で切替）
- **clasp 3.3 以上**（`--extra-scopes` / TypeScript を使うためビルド層は自前）
- 自前の Google Cloud プロジェクトと **Desktop 型** OAuth クライアント
  （clasp 内蔵クライアントは関数実行スコープが足りないので使わない）

## Quick start

```bash
# 1. このテンプレートから自分のリポジトリを作り clone
# 2. 以下を実行
cp .env.example .env                              # GCP_PROJECT_ID を書く
cp .clasp-scopes.txt.example .clasp-scopes.txt    # 必要ならスコープを足す
mise install                                      # Node 22 + pnpm 10
pnpm install                                      # clasp 3.3 など
pnpm gas:login                                    # ブラウザで OAuth 承認
pnpm gas:new my-first-gas                         # GAS を 1 つ作る
# → 出てくる URL をブラウザで開き、GCP プロジェクト紐付けを行う
PROJECT=my-first-gas pnpm gas:push
PROJECT=my-first-gas pnpm gas:run helloWorld
```

初回セットアップの詳細は下の「初回セットアップ」を参照。

## 構成

```
gas/
├── mise.toml                 # Node 22 + pnpm 10
├── package.json              # @google/clasp@^3.3.0 など devDep
├── tsconfig.json             # projects/**/src/**/*.ts を型チェック
├── .clasp-scopes.txt.example # cp してから使う共通スコープ一覧
├── .env.example              # GCP_PROJECT_ID など
├── tools/
│   ├── login.mjs             # pnpm gas:login
│   ├── new-project.mjs       # pnpm gas:new <name>
│   └── build.mjs             # pnpm gas:build (tsc → dist/)
└── projects/
    └── <name>/
        ├── .clasp.json       # rootDir="dist", scriptId, projectId
        ├── appsscript.json   # 実行スコープと executionApi.access:MYSELF
        ├── src/              # ここに TypeScript で GAS コードを書く
        │   └── main.ts
        └── dist/             # tsc 出力（gitignore。gas:push 時に生成）
            ├── appsscript.json   # 自動コピー
            └── main.js
```

> clasp 3.x は TypeScript 自動トランスパイルを持たないため、`tools/build.mjs` が
> `tsc` で `src/*.ts` → `dist/*.js` を生成し、`appsscript.json` を dist へコピーしたうえで
> `clasp push` する構成になっています。`pnpm gas:push` がこの一連をまとめて実行します。

## 初回セットアップ

### 1. GCP プロジェクトと OAuth クライアント

1. Google Cloud Console で新規プロジェクトを作成
2. 「APIとサービス」→「ライブラリ」で **Apps Script API** を有効化
3. 「認証情報」→「OAuth クライアント ID を作成」→ **アプリケーションの種類 = デスクトップ アプリ**
4. 生成された JSON をダウンロード

> ⚠️ 種類は必ず **デスクトップ**。Web アプリで作ると `redirect_uri_mismatch` で失敗します。

### 2. クライアント JSON をローカルに配置

```bash
mkdir -p ~/.config/claude-gas
mv ~/Downloads/client_secret_*.json ~/.config/claude-gas/client_secret.json
chmod 600 ~/.config/claude-gas/client_secret.json
```

### 3. `.env` と `.clasp-scopes.txt` を用意

```bash
cp .env.example .env
# エディタで GCP_PROJECT_ID を記入（数字のプロジェクト番号ではなく英数字ハイフンのID）

cp .clasp-scopes.txt.example .clasp-scopes.txt
# Sheets / Chat / Drive などを使わないプロジェクトなら不要なスコープを削ってよい
```

どちらも gitignore 済み（テンプレ側では `.example` のみコミット）。

### 4. tool chain をインストール

```bash
mise install       # 初回だけ。Node 22 + pnpm 10 を取得
mise trust         # mise.toml を信頼登録（初回プロンプトで聞かれる）
pnpm install       # clasp 3.3 / typescript / @types/google-apps-script を取得
```

### 5. clasp にログイン

```bash
pnpm gas:login
```

- 既存の `~/.clasprc.json` があれば自動で `clasp logout`
- `~/.config/claude-gas/client_secret.json` を使って login
- 最後に `clasp show-authorized-user` を叩いて `(user-provided)` を確認

### 6. 新しい GAS を作る

```bash
pnpm gas:new my-first-gas
```

スクリプト末尾に URL とブラウザ手順が出る:

1. `https://script.google.com/d/<scriptId>/edit` を開く
2. 歯車アイコン → **Google Cloud プロジェクト** → **プロジェクトを変更**
3. 自分の GCP プロジェクト **番号**（数字）を入れて保存

この 1 回だけブラウザを開けば、以降はローカル操作のみで完結する。

### 7. 動作確認

```bash
PROJECT=my-first-gas pnpm gas:push
PROJECT=my-first-gas pnpm gas:run helloWorld
# => "Hello from my-first-gas! time=2026-04-23 ..."

PROJECT=my-first-gas pnpm gas:logs
```

## コマンド一覧

| コマンド | 目的 |
|---|---|
| `pnpm gas:login` | 古い clasprc を消して自前 OAuth + extra-scopes で再ログイン |
| `pnpm gas:new <name>` | `projects/<name>/` を生成し clasp で新規GAS作成まで |
| `PROJECT=<name> pnpm gas:build` | `src/*.ts` → `dist/*.js` を生成（push 前の手動確認用） |
| `PROJECT=<name> pnpm gas:push` | build → `clasp push -f`（`-f` でリモートを上書き確定） |
| `PROJECT=<name> pnpm gas:pull` | リモートGASの最新を取得（他人が触った直後は必ず） |
| `PROJECT=<name> pnpm gas:run <fn>` | 関数を実行し戻り値を stdout に出力 |
| `PROJECT=<name> pnpm gas:logs` | Cloud Logging の直近ログ |
| `PROJECT=<name> pnpm gas:logs --watch` | ストリーム監視 |
| `PROJECT=<name> pnpm gas:status` | push 対象ファイルを確認 |
| `pnpm gas:who` | 現在の認証状態 (`(user-provided)` を確認) |
| `pnpm typecheck` | `projects/**/src/**/*.ts` を tsc でチェック |

関数に引数を渡す:

```bash
PROJECT=my-first-gas pnpm gas:run sum -p '[1,2,3]'
PROJECT=my-first-gas pnpm gas:run --json inspectSheet | jq '.rowCount'
```

## トラブルシュート

### `pnpm gas:run` が `PERMISSION_DENIED` で落ちる

- GAS を自分の GCP プロジェクトに**紐付け忘れ**ていないか確認（初回手順 6-2）
- `pnpm gas:who` で `(user-provided)` になっていることを確認。`(default)` なら `pnpm gas:login` やり直し

### `pnpm gas:run` が `Unable to run script function.` で止まる

- `appsscript.json` の `oauthScopes` と、`pnpm gas:login` のスコープが**両方**必要
- スコープを追加したら `clasp logout` → `pnpm gas:login` で再ログイン

### `pnpm gas:logs` が `GCP project ID is not set` と言う

- 対象プロジェクトの `.clasp.json` に `projectId` が無い
- `pnpm gas:new` で作ったものは自動で入るはず。手動で作った場合は追記

### `clasp push` の差分挙動

`push -f` は **リモートを全置換** する。別の人が GAS エディタで直接編集している可能性があるなら、
必ず先に `pnpm gas:pull` で最新を取得してから編集する。

## 運用ルール

- **時刻条件スキップ版のテスト関数は本番に残さない**（GAS エディタから手動実行で本番暴発するため）
- **使い捨て関数は `_debugTools.ts` 等 `_` 始まりに分離**し、検証後 `rm` → `gas:push`
- **秘密情報はスクリプトプロパティ**に置く（Webhook URL, API トークン等）。ソース直書き / 環境変数より GAS のライフサイクルに合う
- **環境フラグ (`prod`/`dev`) はソース定数**（プロパティに入れると切替履歴が git で追えなくなる）
