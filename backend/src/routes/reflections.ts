import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { stamp } from '../lib/database'
import { choice, date, text } from '../lib/validation'
import { today } from '../lib/dates'
import { bad } from '../lib/errors'
import { listReflections, ownReflection, saveReflection, removeReflection } from '../repositories/reflections'
const app = new Hono<Env>()
app.get('/', async c => ok(c, await listReflections(c.env.devpath_db,c.get('uid'))))
app.put('/:day', async c => {
  const day = date(c.req.param('day'),true)!
  if(day > today()) bad('今日以前の日付を選んでください')
  const input = await body(c)
  const db = c.env.devpath_db, uid = c.get('uid')
  await saveReflection(db,uid,{...stamp(), recorded_on:day, mood:choice(input.mood,['good','neutral','tired','difficult']),
    memo:text(input.memo,2000), achievement:text(input.achievement,500)})
  return ok(c,await ownReflection(db,uid,day))
})
app.delete('/:day', async c => {
  await removeReflection(c.env.devpath_db,c.get('uid'),date(c.req.param('day'),true)!)
  return c.body(null,204)
})
export default app
