# DevPath

就活管理とメンタルサポートのWebアプリ。設計書は document/ を参照。

## 開発環境

- Node.js（既存Viteの要求バージョンに対応した22系以降）
- Firebase Authentication（メール/パスワードを有効化）
- Cloudflare D1 / Wrangler

```sh
cd frontend
npm install
# .env.example を .env.local にコピーし、Firebase Web設定を入力
npm run build
cd ../backend
npm ci
# .dev.vars.example を .dev.vars にコピーし、Firebase設定を入力
npx wrangler d1 migrations apply devpath-db --local
npm run dev
```

http://localhost:8787 で同一Originの画面とAPIを起動。フロントを個別に開発する場合は別ターミナルで frontend の npm run dev を実行。

## 構成

- frontend/src/features: 認証、ホーム、企業、応募・選考、予定、おへや、設定
- frontend/src/components: 共通UI、レイアウト
- frontend/src/hooks: データ取得
- frontend/src/lib: Firebase、APIクライアント、定数
- frontend/src/types: ドメイン型
- frontend/public/characters: 仮のドット絵SVG
- backend/src/routes: 24本の業務API
- backend/src/middleware: Firebaseトークン・所有者認可の入口
- backend/src/services: 退会再試行
- backend/src/lib: 入力検証・DB補助・共通レスポンス
- backend/migrations: 既存の7テーブルDDL

## 退会と公開前の注意

退会は専用の開発Firebaseプロジェクトで検証すること。サービスアカウントに必要最小限のユーザー削除権限を付与し、メールと秘密鍵はWorker Secretsに登録する。秘密鍵をGitに保存しない。設定がない場合は退会を拒否する。5分間隔Cronで失敗ジョブを再試行する。失敗監視、保持期限、再試行上限は公開前に決定する。

本番では開発用とは別のFirebase/D1を用意し、wrangler.jsoncのバインディングを確認する。リモートマイグレーション、デプロイは未実施。npm installで更新されるfrontend/package-lock.jsonも確認してコミットすること。

## 検証状況

コード実装段階。依存関係の取得、ビルド、ブラウザ・Firebase・D1の結合試験は未実施。設計書T01〜T20を実行してから公開する。仮キャラID/素材、部屋の配置、訂正チェック、未来応募日の拒否、退会Cronは保留事項に対する暫定実装。カレンダーは独自月表示。画面はデザイン資料を参考にしたもので完全一致ではない。
