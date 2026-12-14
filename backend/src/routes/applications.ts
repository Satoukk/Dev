
import { Hono } from "hono";

import { authMiddleware } from "../middleware/auth";
import type { AppEnv } from "../types/env";
import { validateSelectionStep } from "../validators/selectionStepValidator";

const applications = new Hono<AppEnv>();

applications.get("/:id/steps", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const applicationId = c.req.param("id");
    const db = c.env.devpath_db;

    try {

        // 応募情報の存在・所有者確認
        const application = await db.prepare(`
            SELECT a.id
            FROM applications AS a
            INNER JOIN companies AS c
                ON a.company_id = c.id
            WHERE a.id = ?
                AND c.user_id = ?
        `).bind(applicationId, uid).first();

        if (!application) {
            return c.json({
                message: "応募情報が見つかりません"
            }, 404);
        }

        // 選考ステップの取得
        const result = await db.prepare(`
            SELECT
                s.id,
                s.application_id,
                s.step_name,
                s.sort_order,
                s.result,
                s.performed_on,
                s.result_on,
                s.questions_text,
                s.answers_text,
                s.memo
            FROM selection_steps AS s

            INNER JOIN applications AS a
                ON s.application_id = a.id

            INNER JOIN companies AS c
                ON a.company_id = c.id

            WHERE s.application_id = ?
                AND c.user_id = ?

            ORDER BY s.sort_order ASC, s.id ASC

        `).bind(applicationId, uid).all();

        return c.json({
            data: result.results
        }, 200);

    } catch (error) {

        console.error("選考ステップ取得エラー", error);

        return c.json({
            message: "選考ステップの取得に失敗しました"
        }, 500);

    }

});


applications.post("/:id/steps", authMiddleware, async (c) => {

    const uid = c.get("uid");
    const applicationId = c.req.param("id");
    const db = c.env.devpath_db;

    let body: unknown;

    try {
        body = await c.req.json();
    } catch {
        return c.json({
            message: "JSON形式が不正です"
        }, 400);
    }

    const validation = validateSelectionStep(body);

    if (!validation.success) {
        return c.json({
            message: validation.message
        }, 400);
    }

    const data = validation.data;

    const stepId = crypto.randomUUID();
    const now = new Date().toISOString();

    try {

        const result = await db.prepare(`
            INSERT INTO selection_steps (
                id,
                application_id,
                step_name,
                sort_order,
                result,
                performed_on,
                memo,
                created_at,
                updated_at
            )
            SELECT
                ?,
                a.id,
                ?,
                (
                    SELECT COALESCE(MAX(s.sort_order), 0) + 1
                    FROM selection_steps AS s
                    WHERE s.application_id = a.id
                ),
                'pending',
                ?,
                ?,
                ?,
                ?
            FROM applications AS a
            INNER JOIN companies AS c
                ON a.company_id = c.id
            WHERE a.id = ?
                AND c.user_id = ?
        `).bind(
            stepId,
            data.stepName,
            data.performedOn,
            data.memo,
            now,
            now,
            applicationId,
            uid
        ).run();

        if (result.meta.changes === 0) {
            return c.json({
                message: "応募情報が見つかりません"
            }, 404);
        }

        return c.json({
            message: "選考ステップを登録しました",
            data: {
                id: stepId,
                applicationId
            }
        }, 201);

    } catch (error) {

        console.error("選考ステップ登録エラー", error);

        return c.json({
            message: "選考ステップの登録に失敗しました"
        }, 500);

    }
});


export default applications;
