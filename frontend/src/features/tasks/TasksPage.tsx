import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, DeleteButton, Empty, Field, Form, Header, Loading, Select } from '../../components/ui'
import { api, allCompanies } from '../../lib/api'
import { useLoad, useResource } from '../../hooks/useResource'
import { optional, value } from '../../lib/formData'
import { today } from '../../lib/constants'
import type { Application, Task } from '../../types/domain'
import styles from './tasks.module.css'

function TaskEditor({ task, onSave, onClose }: { task?: Task, onSave: (data: unknown) => Promise<void>, onClose: () => void }) {
  const companies = useLoad(allCompanies)
  const [companyId, setCompanyId] = useState(task?.companyId ?? '')
  const [applicationId, setApplicationId] = useState(task?.applicationId ?? '')
  const applications = useResource<Application[]>(companyId ? '/companies/' + companyId + '/applications' : null)
  if (!companies.data) return <Loading error={companies.error} retry={companies.refresh} />
  return <Form label={task ? '変更を保存' : 'タスクを登録'} onCancel={onClose} onSave={form => onSave({
    title: value(form, 'title'), dueOn: optional(form, 'dueOn'), memo: optional(form, 'memo'),
    companyId: companyId || null, applicationId: applicationId || null,
  })}>
    <Field label="タスク名 *"><input name="title" required maxLength={200} defaultValue={task?.title} /></Field>
    <Field label="期限"><input name="dueOn" type="date" defaultValue={task?.dueOn ?? ''} /></Field>
    <Field label="企業"><Select name="companyId" empty="関連なし" value={companyId}
      onChange={id => { setCompanyId(id); setApplicationId('') }}
      options={Object.fromEntries(companies.data.map(company => [company.id, company.name]))} /></Field>
    {companyId && (applications.data
      ? <Field label="応募"><Select name="applicationId" empty="関連なし" value={applicationId} onChange={setApplicationId}
        options={Object.fromEntries(applications.data.map(application => [application.id, application.applicationLabel]))} /></Field>
      : <Loading error={applications.error} retry={applications.refresh} />)}
    <Field label="メモ"><textarea name="memo" maxLength={2000} defaultValue={task?.memo ?? ''} /></Field>
  </Form>
}

export function TasksPage() {
  const resource = useResource<Task[]>('/tasks')
  const [editing, setEditing] = useState<Task | 'new' | null>(null)
  const [filter, setFilter] = useState('open')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tasks = resource.data?.filter(task => filter === 'all' || (filter === 'done' ? !!task.completedAt : !task.completedAt))
  async function save(data: unknown) {
    if (!editing) return
    await api(editing === 'new' ? '/tasks' : '/tasks/' + editing.id, editing === 'new' ? 'POST' : 'PATCH', data)
    setEditing(null)
    resource.refresh()
  }
  async function toggle(task: Task) {
    setBusy(true)
    setError('')
    try { await api('/tasks/' + task.id, 'PATCH', { completed: !task.completedAt }); resource.refresh() }
    catch (err) { setError(err instanceof Error ? err.message : '更新できませんでした') }
    finally { setBusy(false) }
  }
  return <>
    <Header title="ToDo" action={<button onClick={() => setEditing('new')}>＋ 登録</button>} />
    {error && <p role="alert">{error}</p>}
    <div className={styles.workspace}>
      <Card>
        <div className={styles.filters}>
          {Object.entries({ open: '未完了', done: '完了', all: 'すべて' }).map(([id, label]) =>
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
        {!tasks ? <Loading error={resource.error} retry={resource.refresh} /> : tasks.length ? tasks.map(task =>
          <article key={task.id} className={styles.task}>
            <label><input type="checkbox" checked={!!task.completedAt} disabled={busy} onChange={() => toggle(task)} aria-label={task.title + 'の完了状態'} />
              <strong className={task.completedAt ? styles.done : ''}>{task.title}</strong></label>
            <div className={styles.meta}>
              <span className={!task.completedAt && task.dueOn && task.dueOn < today() ? styles.overdue : ''}>
                {task.dueOn ? '期限：' + task.dueOn + (!task.completedAt && task.dueOn < today() ? '（期限超過）' : '') : '期限なし'}
              </span>
              {task.companyId && <Link to={'/companies/' + task.companyId}>{task.companyName ?? '企業詳細'}</Link>}
              {task.applicationId && <Link to={'/applications/' + task.applicationId}>応募詳細</Link>}
            </div>
            {task.memo && <p>{task.memo}</p>}
            <div className={styles.actions}>
              <button onClick={() => setEditing(task)} disabled={busy}>編集</button>
              <DeleteButton message="このタスクを削除しますか？" action={async () => {
                await api('/tasks/' + task.id, 'DELETE'); if (editing !== 'new' && editing?.id === task.id) setEditing(null); resource.refresh()
              }}>削除</DeleteButton>
            </div>
          </article>) : <Empty>該当するタスクはありません。</Empty>}
      </Card>
      {editing && <Card><h2>{editing === 'new' ? 'タスク登録' : 'タスク編集'}</h2>
        <TaskEditor key={editing === 'new' ? 'new' : editing.id} task={editing === 'new' ? undefined : editing}
          onSave={save} onClose={() => setEditing(null)} /></Card>}
    </div>
  </>
}
