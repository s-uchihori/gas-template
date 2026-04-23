# hello-world

動作確認用サンプル GAS。`helloWorld()` が現在時刻を含む文字列を返すだけ。

このディレクトリにはまだ `.clasp.json` がない。以下のどちらかで GAS を紐づける:

- **新しい GAS を作る**: 一度 `rm -rf projects/hello-world/` してから `pnpm gas:new hello-world`
- **既存 GAS に紐づける**: `cd projects/hello-world && clasp clone-script <scriptId> --rootDir .`
  して取得した `.clasp.json` を次のように編集
  - `rootDir` を `"dist"` に変更
  - `projectId` に `.env` の `GCP_PROJECT_ID` を追記

紐付け後:

```bash
PROJECT=hello-world pnpm gas:push       # tsc build + clasp push
PROJECT=hello-world pnpm gas:run helloWorld
PROJECT=hello-world pnpm gas:logs
```
