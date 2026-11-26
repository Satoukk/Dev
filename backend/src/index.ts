import { Hono } from 'hono'

type Bindings = {
  devpath_db:D1Database
}

const app = new Hono<{Bindings:Bindings}>()


app.get('/api/v1/db-test', async (c) => {
  const result = await c.env.devpath_db
    .prepare('select 1 as connected')
    .first()

  return c.json(result)
})

export default app
