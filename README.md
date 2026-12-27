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
# npm run dev は起動前にローカルD1の未適用マイグレーションを実行する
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
- backend/src/routes: 業務API
- backend/src/middleware: Firebaseトークン・所有者認可の入口
- backend/src/services: 業務ルール・退会再試行
- backend/src/lib: 入力検証・DB補助・共通レスポンス
- backend/migrations: 初期テーブルおよび機能追加時のD1マイグレーション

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

### 感情イベント・ホームの選考結果確認（Issue #6 / #9）

- ホームではログイン中のユーザーの、実施日が今日以前（日本時間）の結果待ち選考を確認する。選考ステップに実施日を登録しておく。カレンダーに予定を登録しただけでは実施済みとみなさない。
- 「通過した」「不合格だった」から結果日と内容を確認して保存する。「まだ結果待ち」は今回のホーム表示で保留するだけで、DBは更新しない。
- 通過は選考ステップだけを変更し、不合格は選考と親応募の不採用を同じD1バッチで更新する。選考や応募が他の操作で変更された場合は競合として扱う。
- GET /api/v1/applications/pending-results が確認対象を返す。選考・応募の保存APIは、DB上で実際に結果が変わった場合に emotionEvent（passed / offered / rejected / null）を返す。訂正や再保存には演出を返さない。
- 画面では保存後に最新の設定を取得し、感情イベントOFFなら非表示、アニメーションOFFや端末のモーション軽減設定なら静止表示にする。設定取得の失敗で保存自体を失敗扱いにしない。
- DBマイグレーションの追加は不要。


### 相棒・振り返りの強化（Issue #26）

- ホームの相棒は `GET /api/v1/records/buddy-context` で本人の今日の気分、直近3日間（日本時間）の結果、演出設定だけを取得する。会社名・振り返り本文は送信しない。
- 気分が疲れている・つらい場合は休息を優先し、それ以外は選考結果、当日/翌日の未完了面接、良い気分の順にメッセージを選ぶ。気分記録は任意で、ランキング・連続記録の強制はない。
- ひよこの既存ドット絵に応援・休息・面接準備の3パターンを追加。「話しかける」でメッセージが変わる。感情イベントOFFなら状況に基づくメッセージや演出を出さず、アニメーションOFFまたは端末のモーション軽減設定なら動かさない。
- 振り返りの登録・編集・削除と本人のみの参照は既存DBを利用する。新規マイグレーションは不要。回帰テストと模擬APIを使ったブラウザー検証を追加。


### PC・スマートフォンの表示（Issue #7）

- 900px以上では左サイドナビと残りの画面全幅を活用するPCレイアウトに切り替える。コンテンツ領域には固定最大幅を設定しない。900px未満は下部ナビを維持する。
- PCではホームの集計・予定・選考を横並びにし、企業一覧を表形式に変更する。1200px以上で企業の業界・職種も一覧に表示し、企業入力フォームは複数列化する。カレンダーは日付内に予定名を表示し、1120px以上で当日の予定を右側に配置する。広い画面では企業詳細・応募詳細・おへやもさらに列を増やす。
- GitHub Actionsでは認証とAPIのみを架空データに差し替えたブラウザースモークテストを実行する。実際のReact画面を320〜2560pxの11画面幅で確認する。画面のはみ出し、PCの画面幅の活用、複数列、カレンダーの予定表示も検証する。本番のFirebase/D1への接続は不要。
- ローカルでブラウザー確認する場合（Node.js 24）：
  ```sh
  cd frontend
  npm ci
  npm install --no-save --package-lock=false playwright@1.51.1
  npx playwright install chromium
  cd ..
  node tests/browser/smoke.mjs
  ```

### 就活管理機能の拡張（Issue #17〜#31）

- カレンダーの面接予定から、実施確認を経て選考履歴を作成・連携できる。結果は選考履歴で管理する。
- 応募詳細に選考の進捗と直近予定、ホームに期限リマインダー、ToDo、企業一覧に絞り込み・比較、面接記録検索、分析、振り返り、CSV出力を追加。
- リマインダーはアプリ内表示のみ。Googleカレンダーは登録画面を開く方式で、双方向同期ではない。開始時刻のみの予定は1時間として渡す。
- Googleログイン・既存アカウントへの連携には、Firebase AuthenticationでGoogleプロバイダーを有効にし、使用するドメインを承認する必要がある。同じメールアドレスを別UIDで管理しない設定も確認すること。実環境でのログイン・連携・退会テストを行うまでは提供済みとみなさない。

#### 更新手順

新しいテーブルと列を使用するため、既存のDBを削除せずにマイグレーションを適用する。開発サーバーを停止してからルートで以下を実行する。

```sh
cd frontend
npm ci
npm run build
cd ../backend
npm ci
# npm run dev は起動前にローカルD1の未適用マイグレーションを実行する
npm run dev
```

本番DBへのマイグレーション適用とデプロイは、バックアップ・ステージングでの受入確認の後に別途実施する。

#### PR #32時点の検証と残課題

- Node.js 24 の `node --experimental-transform-types --test tests/*.test.mjs` で新しいSQLite・入力検証・CSV等の回帰テストを実行できる。
- FirebaseとCloudflare D1の実環境での受入確認は別途必要。
- 添付ファイルのストレージ、キャラクター素材・演出の拡充、既存コード全体のrepository/service分離は別途対応する。


### 予定・ToDo・カレンダーが取得できない場合

PR #32で `0002_workflow.sql`（予定・選考の連携、ToDo、通知）、`0003_company_conditions.sql`、`0004_reflections.sql` が追加された。古いDBのままでは予定・カレンダーの `schedule_id` や `tasks` テーブルが存在せず、取得APIが失敗する。

`backend` で開発サーバーを停止し、次を実行する。

```sh
npx wrangler d1 migrations list devpath-db --local
npm run db:migrate:local
npm run dev
```

通常は `npm run dev` の predev が未適用のローカルマイグレーションを適用するので、手動実行は不要。失敗した場合は起動せず、エラーを確認する。過去にSQLを直接実行したためマイグレーション履歴がない場合などは、データを削除してやり直さず、実際のスキーマと履歴を確認する。本番D1には自動適用しない。

APIが `503 DB_SCHEMA_MISMATCH` を返す場合はDBの構成とマイグレーション履歴を確認する。マイグレーション済みでもエラーが続く場合は、ブラウザーのNetworkでリクエストURL・HTTPステータス・レスポンスのerror.codeを確認する（Authorizationやトークンは共有しない）。


### ホームの不合格キャラクター食事イベント

- 新規の不合格・不採用が確定すると、本人のホームに未消化の応募キャラクターを最大4件ずつ表示する。記録済みの過去の不採用や訂正、再保存では新規イベントを作らない。
- ドラッグ＆ドロップ（マウス・タッチ）またはタップ・キーボード操作で相棒に食べさせる。企業・応募・選考の記録は削除しない。
- GET /api/v1/records/buddy-food と POST /api/v1/records/buddy-food/:id/eat は本人の未消化イベントのみを対象とする。消化状態はDBに保持し、再表示と重複消費を防止する。
- 感情イベントOFFでは表示・新規登録・消費を行わない。アニメーションOFFまたは端末のモーション軽減時は静止状態で結果を表示する。
- 新規マイグレーション `0005_buddy_food.sql` が必要。ローカルは backend の npm run dev の事前処理で適用される。リモートはデプロイ前に適用する。
