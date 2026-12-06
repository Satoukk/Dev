import { Hono } from "hono"
import { authMiddleware } from "../middleware/auth";

type Bindings = {
    devpath_db : D1Database;
}

type Variables = {
    uid: string;
};

const schedules = new Hono<{
    Bindings: Bindings;
    Variables: Variables;
}>();


schedules.get("/upcoming",authMiddleware,async (c) =>{

    const uid = c.get("uid");
    
    const db = c.env.devpath_db;
    
    const result = await db.prepare(`
        SELECT s.*, c.name AS companyName
        FROM schedules AS s
        LEFT JOIN companies AS c
            ON s.company_id = c.id
            AND s.user_id = c.user_id
        WHERE s.user_id = ?
        AND s.scheduled_on >= date('now', '+9 hours')
        ORDER BY s.scheduled_on ASC, s.start_time ASC
        LIMIT 3
    `).bind(uid).all();

    return c.json({ data: result.results });
})
export default schedules