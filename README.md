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

## コードの読み方（Issue #4）

画面単位のファイルと入力フォームを分け、イベント処理には handleSave / saveStep などの名前を付ける。

- フロント: features/<機能名>/ に一覧・詳細・フォームを置く。共通UIは components/、フォーム値の取り出しは lib/formData.ts、データ取得は hooks/useResource.ts。
- バック: routes/ は HTTP の受付、validators/ は入力検証、repositories/ は所有者付きDB検索、services/ は業務ルール、lib/ は共通処理。
- APIパス、認可、DBスキーマ、画面遷移は従来仕様を維持する方針。機能・デザイン変更は別Issueで対応する。

### 開発時の整形と確認

ルートから実行する（Node.js 24推奨）。

```sh
npx --yes prettier@3.6.2 --write frontend/src backend/src
node --experimental-transform-types --test tests/*.test.mjs
npm --prefix frontend run build
npm --prefix frontend run lint
```

GitHub Actions に回帰テスト・フロントのビルド/Lint・バックエンド型チェックを追加。Firebase/D1の実際の認証・CRUDは、設計書の受入テストとローカル環境で別途確認すること。

### 企業一覧の応募状態フィルター（Issue #5）

- 「応募状態」と「おへや」は独立した条件。企業名検索と組み合わせて利用できる。
- 複数応募の企業は応募日・作成日時・IDの降順で決まる最新応募の状態を使用する。
- GET /api/v1/companies に任意の status クエリを追加（in_progress / offered、空または省略で全件）。既存の search / room / page / limit も利用できる。
- 応募の状態を更新後、一覧に戻ると最新のデータを取得する。DBマイグレーションの追加は不要。

### 選考結果の登録（Issue #2）

- 企業詳細の「応募状態」または応募詳細から「通過にする」「内定にする」「不採用にする」を選び、対象と変更内容を確認して保存する。
- 複数応募の場合は企業詳細の対象応募を選択（初期値は最新応募）。企業一覧は引き続き最新応募の状態を表示する。
- 通過は既存の結果待ちの選考ステップ、または選考名を入力した新規ステップを対象にする。結果判明日は初期値が今日で変更できる。PATCH /api/v1/steps/:id または POST /api/v1/applications/:id/steps に result: passed を送信する。応募全体の状態・終了日は変更しない。
- 内定・不採用は既存の PATCH /api/v1/applications/:id に status: offered / rejected を送信し、終了日は既存ルールで保存日（日本時間）に設定する。おへやや選考履歴は変更しない。
- 記録の訂正時は演出を行わない。登録済みの内定・不採用ボタンは無効化し、その他の状態変更は既存の編集フォームを使う。

### 職種・業界の選択（Issue #8）

- 企業登録・編集の職種と業界はドロップダウンから選択できる。任意項目のため「未選択」で空にできる。
- 「その他」を選ぶと自由入力欄（100文字以内）を表示し、入力した文字列を保存する。既存の値が選択肢にない場合も自由入力欄に表示する。
- 選択肢は frontend/src/features/companies/companyCategories.ts で管理する。APIの industry / jobType は従来どおり文字列または null で送信するため、DBマイグレーションは不要。
