import { useRef, useState } from 'react'
import { Card, Header, Form, Field, Select, Loading, DeleteButton, Empty } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import { today } from '../../lib/constants'
import { value, optional } from '../../lib/formData'
import styles from './insights.module.css'
import type { Mood } from '../../types/domain'
const moods: Record<Mood, string> = { good:'いい感じ', neutral:'ふつう', tired:'疲れている', difficult:'つらい' }
export interface Reflection { id:string, recordedOn:string, mood:Mood, memo:string|null, achievement:string|null }
function Editor({ day, record, onSave }: { day:string, record?:Reflection, onSave:()=>void }) {
  return <Form label="振り返りを保存" onSave={async form => {
    await api('/reflections/'+day,'PUT',{ mood:value(form,'mood'), achievement:optional(form,'achievement'),memo:optional(form,'memo') })
    onSave()
  }}>
    <Field label="今日の気分"><Select name="mood" defaultValue={record?.mood??'neutral'} options={moods} /></Field>
    <Field label="できたこと（任意）"><textarea maxLength={500} name="achievement" defaultValue={record?.achievement??''} /></Field>
    <Field label="振り返り（任意）"><textarea maxLength={2000} name="memo" defaultValue={record?.memo??''} /></Field>
  </Form>
}
export function Reflections() {
  const resource = useResource<Reflection[]>('/reflections')
  const [day,setDay] = useState(today())
  const [notice, setNotice] = useState('')
  const dayInput = useRef<HTMLInputElement>(null)
  const record = resource.data?.find(item=>item.recordedOn===day)
  return <>
    <Header title="気分・就活の振り返り" />
    <Card><p>気が向いた時だけ、気持ちやできたことを残せます。記録しなくても大丈夫です。</p>
      <Field label="記録日"><input ref={dayInput} type="date" value={day} max={today()} onChange={event=>{ setDay(event.target.value); setNotice('') }} /></Field>
      {resource.data===undefined ? <Loading error={resource.error} retry={resource.refresh} /> :
      day && day<=today() && <Editor key={day+'|'+(record?.id??'new')} day={day} record={record} onSave={()=>{ setNotice('振り返りを保存しました'); resource.refresh() }}/>}
    {notice && <p role="status">{notice}</p>}
    </Card>
    <Card><h2>これまでの振り返り</h2>
      {!resource.data ? <Loading error={resource.error} retry={resource.refresh} /> : resource.data.length ? resource.data.map(item=><article key={item.id} className={styles.record}>
        <h3>{item.recordedOn} · {moods[item.mood]}</h3>{item.achievement&&<p>できたこと：{item.achievement}</p>}{item.memo&&<p>{item.memo}</p>}
        <button onClick={()=>{ setDay(item.recordedOn); setNotice(''); dayInput.current?.focus() }}>編集</button>
        <DeleteButton message="この振り返りを削除しますか？" action={async()=>{await api('/reflections/'+item.recordedOn,'DELETE'); setNotice('振り返りを削除しました'); resource.refresh()}}>削除</DeleteButton>
      </article>):<Empty>まだ記録はありません。</Empty>}
    </Card>
  </>
}
