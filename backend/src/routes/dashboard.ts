import { Hono } from "hono";

type Bindings = {
    devpath_db: D1Database;
};

const dashboard = new Hono<{ Bindings: Bindings }>();


dashboard.get("/", async (c) => {
    const db = c.env.devpath_db

    const result = await db.prepare(`
        SELECT
            COUNT(DISTINCT c.id) AS companyCount,
            COUNT(DISTINCT CASE
                WHEN a.status = 'in_progress' THEN c.id
            END) AS inProgressCount,
            COUNT(DISTINCT CASE
                WHEN a.status = 'offered' THEN c.id
            END) AS offeredCount
        FROM companies AS c
        LEFT JOIN applications AS a
            ON c.id = a.company_id
    `).first();

    return c.json({
        data:result
    })
});

export default dashboard;