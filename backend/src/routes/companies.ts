import { Hono } from "hono";
import { authMiddleware } from "../middleware/auth";

type Bindings = {
    devpath_db: D1Database;
    FIREBASE_PROJECT_ID: string;
};

type Variables = {
    uid: string;
};

const companies = new Hono<{
    Bindings: Bindings;
    Variables: Variables;
}>();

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
export default companies;