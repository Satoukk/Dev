import { bad } from '../lib/errors'
import { characters, rooms } from '../lib/constants'
import { choice, read, text } from '../lib/validation'
import type { Row } from '../lib/database'

export function companyFields(body: Row, old: Row = {}) {
  const get = (key: string) => read(body, old, key)
  const url = text(get('website_url'), 2048)

  if (url) {
    try {
      const parsed = new URL(url)
      if (!['http:', 'https:'].includes(parsed.protocol)) bad('URLはhttp/httpsのみです')
    } catch {
      bad('URLを確認してください')
    }
  }

  return {
    name: text(get('name'), 200, true),
    character_id: choice(get('character_id'), characters),
    room_code: choice(get('room_code'), rooms, true),
    website_url: url,
    industry: text(get('industry'), 100),
    job_type: text(get('job_type'), 100),
    memo: text(get('memo'), 2000),
  }
}
