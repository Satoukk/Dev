
import { Hono } from "hono";
import { authMiddleware } from "../middleware/auth";
import type { AppEnv } from "../types/env";
import { validateCompany } from "../validators/companyValidator";
import { validateApplication } from "../validators/applicationValidator";

const companies = new Hono<AppEnv>();

// 企業一覧取得API
companies.get("/", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const db = c.env.devpath_db;

    const result = await db.prepare(`
        SELECT
            c.id,
            c.name,
            c.industry,
            c.job_type,
            c.room_code,
            a.status
        FROM companies AS c
        LEFT JOIN applications AS a
            ON a.id = (
                SELECT id
                FROM applications
                WHERE company_id = c.id
                ORDER BY applied_on DESC, created_at DESC, id DESC
                LIMIT 1
            )
        WHERE c.user_id = ?
        ORDER BY c.created_at DESC
    `).bind(uid).all();

    return c.json({
        data: result.results
    });
});

// 企業登録API
companies.post("/", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const db = c.env.devpath_db;

    // リクエストデータの取得
    let body: unknown;

    try {
        body = await c.req.json();
    } catch {
        return c.json({
            message: "JSON形式が不正です"
        }, 400);
    }

    // バリデーション
    const validation = validateCompany(body);

    if (!validation.success) {
        return c.json({
            message: validation.message
        }, 400);
    }

    // 検証済みのデータを取得
    const data = validation.data;
    const application = data.initialApplication;

    const companyId = crypto.randomUUID();
    const now = new Date().toISOString();

    try {

        // 企業登録用SQL
        const insertCompany = db.prepare(`
            INSERT INTO companies (
                id,
                user_id,
                name,
                character_id,
                room_code,
                website_url,
                industry,
                job_type,
                memo,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            companyId,
            uid,
            data.name,
            data.characterId,
            data.roomCode,
            data.websiteUrl,
            data.industry,
            data.jobType,
            data.memo,
            now,
            now
        );

        let applicationId: string | null = null;

        if (application !== undefined) {

            applicationId = crypto.randomUUID();

            const insertApplication = db.prepare(`
                INSERT INTO applications (
                    id,
                    company_id,
                    application_label,
                    application_type,
                    applied_on,
                    status,
                    created_at,
                    updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).bind(
                applicationId,
                companyId,
                application.applicationLabel,
                application.applicationType,
                application.appliedOn,
                "in_progress",
                now,
                now
            );

            await db.batch([
                insertCompany,
                insertApplication
            ]);

        } else {

            await insertCompany.run();

        }

        return c.json({
            message: "企業を登録しました",
            data: {
                id: companyId,
                applicationId
            }
        }, 201);

    } catch (error) {

        console.error("企業登録処理に失敗しました", error);

        return c.json({
            message: "企業の登録に失敗しました"
        }, 500);
    }
});


companies.get("/:id", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const companyId = c.req.param("id");
    const db = c.env.devpath_db;

    try {

        const company = await db.prepare(`
            SELECT
                c.id,
                c.name,
                c.character_id,
                c.industry,
                c.job_type,
                c.room_code,
                c.website_url,
                c.memo,
                a.status
            FROM companies AS c
            LEFT JOIN applications AS a
                ON a.id = (
                    SELECT id
                    FROM applications
                    WHERE company_id = c.id
                    ORDER BY applied_on DESC, created_at DESC, id DESC
                    LIMIT 1
                )
            WHERE c.id = ?
                AND c.user_id = ?
        `).bind(companyId, uid).first();

        if (!company) {
            return c.json({
                message: "企業が見つかりません"
            }, 404);
        }

        return c.json({
            data: company
        }, 200);

    } catch (error) {

        console.error("企業詳細取得エラー", error);

        return c.json({
            message: "企業情報の取得に失敗しました"
        }, 500);

    }
});



companies.get("/:id/applications", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const companyId = c.req.param("id");
    const db = c.env.devpath_db;

    try {

        // 企業の存在と所有者を確認
        const company = await db.prepare(`
            SELECT id
            FROM companies
            WHERE id = ?
                AND user_id = ?
        `).bind(companyId, uid).first();

        if (!company) {
            return c.json({
                message: "企業が見つかりません"
            }, 404);
        }

        // 応募情報を取得
        const result = await db.prepare(`
            SELECT
                a.id,
                a.company_id,
                a.application_label,
                a.application_type,
                a.position_name,
                a.applied_on,
                a.status,
                a.ended_on,
                a.memo,
                a.created_at,
                a.updated_at
            FROM applications AS a
            INNER JOIN companies AS c
                ON a.company_id = c.id
            WHERE a.company_id = ?
                AND c.user_id = ?
            ORDER BY
                a.applied_on DESC,
                a.created_at DESC,
                a.id DESC
        `).bind(companyId, uid).all();

        return c.json({
            data: result.results
        }, 200);

    } catch (error) {

        console.error("応募情報取得エラー", error);

        return c.json({
            message: "応募情報の取得に失敗しました"
        }, 500);

    }

});



companies.post("/:id/applications", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const companyId = c.req.param("id");
    const db = c.env.devpath_db;

    // リクエストデータの取得
    let body: unknown;

    try {
        body = await c.req.json();
    } catch {
        return c.json({
            message: "JSON形式が不正です"
        }, 400);
    }

    // バリデーション
    const validation = validateApplication(body);

    if (!validation.success) {
        return c.json({
            message: validation.message
        }, 400);
    }

    const data = validation.data;

    const applicationId = crypto.randomUUID();
    const now = new Date().toISOString();

    try {

        // 企業の存在と所有者を確認しながら応募を登録
        const result = await db.prepare(`
            INSERT INTO applications (
                id,
                company_id,
                application_label,
                application_type,
                position_name,
                applied_on,
                status,
                memo,
                created_at,
                updated_at
            )
            SELECT
                ?,
                id,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?
            FROM companies
            WHERE id = ?
                AND user_id = ?
        `).bind(
            applicationId,
            data.applicationLabel,
            data.applicationType,
            data.positionName,
            data.appliedOn,
            "in_progress",
            data.memo,
            now,
            now,
            companyId,
            uid
        ).run();

        // 登録されたデータが0件の場合
        if (result.meta.changes === 0) {
            return c.json({
                message: "企業が見つかりません"
            }, 404);
        }

        return c.json({
            message: "応募情報を登録しました",
            data: {
                id: applicationId,
                companyId: companyId
            }
        }, 201);

    } catch (error) {

        console.error("応募情報登録エラー", error);

        return c.json({
            message: "応募情報の登録に失敗しました"
        }, 500);

    }

});


export default companies;
