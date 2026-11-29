
import { Hono } from "hono";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { JWTPayload } from "jose";

// D1の型定義
type Bindings = {
    devpath_db: D1Database;
};

const users = new Hono<{ Bindings: Bindings }>();

// FirebaseのプロジェクトID
const PROJECT_ID = "devpath-dev-9e5cc";

// Firebaseの公開鍵を取得するための設定
const JWKS = createRemoteJWKSet(
    new URL(
        "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
    )
);

// ユーザー初期登録API
users.post("/name", async (c) => {

    // ========================================
    // 1. IDトークンの取得
    // ========================================

    const authorization = c.req.header("Authorization");


    if (!authorization?.startsWith("Bearer ")) {
        return c.json({
            message: "認証情報がありません"
        }, 401);
    }

    const token = authorization.slice(7);


    // ========================================
    // 2. IDトークンの検証
    // ========================================

    let payload: JWTPayload;

    try {
        const result = await jwtVerify(token, JWKS, {
            issuer: `https://securetoken.google.com/${PROJECT_ID}`,
            audience: PROJECT_ID,
            algorithms: ["RS256"],
            requiredClaims: ["sub", "exp", "iat", "auth_time"]
        });

        payload = result.payload;

 } catch (error) {
    console.error("トークン検証エラー", 
        error instanceof Error ? error.message : "不明なエラー"
    );

    return c.json({
        message: "認証に失敗しました"
    }, 401);
}


    // ========================================
    // 3. 認証日時の検証
    // ========================================

    const currentTime = Math.floor(Date.now() / 1000);

    if (
        typeof payload.iat !== "number" ||
        payload.iat > currentTime ||
        typeof payload.auth_time !== "number" ||
        payload.auth_time > currentTime
    ) {
        return c.json({
            message: "認証日時が不正です"
        }, 401);
    }


    // ========================================
    // 4. メール認証状態の確認
    // ========================================

    if (payload.email_verified !== true) {
        return c.json({
            message: "メール認証が完了していません"
        }, 403);
    }


    // ========================================
    // 5. Firebase UIDの取得
    // ========================================

    const uid = payload.sub;

    if (!uid || uid.length > 128) {
        return c.json({
            message: "ユーザーIDが不正です"
        }, 401);
    }


    // ========================================
    // 6. ユーザー名の取得
    // ========================================

    const body = await c.req.json().catch(() => null);
    const displayName = body?.displayName;


    // ========================================
    // 7. ユーザー名のバリデーション
    // ========================================

    if (
        typeof displayName !== "string" ||
        displayName.trim().length === 0 ||
        displayName.trim().length > 50
    ) {
        return c.json({
            message: "ユーザー名が不正です"
        }, 400);
    }


    // ========================================
    // 8. データベースへの登録
    // ========================================

    const now = new Date().toISOString();

    try {
        await c.env.devpath_db.prepare(`
            INSERT INTO users (
                id,
                display_name,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING
        `)
        .bind(uid, displayName.trim(), now, now)
        .run();


        // 9. 登録成功
        return c.json({
            data: {
                initialized: true
            }
        }, 200);

    } catch (error) {
        // 10. DB登録失敗
        console.error("DB登録失敗", error);

        return c.json({
            message: "ユーザー登録に失敗しました"
        }, 500);
    }
});

export default users;
