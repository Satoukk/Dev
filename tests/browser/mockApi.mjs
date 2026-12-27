// ブラウザーテスト専用の架空データ。本番の認証・API・DBには接続しない。
const mode = globalThis.__devpathMode
const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
const performedOn = '2025-11-02'
const companyName = 'DevPath株式会社・アプリケーション開発部門'
const application = {
  id: 'a1', companyId: 'c1', applicationLabel: '本選考・ソフトウェア開発',
  applicationType: 'main', positionName: 'フロントエンドエンジニア',
  appliedOn: '2025-11-01', status: 'in_progress', endedOn: null, memo: null, elapsedDays: 30,
}
const company = {
  id: 'c1', name: companyName, characterId: 'rabbit', roomCode: 'first_choice',
  websiteUrl: 'https://example.com/' + 'longpath'.repeat(24), industry: 'IT・ソフトウェア',
  jobType: '独自のアプリケーション開発', memo: '企業についてのメモ', latestApplication: application,
}
const step = {
  id: 's1', applicationId: 'a1', stepName: '一次面接', sortOrder: 1, result: 'pending',
  performedOn, resultOn: null, questionsText: '質問内容', answersText: '回答内容', memo: '保持するメモ',
}
const schedule = {
  id: 'e1', companyId: 'c1', applicationId: 'a1', title: '最終面接・開発チームとの情報交換',
  eventType: 'interview', scheduledOn: today, startTime: '10:00', endTime: '11:00', memo: null,
}
const tasks = [{ id:'t1',companyId:'c1',applicationId:'a1',companyName,title:'ESを準備する',dueOn:today,memo:null,completedAt:null }]
const steps = [step]
const reflections = new Map()
const settings = { eventsEnabled: mode !== 'disabled' && mode !== 'feed-disabled', animationsEnabled: mode !== 'static' && mode !== 'feed-static' }
const profile = { id: 'fixture', displayName: 'テストユーザー', graduationYear: 2028 }
const foodKey = 'devpath-test-buddy-food'
const foodItem = {applicationId:'a1',applicationLabel:application.applicationLabel,companyId:'c1',companyName,characterId:'rabbit'}
if (sessionStorage.getItem(foodKey) === null) {
  const seeded = ['feed-static','feed-disabled','feed-error','feed-many','feed-reduced'].includes(mode)
  const items = mode === 'feed-many' ? Array.from({length:5},(_,i)=>({
    ...foodItem, applicationId:'feed-'+i, companyId:'c-'+i, companyName:'不採用テスト企業'+(i+1),
  })) : seeded ? [foodItem] : []
  sessionStorage.setItem(foodKey,JSON.stringify(items))
}
const getFood = () => JSON.parse(sessionStorage.getItem(foodKey) || '[]')
const setFood = items => sessionStorage.setItem(foodKey,JSON.stringify(items))

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function api(path, method = 'GET', data) {
  if (method === 'GET') {
    if (path === '/applications/pending-results') {
      return step.result === 'pending' && application.status === 'in_progress' ? [{
        stepId: step.id, stepName: step.stepName, performedOn, applicationId: application.id,
        applicationLabel: application.applicationLabel, companyName, characterId: company.characterId,
      }] : []
    }
    if (path === '/records/buddy-food') return settings.eventsEnabled && mode !== 'buddy-disabled' ? getFood() : []
    if (path === '/reflections') return [...reflections.values()].map(record=>({...record}))
    if (path === '/records/buddy-context') {
      const eventsEnabled = settings.eventsEnabled && mode !== 'buddy-disabled'
      return {
        eventsEnabled,
        animationsEnabled: eventsEnabled && settings.animationsEnabled && mode !== 'buddy-static',
        mood: eventsEnabled ? (mode === 'buddy-static' ? 'tired' : reflections.get(today)?.mood ?? null) : null,
        recentResult: eventsEnabled ? (mode?.startsWith('buddy-') ? 'offered' : application.status === 'rejected' ? 'rejected' : step.result === 'passed' ? 'passed' : null) : null,
      }
    }
    if (path === '/reminders') return { enabled: true, tasks: [], schedules: [] }
    if (path === '/tasks') return tasks.map(task => ({...task}))
    if (path === '/companies/c1/conditions') return null
    if (path === '/applications/a1/schedules') return [schedule]
    if (path.startsWith('/records/interviews?')) return [{ ...step, companyName, companyId:'c1', applicationLabel:application.applicationLabel }]
    if (path.startsWith('/records/analytics?')) return { companyCount:1, applications:[{status:'in_progress',count:1,companyCount:1}], steps:[{stepName:step.stepName,result:step.result,count:1}] }
    if (path === '/settings') return { ...settings }
    if (path === '/users/me') return { ...profile }
    if (path.startsWith('/companies?')) {
      const items = mode === 'room-many' ? [
        company,
        ...Array.from({ length: 5 }, (_, i) => ({
          ...company, id: 'extra-' + i, name: 'テスト企業' + (i + 2), latestApplication: null,
        })),
        { ...company, id: 'unassigned', name: '未所属テスト企業', roomCode: null, latestApplication: null },
      ] : [company]
      return { items, page: 1, limit: 20, total: items.length }
    }
    if (path === '/companies/c1') return company
    if (path === '/companies/c1/applications') return [application]
    if (path === '/applications/a1') return application
    if (path === '/applications/a1/steps') return steps.map(item=>({...item}))
    if (path.startsWith('/schedules?')) return [schedule]
  }
  if (path.startsWith('/records/buddy-food/') && method === 'POST') {
    if (mode === 'feed-error') throw new ApiError(500,'TEST_FAILURE','食事イベントの保存失敗')
    const id = path.split('/').at(-2)
    const items = getFood()
    if (!settings.eventsEnabled || !items.some(item=>item.applicationId===id)) throw new ApiError(404,'NOT_FOUND','対象がありません')
    setFood(items.filter(item=>item.applicationId!==id))
    return
  }
  if (path.startsWith('/reflections/') && ['PUT','DELETE'].includes(method)) {
    const recordedOn = path.split('/').at(-1)
    if (method === 'DELETE') { reflections.delete(recordedOn); return }
    const record = { id:'reflection-'+recordedOn, recordedOn, ...data }
    reflections.set(recordedOn,record)
    return record
  }
  if (path === '/tasks' && method === 'POST') {
    const task = { id:'t'+(tasks.length+1), ...data, completedAt:null }
    tasks.push(task)
    return task
  }
  if (path === '/tasks/t1' && method === 'PATCH') {
    tasks[0].completedAt = data.completed ? today : null
    return {...tasks[0]}
  }
  if (path === '/schedules/e1/selection' && method === 'POST') {
    if (data.confirmed !== true || !data.stepName) throw new Error('実施確認と選考名が必要です')
    const created = { ...step, id:'s2', stepName:data.stepName, performedOn:today, scheduleId:schedule.id, sortOrder:2, questionsText:null, answersText:null, memo:null }
    steps.push(created)
    schedule.selectionStepId=created.id
    return created
  }
  if (path === '/steps/s1' && method === 'PATCH') {
    if (mode === 'failure') throw new ApiError(500, 'TEST_FAILURE', 'テスト用の保存失敗')
    if (mode === 'conflict') {
      step.result = 'passed'
      throw new ApiError(409, 'CONFLICT', '結果は更新済みです')
    }
    if (data.onlyIfPending !== true || data.expectedPerformedOn !== performedOn) throw new Error('結果待ちの競合ガードがありません')
    const previous = step.result
    Object.assign(step, { result: data.result, resultOn: data.resultOn })
    if (data.result === 'failed') {
      application.status = 'rejected'
      application.endedOn = today
      if (previous === 'pending' && settings.eventsEnabled && !getFood().some(item=>item.applicationId==='a1')) setFood([...getFood(),foodItem])
    }
    return { ...step, emotionEvent: previous === 'pending' ? (step.result === 'passed' ? 'passed' : 'rejected') : null }
  }
  throw new Error('テスト用APIの未定義操作: ' + method + ' ' + path)
}

export async function allCompanies() {
  return (await api('/companies?limit=100')).items
}
