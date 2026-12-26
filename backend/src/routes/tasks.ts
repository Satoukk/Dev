import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { stamp } from '../lib/database'
import { now } from '../lib/dates'
import { listTasks, ownTask, insertTask, updateTask, deleteTask } from '../repositories/tasks'
import { taskFields } from '../validators/task'

const app = new Hono<Env>()
app.get('/', async c => ok(c, await listTasks(c.env.devpath_db, c.get('uid'))))
app.post('/', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const row = { ...stamp(), user_id: uid, ...await taskFields(db, uid, await body(c)) }
  await insertTask(db, row)
  return ok(c, row, 201)
})
app.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const old = await ownTask(db, uid, c.req.param('id'))
  await updateTask(db, uid, old.id, { ...await taskFields(db, uid, await body(c), old), updated_at: now() })
  return ok(c, await ownTask(db, uid, old.id))
})
app.delete('/:id', async c => {
  const uid = c.get('uid')
  const old = await ownTask(c.env.devpath_db, uid, c.req.param('id'))
  await deleteTask(c.env.devpath_db, uid, old.id)
  return c.body(null, 204)
})
export default app
