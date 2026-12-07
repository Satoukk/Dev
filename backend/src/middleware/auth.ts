import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { JWTPayload } from "jose";


type Bindings = {
    FIREBASE_PROJECT_ID: string;
};

type Variables = {
    uid: string;
};

const JWKS = createRemoteJWKSet(
            new URL(
                "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
            )
        );

export const authMiddleware = createMiddleware<{
    Bindings: Bindings;
    Variables: Variables;
}>(
    async (c, next) => {
        const authorization = c.req.header("Authorization");

        if (!authorization?.startsWith("Bearer ")) {
            return c.json({ message: "認証情報がありません" }, 401);
        }
        const token = authorization.slice(7);
        const projectId = c.env.FIREBASE_PROJECT_ID;
        console.log("確認用ID:",projectId);
        let payload: JWTPayload;

        try{
            const result = await jwtVerify(token, JWKS, {
                issuer: `https://securetoken.google.com/${projectId}`,
                audience: projectId,
                algorithms: ["RS256"],
                requiredClaims: ["sub", "exp", "iat", "auth_time"]
             });

              payload = result.payload;

              if (payload.email_verified !== true) {
                    return c.json({
                        message: "メール認証が完了していません"
                    }, 403);
              }

              const uid = payload.sub;

            if (!uid || uid.length > 128) {
                return c.json({
                    message: "ユーザーIDが不正です"
                }, 401);
            }

            const now = Math.floor(Date.now() / 1000);

            if (
                typeof payload.iat !== "number" ||
                typeof payload.auth_time !== "number" ||
                payload.iat > now ||
                payload.auth_time > now
            ) {
                return c.json({
                    message: "認証時刻が不正です"
                }, 401);
            }

            c.set("uid", uid);

            await next();

        }catch(error){
             console.error("JWT検証エラー:", error);

              return c.json({ message: "認証に失敗しました" }, 401);
        }
    }
);