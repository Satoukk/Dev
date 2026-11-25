DEVELOPMENT BASELINE • 2026.11.18

# DevPath 統合詳細設計書

要件定義 / 画面設計 / API設計 / DB設計 / 認証・運用 / 受入テスト

文書バージョン：v2.1 \| 基準日：2026年11月18日 \| 状態：実装前・設計統合版

本書は、これまで合意した仕様を一元化した開発用ベースラインです。確定事項と設計案・保留事項を区別します。コードやSQLの実装・Cloudflare本番環境での検証が完了したことを意味しません。

| **区分**   | **定義**                               |
|------------|----------------------------------------|
| 【確定】   | ユーザーが明示的に採用した仕様         |
| 【設計案】 | 実装方針として推奨するが最終調整が必要 |
| 【保留】   | 未決定・追加検証が必要な事項           |

# 目次

1\. 製品概要・MVP

2\. 技術構成・デプロイ

3\. ドメイン・業務ルール

4\. 画面詳細設計

5\. API共通仕様・エンドポイント

6\. DB詳細設計（7テーブル）

7\. 認証・認可・退会

8\. 演出・相棒

9\. 非機能要件・運用

10\. 受入テスト・開発順

11\. 未決定事項・変更履歴

付録A. 代表APIペイロード

付録B. SQLマイグレーション要点

# 1. 製品概要・MVP

DevPathは、企業・応募・選考・予定を管理しながら、ドット絵キャラクターと演出によって就活の心理的負担を和らげるWebアプリ。【確定】就活管理とメンタルサポートを同等に重視し、RPGや自由入力AIチャットにはしない。

| **MVPに含める12機能** | **概要**                               |
|-----------------------|----------------------------------------|
| 認証                  | ログイン、新規登録、メール確認、再設定 |
| 企業CRUD              | 登録・一覧・検索・編集・削除           |
| 4つのおへや           | 第一志望／第二志望／興味あり／応募済み |
| 8種類のキャラクター   | 企業別にキャラを選択                   |
| 応募・選考管理        | 複数応募・自由な選考段階・結果         |
| 応募日数              | 選考中の経過／終了後の確定日数         |
| カレンダー            | 面接・説明会・ES締切・その他           |
| 感情イベント          | 結果確定後の自動演出                   |
| ストレス解消          | 企業キャラを食べる・飛ばす等           |
| 相棒メッセージ        | ホーム内の短い定型メッセージ           |
| 設定                  | プロフィール・演出ON/OFF               |
| アカウント削除        | Firebase/D1双方の削除                  |

【確定】MVP全体の完成後に公開。Googleログイン、企業比較、キャラ種類の拡張は将来機能。ToDo、キャラレベル育成、自由会話AI、ネクタイ・乾杯イベントはMVP対象外。

# 2. 技術構成・デプロイ

| **レイヤー**   | **採用技術**                     | **確定度** |
|----------------|----------------------------------|------------|
| Frontend       | React + Vite + TypeScript        | 【確定】   |
| 画面遷移       | React Router等                   | 【設計案】 |
| UI             | CSS Modules                      | 【確定】   |
| アニメーション | Motion for React                 | 【確定】   |
| カレンダーUI   | FullCalendar                     | 【設計案】 |
| Backend        | Hono + TypeScript                | 【確定】   |
| DB             | Cloudflare D1（SQLite）          | 【確定】   |
| 認証           | Firebase Authentication          | 【確定】   |
| Hosting        | Cloudflare Workers・1 Worker構成 | 【確定】   |
| 開発・展開     | Wrangler / GitHub                | 【設計案】 |

【確定】Viteが生成する静的アセットとHonoの /api/v1/\* を同一Cloudflare Worker・同一Originから公開する。ソースはfrontend/backendに分けてもよい。Firebase Authenticationのみ外部サービスへアクセスする。

Browser → Cloudflare Worker ┬→ React/Vite static assets

└→ Hono /api/v1/\* → D1

Browser → Firebase Authentication (sign in / token)

【設計案】API以外のフロントルートはSPAのindex.htmlへフォールバック。Worker Secrets/BindsでD1・Firebase設定を管理。開発／本番はFirebase ProjectおよびD1データを分離する。

# 3. ドメイン・業務ルール

## 3.1 企業

- 【確定】必須は企業名・キャラクター。任意はおへや、URL、業界、職種、メモ、応募日。

- 【確定】おへやコード：first_choice／second_choice／interested／applied。未所属はNULL。応募状態とは独立し、自動で部屋は変更しない。

- 【確定】企業登録フォームは応募日入力時のみ、応募名・応募区分を追加表示する。応募日なしではapplicationsを作成しない。

- 【確定】企業登録と初回応募の同時作成は原子的に保存する。

## 3.2 応募

| **規則**         | **仕様**                                       |
|------------------|------------------------------------------------|
| 件数             | 1企業に0～N件応募可能                          |
| 応募作成時必須   | applicationLabel / applicationType / appliedOn |
| 応募区分         | main / internship / other                      |
| ステータス       | in_progress / offered / rejected / withdrawn   |
| 手動操作         | 4状態はいつでも相互変更可能                    |
| 代表応募         | 応募日が最新の応募。終了済みでもその応募       |
| 終了日           | 終了状態への移行時、日本時間の当日を自動入力   |
| 選考中に復帰     | ended_onをNULL                                 |
| 同じ状態の再保存 | ended_onは書き換えない                         |
| 経過日数         | 進行中＝今日−応募日、終了済＝終了日−応募日     |

【設計案】応募日が同一ならcreated_at DESC、id DESCで代表応募を一意に決定。入力する過去の応募日が今日より後になる場合や、終了日より後になる場合の扱いはバリデーションを要整理。

## 3.3 選考

- 【確定】段階名は自由入力。結果はpending／passed／failed。過去の選考記録も編集可能。

- 【確定】選考記録を新しくfailedに変更した場合、親応募もrejectedに変更し、必要に応じ終了日を当日設定。原子的に更新する。

- 【確定】failed→passed/pendingの訂正では、親応募は自動復帰しない。必要なら応募状態を手動で変更。

- 【確定】不合格の選考記録を削除しても、親応募のrejectedを維持する。削除確認ダイアログ必須。

- 【確定】内定・辞退済み応募の選考結果を不合格に変更する場合、確認を経て選考failedと親応募rejectedを更新。

- 【確定】旧ステータスの変更履歴は保存しない。誤登録の訂正では感情イベントを発火させない。

## 3.4 削除連動

| **削除対象**     | **連動仕様**                                                       |
|------------------|--------------------------------------------------------------------|
| 企業             | 応募、選考、企業関連予定も削除                                     |
| 応募単体         | 選考記録を削除。予定は残しapplication_idだけNULL、company_idは維持 |
| 選考記録         | 応募statusは変更しない                                             |
| 予定             | 企業・応募へ影響なし                                               |
| ユーザー（退会） | D1に属する業務データを削除、Firebaseの認証ユーザーも削除           |

# 4. 画面詳細設計

| **画面**       | **URL例**                       | **表示・操作仕様**                                       |
|----------------|---------------------------------|----------------------------------------------------------|
| ログイン・登録 | /login、/signup                 | メール＋パスワード、確認メール、パスワード再設定         |
| メール確認     | /verify-email                   | 確認案内・認証情報の再取得                               |
| ホーム         | /                               | 相棒・導線・直近予定。詳細配置は保留                     |
| 企業一覧       | /companies                      | 企業名検索・部屋フィルター・ページネーション             |
| 企業登録       | /companies/new                  | 企業名・8キャラ。応募日入力時は応募名／区分も追加        |
| 企業詳細       | /companies/:id                  | 情報、代表応募、経過日数、応募履歴、編集・削除・応募追加 |
| 企業編集       | /companies/:id/edit             | 企業属性の部分更新。応募の編集は別画面                   |
| 応募作成       | /companies/:id/applications/new | 応募名・区分・応募日必須、職種・メモ任意                 |
| 応募・選考     | /applications/:id               | 応募編集、選考の追加・編集・削除、結果変更               |
| カレンダー     | /calendar                       | 月表示＋選択日一覧。手動登録、モーダル編集               |
| 設定           | /settings                       | 表示名・卒業年、演出ON/OFF、まとめて保存、ログアウト確認 |
| おへや         | /rooms                          | 4室の存在は確定、レイアウト・移動UI・表示件数は保留      |

## 4.1 企業詳細・応募詳細

企業詳細は企業ヘッダー（キャラ／企業名／部屋）、属性、最新応募、応募履歴を表示。応募がなければ「応募前」「応募を追加」を表示。応募詳細には各選考の実施日・結果・質問・回答・メモを表示。

【確定】企業削除は応募・予定の消失も明記した確認を挟む。選考結果の不合格更新は親応募へ連動し、過去訂正では演出なし。

## 4.2 カレンダー

【確定】月表示、タップした日の予定一覧、登録／編集はモーダル、手動登録。予定種類：面接（interview）／説明会（info_session）／ES締切（es_deadline）／その他（other）。応募選択時に所属企業を自動セット。終了時刻は開始時刻があっても任意。

## 4.3 設定・ログイン

【確定】設定は「保存」ボタンでまとめて保存。卒業予定年フィールドを表示し、ログアウト時は確認ダイアログ。メール確認が完了するまで業務画面は使用不可。ログイン後は安全なアプリ内の元画面に戻り、なければホーム。

## 4.4 バリデーション基準

| **対象**           | **基準（設計案を含む）**                       |
|--------------------|------------------------------------------------|
| 企業名             | 1～200文字、空白のみ不可                       |
| キャラクター       | 実際に採用する8 IDに限定（具体ID一覧は要確定） |
| URL                | 入力時はhttp/https URL、最大2048文字案         |
| 業界／職種         | 各最大100文字                                  |
| 応募名             | 1～100文字                                     |
| 選考名             | 1～100文字                                     |
| 予定タイトル       | 1～200文字                                     |
| メモ               | 各所最大2000文字                               |
| 選考質問／回答     | 各最大5000文字                                 |
| 日付               | YYYY-MM-DDかつ実在日付、Asia/Tokyoで解釈       |
| 時刻               | HH:mm（24時間制）、両方あれば終了＞開始        |
| プロフィール表示名 | 1～50文字                                      |
| 卒業予定年         | 4桁の西暦年（許容範囲は要微調整）              |

ReactとHonoの両方で検証する。認可・所有者・関連する企業IDと応募IDの一致はHono側で必須。

# 5. API共通仕様・エンドポイント

## 5.1 共通インターフェース

- Base path：/api/v1。業務APIにはAuthorization: Bearer \<Firebase ID token\>。

- GET/PATCH/POST成功は原則 {"data": ...}。DELETE成功は204 No Content。

- エラーは {"error": {"code": "...", "message": "...", "details": \[...\]}}。detailsは任意。

- HTTPエラー：400 VALIDATION_ERROR／401 UNAUTHORIZED／403 EMAIL_NOT_VERIFIED／404 NOT_FOUND／409 CONFLICT／500 INTERNAL_ERROR。

- 他人のIDは基本404として扱い、存在有無を明かさない。

- 一覧はpage=1・limit=20を基本案とし、検索・roomフィルターに対応。ページ境界と最大limitは最終調整。

## 5.2 API一覧（24エンドポイント）

| **Method** | **Path（/api/v1以下）**     | **用途**                 |
|------------|-----------------------------|--------------------------|
| POST       | /users/me/initialize        | Firebase登録後のD1初期化 |
| GET        | /users/me                   | プロフィール取得         |
| PATCH      | /users/me                   | プロフィール変更         |
| DELETE     | /users/me                   | 退会要求                 |
| GET        | /settings                   | 設定取得                 |
| PATCH      | /settings                   | 設定変更                 |
| GET        | /companies                  | 企業一覧／検索           |
| POST       | /companies                  | 企業作成＋任意で初回応募 |
| GET        | /companies/:id              | 企業詳細                 |
| PATCH      | /companies/:id              | 企業編集                 |
| DELETE     | /companies/:id              | 企業削除                 |
| GET        | /companies/:id/applications | 企業の応募一覧           |
| POST       | /companies/:id/applications | 応募登録                 |
| GET        | /applications/:id           | 応募詳細                 |
| PATCH      | /applications/:id           | 応募情報・状態編集       |
| DELETE     | /applications/:id           | 応募削除                 |
| GET        | /applications/:id/steps     | 選考一覧                 |
| POST       | /applications/:id/steps     | 選考追加                 |
| PATCH      | /steps/:id                  | 選考更新                 |
| DELETE     | /steps/:id                  | 選考削除                 |
| GET        | /schedules                  | 期間で予定取得           |
| POST       | /schedules                  | 予定登録                 |
| PATCH      | /schedules/:id              | 予定編集                 |
| DELETE     | /schedules/:id              | 予定削除                 |

## 5.3 APIの追加ルール

| **API**                   | **ルール**                                                                   |
|---------------------------|------------------------------------------------------------------------------|
| POST /companies           | initialApplicationなし→企業のみ。あり→応募名/区分/応募日を要求し原子的に作成 |
| GET /companies            | ページネーション、search/room条件、最新応募サマリー                          |
| PATCH /companies/:id      | 送信項目のみ変更、nullは任意項目クリア                                       |
| DELETE /companies/:id     | 関連予定までCASCADE                                                          |
| PATCH /applications/:id   | 4ステータス自由変更、終了日に自動当日・選考中でNULL                          |
| DELETE /applications/:id  | 予定application_idをNULL、予定本体は残す                                     |
| PATCH /steps/:id          | 不合格なら親応募をrejected、確認済みの訂正は演出しない                       |
| GET /schedules            | from/toで日付範囲取得、通常月単位                                            |
| POST/PATCH /schedules     | 応募ID指定時はその企業を自動導出し整合性検証                                 |
| PATCH /settings           | 設定値2つをbooleanで更新。画面の保存時に実行                                 |
| POST /users/me/initialize | 同一UIDで再実行可能、プロフィール初期値を上書きしない                        |

# 6. DB詳細設計（7テーブル）

【確定】元の6テーブルを基礎とする。【設計案】退会再試行のためaccount_deletion_jobsを加えた7テーブルSQL（v1.3）が存在。ユーザーがジョブ追加案で設計継続を了承したものの、D1本番での検証と運用確定はこれから。

| **テーブル**          | **主なカラム**                                                                                                 | **関係**                             |
|-----------------------|----------------------------------------------------------------------------------------------------------------|--------------------------------------|
| users                 | id(Firebase UID), display_name, graduation_year, created_at, updated_at                                        | companies/schedules/settingsの親     |
| companies             | id, user_id, name, character_id, room_code, website_url, industry, job_type, memo                              | user → companies (1:N)               |
| applications          | id, company_id, application_label, application_type, position_name, applied_on, status, ended_on, memo         | company → applications (1:N)         |
| selection_steps       | id, application_id, step_name, sort_order, result, performed_on, result_on, questions_text, answers_text, memo | application → steps (1:N)            |
| schedules             | id, user_id, company_id?, application_id?, title, event_type, scheduled_on, start_time?, end_time?, memo       | user必須／companyとapplicationは任意 |
| user_settings         | user_id, events_enabled, animations_enabled                                                                    | user → settings (1:1)                |
| account_deletion_jobs | id, user_id, status, attempt_count, next_retry_at, last_error, created_at, updated_at, completed_at            | userへのFKなし（退会後もジョブ保持） |

## 6.1 外部キーと削除方針

| **親 → 子**                    | **ON DELETE**                  |
|--------------------------------|--------------------------------|
| users → companies              | CASCADE                        |
| users → schedules              | CASCADE                        |
| users → user_settings          | CASCADE                        |
| companies → applications       | CASCADE                        |
| companies → schedules          | CASCADE                        |
| applications → selection_steps | CASCADE                        |
| applications → schedules       | SET NULL (application_idのみ)  |
| users → account_deletion_jobs  | FKは設定しない（ジョブを保持） |

【設計案】schedulesのINSERT/UPDATE Triggerで企業所有者と応募所属企業の一致を検証する。会社・応募の所有者変更はAPIで禁止。created_at/updated_at等はUTC、業務日付はAsia/TokyoのYYYY-MM-DD。

## 6.2 重要なCHECKとインデックス

- applications：選考中ならended_on IS NULL、終了状態ならended_on NOT NULL。

- selection_steps：resultはpending/passed/failed、(application_id,sort_order)をUNIQUE。並び替えは衝突しないアルゴリズムが必要。

- schedules：開始・終了両方ありの場合だけ終了＞開始。

- companies：room_codeは4種類またはNULL。

- 主要インデックス：companies(user_id,name)、companies(user_id,room_code)、applications(company_id,applied_on DESC)、schedules(user_id,scheduled_on)、jobs(status,next_retry_at)。

【注意】日付文字列の実在性・ユーザーの認可・Firebase失効確認・別サービス間の処理はSQL制約だけでは保証できない。Hono側で実装する。

## 6.3 スキーマ検証状況

最新DDL案ファイルは DevPath_0001_initial.sql。前回の設計会話ではSQLite上で削除連動テストを行ったと報告されているが、本書の作成時点でCloudflare D1ローカル／本番への適用確認は行っていない。正式マイグレーションとして採用する前にWranglerで適用試験し、FK/Trigger/ロールバックを確認する。

## 6.4 全テーブルのカラム定義（データ型・制約）

以下は初期DDL案「DevPath_0001_initial.sql（v1.3）」から照合した全7テーブル・65カラムの定義。型・NOT NULL・DEFAULT・PK・FKを掲載。業務ルールに伴うCHECK・UNIQUE・Triggerは各表の下に補足する。

記法：PK＝主キー、FK＝外部キー、NN＝NOT NULL、NULL可＝明示的なNOT NULL指定なし。SQLiteのTEXT PRIMARY KEYは宣言方法によってNULLが許容されうるため、IDを必ず必須にしたい場合は別途 NOT NULL 制約を明示すること。

### 6.4.1 users（5カラム）

| **カラム名**    | **型**  | **制約・初期値** | **説明**                             |
|-----------------|---------|------------------|--------------------------------------|
| id              | TEXT    | PK / NULL可\*    | Firebase UID（認証ユーザーの識別子） |
| display_name    | TEXT    | NULL可           | 表示名                               |
| graduation_year | INTEGER | NULL可           | 卒業予定年                           |
| created_at      | TEXT    | NN               | 作成日時（UTC）                      |
| updated_at      | TEXT    | NN               | 更新日時（UTC）                      |

主なCHECK・FK・注意事項：display_name：NULLまたは前後空白除去で1〜50文字。graduation_year：2000〜2200。D1ではメールアドレス・パスワードを保存しない。

### 6.4.2 companies（11カラム）

| **カラム名** | **型** | **制約・初期値**             | **説明**           |
|--------------|--------|------------------------------|--------------------|
| id           | TEXT   | PK / NULL可\*                | 企業ID（UUID）     |
| user_id      | TEXT   | FK → users.id (CASCADE) / NN | 所有ユーザーUID    |
| name         | TEXT   | NN                           | 企業名             |
| character_id | TEXT   | NN                           | キャラクター識別子 |
| room_code    | TEXT   | NULL可                       | 所属するおへや     |
| website_url  | TEXT   | NULL可                       | 企業URL            |
| industry     | TEXT   | NULL可                       | 業界               |
| job_type     | TEXT   | NULL可                       | 職種               |
| memo         | TEXT   | NULL可                       | 企業メモ           |
| created_at   | TEXT   | NN                           | 作成日時（UTC）    |
| updated_at   | TEXT   | NN                           | 更新日時（UTC）    |

主なCHECK・FK・注意事項：room_code：first_choice / second_choice / interested / applied / NULL。character_idは1〜40文字のDB制約に加えてAPIで許可された8種類に限定。user_idはusers.idへのFK・ON DELETE CASCADE。

### 6.4.3 applications（11カラム）

| **カラム名**      | **型** | **制約・初期値**                 | **説明**             |
|-------------------|--------|----------------------------------|----------------------|
| id                | TEXT   | PK / NULL可\*                    | 応募ID（UUID）       |
| company_id        | TEXT   | FK → companies.id (CASCADE) / NN | 企業ID               |
| application_label | TEXT   | NN                               | 応募名（本選考など） |
| application_type  | TEXT   | NN                               | 応募区分             |
| position_name     | TEXT   | NULL可                           | 応募職種             |
| applied_on        | TEXT   | NN                               | 応募日（YYYY-MM-DD） |
| status            | TEXT   | NN / DEFAULT 'in_progress'       | 応募ステータス       |
| ended_on          | TEXT   | NULL可                           | 終了日（YYYY-MM-DD） |
| memo              | TEXT   | NULL可                           | 応募メモ             |
| created_at        | TEXT   | NN                               | 作成日時（UTC）      |
| updated_at        | TEXT   | NN                               | 更新日時（UTC）      |

主なCHECK・FK・注意事項：application_type：main / internship / other。status：in_progress / offered / rejected / withdrawn。選考中はended_on=NULL、終了状態は必須。ended_onはapplied_on以降。company_idはON DELETE CASCADE。

### 6.4.4 selection_steps（12カラム）

| **カラム名**   | **型**  | **制約・初期値**                    | **説明**                 |
|----------------|---------|-------------------------------------|--------------------------|
| id             | TEXT    | PK / NULL可\*                       | 選考記録ID（UUID）       |
| application_id | TEXT    | FK → applications.id (CASCADE) / NN | 応募ID                   |
| step_name      | TEXT    | NN                                  | 選考段階名               |
| sort_order     | INTEGER | NN                                  | 表示順                   |
| result         | TEXT    | NN / DEFAULT 'pending'              | 選考結果                 |
| performed_on   | TEXT    | NULL可                              | 実施日（YYYY-MM-DD）     |
| result_on      | TEXT    | NULL可                              | 結果判明日（YYYY-MM-DD） |
| questions_text | TEXT    | NULL可                              | 質問内容                 |
| answers_text   | TEXT    | NULL可                              | 回答内容                 |
| memo           | TEXT    | NULL可                              | 選考メモ                 |
| created_at     | TEXT    | NN                                  | 作成日時（UTC）          |
| updated_at     | TEXT    | NN                                  | 更新日時（UTC）          |

主なCHECK・FK・注意事項：result：pending / passed / failed。sort_orderは1以上、(application_id, sort_order)がUNIQUE。application_idはON DELETE CASCADE。質問・回答は各5,000文字以内、メモは2,000文字以内。

### 6.4.5 schedules（12カラム）

| **カラム名**   | **型** | **制約・初期値**                         | **説明**             |
|----------------|--------|------------------------------------------|----------------------|
| id             | TEXT   | PK / NULL可\*                            | 予定ID（UUID）       |
| user_id        | TEXT   | FK → users.id (CASCADE) / NN             | 所有ユーザーUID      |
| company_id     | TEXT   | FK → companies.id (CASCADE) / NULL可     | 関連企業ID           |
| application_id | TEXT   | FK → applications.id (SET NULL) / NULL可 | 関連応募ID           |
| title          | TEXT   | NN                                       | 予定名               |
| event_type     | TEXT   | NN                                       | 予定区分             |
| scheduled_on   | TEXT   | NN                                       | 予定日（YYYY-MM-DD） |
| start_time     | TEXT   | NULL可                                   | 開始時刻（HH:mm）    |
| end_time       | TEXT   | NULL可                                   | 終了時刻（HH:mm）    |
| memo           | TEXT   | NULL可                                   | 予定メモ             |
| created_at     | TEXT   | NN                                       | 作成日時（UTC）      |
| updated_at     | TEXT   | NN                                       | 更新日時（UTC）      |

主なCHECK・FK・注意事項：event_type：interview / info_session / es_deadline / other。時刻は両方入力されたときだけ終了＞開始。company_idはON DELETE CASCADE、application_idはON DELETE SET NULL。INSERT/UPDATE Triggerで所有者・企業と応募の整合を検証。

### 6.4.6 user_settings（5カラム）

| **カラム名**       | **型**  | **制約・初期値**                        | **説明**                        |
|--------------------|---------|-----------------------------------------|---------------------------------|
| user_id            | TEXT    | PK / FK → users.id (CASCADE) / NULL可\* | Firebase UID（ユーザーID）      |
| events_enabled     | INTEGER | NN / DEFAULT 1                          | 感情イベント有効フラグ（0/1）   |
| animations_enabled | INTEGER | NN / DEFAULT 1                          | アニメーション有効フラグ（0/1） |
| created_at         | TEXT    | NN                                      | 作成日時（UTC）                 |
| updated_at         | TEXT    | NN                                      | 更新日時（UTC）                 |

主なCHECK・FK・注意事項：events_enabled、animations_enabledはINTEGER 0/1、どちらもDEFAULT 1。user_idはusers.idへのFK・ON DELETE CASCADE。

### 6.4.7 account_deletion_jobs（9カラム）

| **カラム名**  | **型**  | **制約・初期値**       | **説明**             |
|---------------|---------|------------------------|----------------------|
| id            | TEXT    | PK / NULL可\*          | 退会ジョブID（UUID） |
| user_id       | TEXT    | NN / UNIQUE            | 削除対象Firebase UID |
| status        | TEXT    | NN / DEFAULT 'pending' | 進捗ステータス       |
| attempt_count | INTEGER | NN / DEFAULT 0         | 試行回数             |
| next_retry_at | TEXT    | NULL可                 | 次回再試行日時       |
| last_error    | TEXT    | NULL可                 | 直近の失敗理由       |
| created_at    | TEXT    | NN                     | 作成日時（UTC）      |
| updated_at    | TEXT    | NN                     | 更新日時（UTC）      |
| completed_at  | TEXT    | NULL可                 | 処理完了日時（UTC）  |

主なCHECK・FK・注意事項：status：pending / deleting_d1 / deleting_firebase / retry_wait / completed。attempt_countは0以上。user_idはUNIQUEだがusersへのFKなし（退会後も記録保持）。completedのときcompleted_atが必須。

## 6.5 日付・真偽値・識別子の型ルール

| **対象**                     | **DB型** | **形式・例**                          |
|------------------------------|----------|---------------------------------------|
| 作成日時・更新日時           | TEXT     | UTC ISO 8601 例：2026-11-18T05:00:00Z |
| 応募日・終了日・予定日       | TEXT     | 日本時間の業務日付 YYYY-MM-DD         |
| 開始・終了時刻               | TEXT     | HH:mm 例：14:30                       |
| Firebase UID・UUID           | TEXT     | Firebase UID またはUUID文字列         |
| 感情・演出のON/OFF           | INTEGER  | 1＝ON、0＝OFF                         |
| 卒業予定年・並び順・試行回数 | INTEGER  | 整数                                  |

本資料の列定義はSQL案への整合を目的とする。実在日付・URLの形式検証はHono側で実施し、Cloudflare D1でのマイグレーション／外部キー／Triggerの動作検証は正式適用前に実施する。

# 7. 認証・認可・退会

## 7.1 認証ルール

- 【確定】初回はメール＋パスワード。Googleログインは将来機能。

- 【確定】メール確認が終わるまで業務画面/APIを利用不可。認証用・初期化用操作は必要な範囲で例外とする。

- 【確定】Firebase LOCAL persistenceでログイン維持。認証ロード中はloading。

- 【確定】ログイン後、アプリ内部の安全な元パスへ戻り、なければホーム。

- 【確定】パスワード・IDトークンをD1に保存しない。

## 7.2 Hono認証Middleware

署名・公開鍵・alg(RS256)・iss・aud・exp・iat・subを検証し、通常業務APIでemail_verifiedを確認する。検証したUIDをHono Contextへ保存し、クライアントから送られたuserIdは信頼しない。

SELECT \* FROM companies WHERE id = ? AND user_id = ?;

-- applications/selection_stepsはcompanyまでJOINして所有者確認

【設計案】退会や高リスク操作では再認証の新しさ、トークン失効/削除状態、アクセス停止を追加確認する。単なるJWT署名検証では失効を判定できない点に注意。

## 7.3 退会Sagaと再試行

1.  確認ダイアログ＋必要な再認証で本人確認。

2.  退会ジョブを永続記録（例：pending）。重複要求は同一UIDで冪等化。

3.  退会中の業務API利用を遮断する。

4.  D1のユーザー関連データを削除し、処理段階を記録する。

5.  Firebase管理権限を安全に扱うサーバー側処理でアカウント削除。

6.  双方の削除完了を確認してcompleted。失敗時はretry_waitで再実行。

【保留】自動再試行を担うWorker Cron/Queue、ジョブの再実行間隔、上限、永久失敗時の運用、Firebase管理トークン取得手段、再認証証跡・ステータス管理を最終確定する。ジョブテーブルを作るだけでは自動復旧しない。

# 8. 演出・相棒

| **機能**       | **確定仕様**                                                                 |
|----------------|------------------------------------------------------------------------------|
| 感情イベント   | 応募詳細のオーバーレイ。結果保存成功後に自動再生。訂正や再保存では再生しない |
| ストレス解消   | 企業詳細から手動起動。「食べる」「飛ばす」等。DBデータを変更・削除しない     |
| 相棒           | ホームのみ。ホーム表示時とタップ時に定型メッセージを表示                     |
| 面接が近い判定 | 面接当日または前日（予定データから判定）                                     |
| アセット       | 企業8種＋相棒のドット絵PNG/スプライト。画像は静的ファイル                    |
| 永続化         | event_recordsやbuddy会話テーブルは作らない                                   |

【設計案】イベント発火条件は「保存成功」「直前結果」「訂正操作」をFrontendで整理する。ただし過去状態の監査履歴を持たないため、訂正判定の仕様は画面の操作設計とともに追加確定する必要がある。演出ON/OFFはuser_settingsを参照。

# 9. 非機能要件・運用

| **項目**     | **要件**                                                  |
|--------------|-----------------------------------------------------------|
| 端末         | スマホ／PCのレスポンシブ対応                              |
| 性能         | 通常条件で主要画面3秒以内を目標                           |
| 通信         | HTTPS                                                     |
| セキュリティ | Firebaseトークン検証、UID単位の認可、入力検証、Secret管理 |
| 信頼性       | 通信失敗時の再試行・登録二重送信対策                      |
| DB復旧       | D1の復旧機能を確認し復旧手順を試験                        |
| 日付         | 業務日付Asia/Tokyo、DBタイムスタンプUTC                   |
| エラー       | 共通JSON形式、適切なHTTPステータス                        |
| 環境         | 開発・本番のFirebase/D1を分離                             |
| ログ         | パスワード・IDトークン・機微な面接内容をログに出さない    |

# 10. 受入テスト・開発順

| **No.** | **確認内容**                  | **期待結果**                         |
|---------|-------------------------------|--------------------------------------|
| T01     | 未ログインで企業APIアクセス   | 401                                  |
| T02     | メール未確認で企業APIアクセス | 403                                  |
| T03     | 他ユーザーの企業ID取得        | 404、内容を返さない                  |
| T04     | 企業登録・応募日空            | 企業のみ作成                         |
| T05     | 企業登録・初回応募あり        | 企業/応募が両方成功または両方失敗    |
| T06     | 企業一覧page/limit/検索       | 条件に合ったページ内容               |
| T07     | 同一企業に複数応募            | 過去履歴を保持し最新を代表表示       |
| T08     | 選考failedを登録              | 選考＋親応募が不合格                 |
| T09     | 不合格をpassedに訂正          | 親応募は自動復帰せず演出なし         |
| T10     | 不合格選考記録を削除          | 応募不合格を維持                     |
| T11     | 内定中に選考をfailedへ変更    | 確認後、親応募もrejected             |
| T12     | 応募だけ削除                  | 予定保持、application_id=NULL        |
| T13     | 企業を削除                    | 関連応募・選考・予定を削除           |
| T14     | カレンダーで応募選択          | 企業が自動セット                     |
| T15     | 開始時刻だけ入力              | 登録可能                             |
| T16     | 設定をまとめて保存            | 表示名・卒業年・演出設定反映         |
| T17     | ログアウト                    | 確認後にsignOut、D1情報維持          |
| T18     | 退会途中でFirebase削除失敗    | ジョブに残り、未完了扱い・再試行可能 |
| T19     | ログイン後の元URL復帰         | 安全な内部パスにのみ遷移             |
| T20     | 日付と経過日数                | Asia/Tokyoの基準日で算出             |

## 推奨実装順

7.  DBマイグレーションをローカルD1で適用・検証。

8.  Firebaseログイン・確認メール・Hono認証Middlewareを実装。

9.  企業CRUD・一覧・初回応募同時登録。

10. 応募・選考管理と不合格の原子的更新。

11. カレンダーと関連IDの整合性。

12. 設定・プロフィール・退会ジョブの安全な実装。

13. ホーム・相棒・感情イベント・ストレス解消。

14. 保留中のおへやUIを確定し実装。

15. 結合/異常系/復旧テスト後、全MVP完成を確認して公開。

# 11. 未決定事項・変更履歴

| **優先度** | **残課題**                                       | **状態**         |
|------------|--------------------------------------------------|------------------|
| 最優先     | 退会ジョブ自動再試行・Firebase管理認証・復旧運用 | 【保留】         |
| 高         | Cloudflare D1でのDDL/Trigger/FKの適用検証        | 【未実施】       |
| 高         | 選考の「新規結果確定」と「訂正」の厳密な識別     | 【保留】         |
| 高         | 同時更新・二重登録の競合対策                     | 【設計案】       |
| 中         | ホーム画面のデータ構成・レイアウト               | 【保留】         |
| 中         | おへや画面の表示件数・移動操作                   | 【明示的に保留】 |
| 中         | 正式な8キャラID・ドット絵素材                    | 【保留】         |
| 中         | 設定の別API保存の部分失敗時のUI処理              | 【設計案】       |
| 中         | 会社登録時に未来応募日を認めるか、終日予定の扱い | 【保留】         |
| 中         | 認証の退会処理中アクセス遮断と失効確認           | 【設計案】       |

## 版管理

| **版** | **日付**   | **変更点**                                                                                                 |
|--------|------------|------------------------------------------------------------------------------------------------------------|
| v1.0   | 2026-11-16 | 要件・画面・API・6テーブルDBの総合整理                                                                     |
| v2.0   | 2026-11-18 | React+Viteと1 Worker確定を反映。退会管理ジョブを含む7テーブル案、認証設計、最新APIルール、テスト観点を統合 |
| v2.1   | 2026-11-18 | DB全7テーブル・65カラムの型、PK/FK、NULL、DEFAULT、CHECK補足、日時形式を第6章に追加。                      |

# 付録A. 代表APIペイロード

## 企業＋初回応募

POST /api/v1/companies

{

"name": "株式会社ABC", "characterId": "chick",

"roomCode": "first_choice",

"initialApplication": {"applicationLabel": "本選考",

"applicationType": "main", "appliedOn": "2026-11-16"}

}

## 選考不合格更新

PATCH /api/v1/steps/step-001

{"result":"failed","resultOn":"2026-11-16"}

// 親応募はrejectedへ原子的更新。訂正なら感情演出なし。

## 予定登録

POST /api/v1/schedules

{"title":"一次面接","eventType":"interview",

"scheduledOn":"2026-11-18", "startTime":"14:00",

"endTime":null,"applicationId":"app-001"}

// applicationIdから所属企業を導出し、所有者を検証。

## 共通エラー

{"error":{"code":"VALIDATION_ERROR",

"message":"入力内容を確認してください"}}

# 付録B. SQLマイグレーション要点

正式なDDLの候補は別ファイル DevPath_0001_initial.sql（7テーブル・インデックス・予定整合性Triggerを含む）。本書では主要制約のみ抜粋する。SQL原本を変更する場合、本書との整合性とCloudflare D1上の適用テストを確認すること。

applications.status IN ('in_progress','offered','rejected','withdrawn')

applications.ended_on: in_progress時NULL / それ以外NOT NULL

companies.user_id → users.id ON DELETE CASCADE

applications.company_id → companies.id ON DELETE CASCADE

selection_steps.application_id → applications.id ON DELETE CASCADE

schedules.company_id → companies.id ON DELETE CASCADE

schedules.application_id → applications.id ON DELETE SET NULL

account_deletion_jobs.user_id: unique、usersへのFKなし

文書終端。設計上の確定は実装検証の完了を意味しない。
