import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const frontend = fileURLToPath(new URL('../../frontend/', import.meta.url))
const requireFrontend = createRequire(resolve(frontend, 'package.json'))
const { createServer } = await import(pathToFileURL(requireFrontend.resolve('vite')).href)
const { chromium } = requireFrontend(process.env.DEVPATH_PLAYWRIGHT_PATH || 'playwright')
const mockApi = readFileSync(new URL('./mockApi.mjs', import.meta.url), 'utf8')

// 本物のApp/各ページ/CSSをViteで動かし、認証と通信だけをテスト用に置き換える。
const mocks = {
  name: 'devpath-browser-fixtures',
  enforce: 'pre',
  resolveId(source) {
    if (source === './features/auth/AuthProvider') return '\0devpath:test-auth'
    if (source.endsWith('/lib/api')) return '\0devpath:test-api'
    if (source.endsWith('/lib/firebase')) return '\0devpath:test-firebase'
  },
  load(id) {
    if (id === '\0devpath:test-api') return mockApi
    if (id === '\0devpath:test-firebase') return 'export const auth = { currentUser: null }'
    if (id === '\0devpath:test-auth') return `
      import { createElement } from 'react'
      import { AuthContext } from '/src/features/auth/authContext.ts'
      export function AuthProvider({ children }) {
        return createElement(AuthContext.Provider, {
          value: { user: { uid: 'fixture', emailVerified: true }, ready: true, loading: false, error: '', retry() {} }
        }, children)
      }
    `
  },
}

const server = await createServer({
  root: frontend,
  plugins: [mocks],
  server: { host: '127.0.0.1', port: 0, open: false },
})
let browser
try {
  await server.listen()
  const base = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({ headless: true })
  const failures = []
  const views = [
    ['/', '選考結果は出ましたか？'],
    ['/companies', 'DevPath株式会社'],
    ['/companies/c1', '応募履歴'],
    ['/companies/c1/edit', 'キャラクター・おへや'],
    ['/companies/new', 'キャラクター・おへや'],
    ['/companies/c1/applications/new', '応募名'],
    ['/applications/a1', '一次面接'],
    ['/calendar', '最終面接・開発チームとの情報交換'],
    ['/rooms', '第一志望'],
    ['/settings', 'アプリ設定'],
    ['/tasks', 'ESを準備する'],
    ['/compare', '比較する企業'],
    ['/interviews', '質問内容'],
    ['/analytics', '応募状態別'],
    ['/reflections', 'これまでの振り返り'],
  ]
  for (const width of [320, 390, 768, 899, 900, 1024, 1120, 1280, 1440, 1920, 2560]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.on('pageerror', error => failures.push(error.message))
    for (const [path, expected] of views) {
      await page.goto(base + path, { waitUntil: 'domcontentloaded' })
      if (path === '/calendar') {
        await page.getByRole('button', { name: new RegExp(expected) }).waitFor({ state: 'visible' })
      } else {
        await page.getByText(expected, { exact: false }).first().waitFor({ state: 'visible' })
      }
      const layout = await page.evaluate(() => {
        const nav = document.querySelector('nav').getBoundingClientRect()
        const main = document.querySelector('main')
        return {
          viewport: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
          contentWidth: main.clientWidth,
          contentScroll: main.scrollWidth,
          mainLeft: main.getBoundingClientRect().left,
          mainRight: main.getBoundingClientRect().right,
          availableWidth: document.documentElement.clientWidth,
          navRight: nav.right,
          navBottom: nav.bottom,
          viewportHeight: innerHeight,
        }
      })
      assert.ok(layout.pageWidth <= width + 1, path + ' at ' + width + 'px: horizontal page overflow ' + JSON.stringify(layout))
      assert.ok(layout.contentScroll <= layout.contentWidth + 1, path + ' at ' + width + 'px: horizontal content overflow ' + JSON.stringify(layout))
      if (width >= 900) {
        assert.ok(Math.abs(layout.mainLeft - layout.navRight) <= 2, path + ': desktop sidebar and main have a gap or overlap')
        assert.ok(Math.abs(layout.mainRight - layout.availableWidth) <= 2, path + ' at ' + width + 'px: main does not fill the remaining viewport ' + JSON.stringify(layout))
        assert.equal(await page.getByRole('navigation').getByRole('link', { name: '設定' }).isVisible(), true)
      } else {
        assert.ok(Math.abs(layout.navBottom - layout.viewportHeight) < 2, 'mobile bottom navigation moved')
        assert.equal(await page.getByRole('navigation').getByRole('link', { name: '設定' }).isVisible(), false)
      }
      if (path === '/') {
        const sprite = page.locator('[data-buddy-tone]')
        await sprite.waitFor({ state: 'visible' })
        await page.waitForFunction(() => {
          const sprite = document.querySelector('[data-buddy-tone]')
          return sprite?.complete && sprite.naturalWidth > 0
        })
        const character = await sprite.boundingBox()
        const main = await page.locator('main').boundingBox()
        const question = await page.getByRole('heading', { name: '選考結果は出ましたか？' }).boundingBox()
        const background = page.locator('[data-buddy-background]')
        await background.waitFor({ state: 'visible' })
        const backdrop = await background.boundingBox()
        assert.ok(Math.abs(backdrop.x - main.x) <= 2 && Math.abs(backdrop.width - main.width) <= 2 &&
          Math.abs(backdrop.y) <= 2 && Math.abs(backdrop.height - 900) <= 2,
          'home backdrop must fill the viewport outside the navigation at ' + width + 'px')
        assert.equal(await background.evaluate(el => getComputedStyle(el).position), 'fixed')
        assert.equal(await background.evaluate(el => getComputedStyle(el).pointerEvents), 'none')
        assert.ok(character.width >= Math.min(240, main.width - 20) &&
          character.width >= Math.min(main.width * .7, 650) && Math.abs(character.width - character.height) <= 1,
          'full-body background buddy must be large and square at ' + width + 'px')
        assert.ok(Math.abs(character.x + character.width / 2 - main.x - main.width / 2) <= 2,
          'home buddy must be horizontally centered in main at ' + width + 'px')
        assert.ok(character.y + character.height <= question.y, 'home buddy must appear before result reminders')
        const speak = await page.getByRole('button', { name: '相棒のメッセージを変更' }).boundingBox()
        assert.ok(Math.abs(speak.x + speak.width / 2 - main.x - main.width / 2) <= 2 &&
          speak.y >= character.y + character.height, 'conversation must be centered underneath the buddy')
        await page.evaluate(() => window.scrollTo(0, 400))
        const scrolledBackdrop = await background.boundingBox()
        assert.ok(Math.abs(scrolledBackdrop.y - backdrop.y) <= 2, 'buddy backdrop must stay fixed while scrolling')
        await page.evaluate(() => window.scrollTo(0, 0))
        if (width >= 900) await page.getByText('登録企業', { exact: true }).waitFor({ state: 'visible' })
        assert.equal(await page.getByText('登録企業', { exact: true }).isVisible(), width >= 900)
        if (width >= 900) {
          const schedules = await page.getByRole('heading', { name: '直近の予定' }).boundingBox()
          const applications = await page.getByRole('heading', { name: '選考状況' }).boundingBox()
          assert.ok(Math.abs(schedules.y - applications.y) <= 2 && applications.x > schedules.x, 'desktop dashboard panels must be side by side')
        }
      }
      if (path === '/companies') {
        assert.equal(await page.locator('[data-buddy-background]').count(), 0, 'home backdrop must not leak into other pages')
        assert.equal(await page.getByText('企業名', { exact: true }).isVisible(), width >= 900)
        assert.equal(await page.getByText('業界', { exact: true }).isVisible(), width >= 1200)
        assert.equal(await page.getByText('職種', { exact: true }).isVisible(), width >= 1200)
      }
      if ((path.endsWith('/edit') || path === '/companies/new') && width >= 1200) {
        const basic = await page.getByText('基本情報', { exact: true }).boundingBox()
        const categories = await page.getByText('業界・職種', { exact: true }).boundingBox()
        assert.ok(Math.abs(categories.y - basic.y) <= 2 && categories.x > basic.x, 'desktop company form sections must be side by side')
      }
      if (path === '/calendar') {
        const preview = page.locator('[title="' + expected + '"]')
        assert.equal(await preview.isVisible(), width >= 900, 'calendar event previews are desktop-only')
        if (width >= 900) {
          const cell = await page.getByRole('button', { name: /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]+件$/ }).first().boundingBox()
          assert.ok(cell.height >= 86, 'desktop calendar cell is too short')
        }
      }
    }
    console.log(width + 'px: ' + views.length + ' screens checked')
    await page.close()
  }

  // おへやは4種類の背景を読み込み、登録数・キャラクター・一覧リンクが正しく動く。
  for (const width of [320, 1280, 1920]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.on('pageerror', error => failures.push(error.message))
    await page.addInitScript(() => { globalThis.__devpathMode = 'room-many' })
    await page.goto(base + '/rooms')
    const firstRoom = page.getByRole('region', { name: '第一志望のおへや' })
    await firstRoom.waitFor()
    const roomCards = page.locator('section[data-room]')
    assert.equal(await roomCards.count(), 4)
    await page.waitForFunction(() => {
      const images = [...document.querySelectorAll('section[data-room] img[src="/rooms/room-scenes.webp"]')]
      return images.length === 4 && images.every(img => img.complete && img.naturalWidth > 0)
    })
    assert.equal(await firstRoom.getByText('6 社', { exact: true }).count(), 1)
    assert.equal(await firstRoom.getByRole('link', { name: /の企業詳細$/ }).count(), 4)
    assert.equal(await firstRoom.getByRole('link', { name: /ほか2社を表示/ }).getAttribute('href'), '/companies?room=first_choice')
    assert.equal(await page.getByText('まだ企業がいません', { exact: true }).count(), 3)
    assert.equal(await page.getByRole('link', { name: /未所属の企業 \(1 社\)/ }).getAttribute('href'), '/companies?room=unassigned')
    assert.equal(await firstRoom.locator('a a').count(), 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    const first = await roomCards.nth(0).boundingBox()
    const second = await roomCards.nth(1).boundingBox()
    const fourth = await roomCards.nth(3).boundingBox()
    assert.equal(Math.abs(first.y - second.y) <= 2, width >= 700)
    assert.equal(Math.abs(first.y - fourth.y) <= 2, width >= 1600)
    await firstRoom.getByRole('link', { name: /DevPath株式会社.*の企業詳細/ }).click()
    await page.waitForURL('**/companies/c1')
    await page.goto(base + '/rooms')
    await firstRoom.getByRole('link', { name: '第一志望の企業一覧' }).click()
    await page.waitForURL('**/companies?room=first_choice')
    await page.close()
    console.log('Illustrated room cards: ' + width + 'px')
  }

  for (const [mode, button, label, message] of [
    ['normal', '通過した', '通過として保存', '選考通過おめでとう！'],
    ['static', '不合格だった', '不合格として保存', 'ここまでよくがんばったね。'],
    ['disabled', '通過した', '通過として保存', null],
    ['failure', '不合格だった', '不合格として保存', null],
    ['conflict', '通過した', '通過として保存', null],
  ]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } })
    page.on('pageerror', error => failures.push(error.message))
    await page.addInitScript(value => { globalThis.__devpathMode = value }, mode)
    await page.goto(base + '/')
    await page.getByRole('button', { name: 'まだ結果待ち' }).click()
    await page.getByRole('button', { name: '再表示' }).click()
    await page.getByRole('button', { name: button }).click()
    await page.getByLabel('結果を確認しました').check()
    await page.getByRole('button', { name: label }).click()
    if (mode === 'failure') {
      await page.getByRole('alert').filter({ hasText: 'テスト用の保存失敗' }).waitFor()
      assert.equal(await page.getByRole('button', { name: label }).isEnabled(), true)
    } else if (mode === 'conflict') {
      await page.getByText('選考情報が変更されたため、最新の情報を読み込みました。').waitFor()
    } else {
      await page.getByRole('status').filter({ hasText: 'として保存しました。' }).waitFor()
    }
    if (message) {
      const dialog = page.getByRole('dialog', { name: message })
      await dialog.waitFor()
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
    } else {
      assert.equal(await page.getByRole('dialog').count(), 0)
    }
    console.log('Home result flow: ' + mode)
    await page.close()
  }

  const workflowPage = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  workflowPage.on('pageerror', error => failures.push(error.message))
  await workflowPage.goto(base + '/tasks')
  const taskCheckbox = workflowPage.getByRole('checkbox', { name: 'ESを準備するの完了状態' })
  await taskCheckbox.waitFor({ state: 'visible' })
  assert.equal(await taskCheckbox.isChecked(), false)
  // 完了すると未完了一覧から行が消えるので、check() で同じ要素の checked を待たない。
  await taskCheckbox.click()
  await workflowPage.getByText('該当するタスクはありません。').waitFor()
  await taskCheckbox.waitFor({ state: 'hidden' })
  await workflowPage.getByRole('button', { name: '完了', exact: true }).click()
  await taskCheckbox.waitFor({ state: 'visible' })
  assert.equal(await taskCheckbox.isChecked(), true)
  console.log('Task completion: removed from incomplete list and checked in completed list')
  await workflowPage.getByRole('button', {name:'＋ 登録'}).click()
  await workflowPage.getByLabel('タスク名 *',{exact:true}).fill('応募書類を見直す')
  await workflowPage.getByRole('button', {name:'タスクを登録'}).click()
  await workflowPage.getByRole('button', {name:'未完了',exact:true}).click()
  await workflowPage.getByText('応募書類を見直す',{exact:true}).waitFor()
  await workflowPage.goto(base + '/compare')
  await workflowPage.getByRole('checkbox', {name:/DevPath株式会社/}).check()
  await workflowPage.getByRole('table').waitFor()
  assert.ok(await workflowPage.getByRole('table').getByText('未確認',{exact:true}).count()>0)
  await workflowPage.goto(base + '/calendar')
  const date = new Date(Date.now()+9*3600000).toISOString().slice(0,10)
  await workflowPage.goto(base + '/calendar?date='+date+'&schedule=e1')
  await workflowPage.getByLabel('面接を実施したことを確認しました').check()
  await workflowPage.getByRole('button', {name:'選考履歴と連携する'}).click()
  await workflowPage.waitForURL('**/applications/a1?step=s2')
  await workflowPage.getByText('最終面接・開発チームとの情報交換',{exact:false}).first().waitFor()
  console.log('New workflows: task completion/creation, comparison, interview linkage checked')
  await workflowPage.close()

  for (const [mode, reducedMotion, tone, expected, animated] of [
    ['normal','no-preference','focus','面接が近いね。',true],
    ['buddy-normal','no-preference','cheer','内定おめでとう！',true],
    ['buddy-static','no-preference','rest','今日は無理をしなくていいよ。',false],
    ['buddy-disabled','no-preference','neutral','今日も、自分のペースで進もう。',false],
    ['buddy-normal','reduce','cheer','内定おめでとう！',false],
  ]) {
    const page = await browser.newPage({viewport:{width:390,height:900},reducedMotion})
    page.on('pageerror',error=>failures.push(error.message))
    await page.addInitScript(value=>{globalThis.__devpathMode=value},mode)
    await page.goto(base+'/')
    const sprite = page.locator('[data-buddy-tone="'+tone+'"]')
    await page.getByText(expected,{exact:false}).first().waitFor({state:'visible'})
    await sprite.waitFor({state:'visible'})
    await page.waitForFunction(tone=>{const img=document.querySelector('[data-buddy-tone="'+tone+'"]');return img?.complete && img.naturalWidth>0},tone)
    const assetPath = '/characters/buddy/chick' + (tone === 'neutral' ? '' : '-' + tone) + '.svg'
    assert.equal(await sprite.getAttribute('src'), assetPath)
    const asset = await page.request.get(base + assetPath)
    assert.ok(asset.ok(), 'full-body sprite must exist: ' + assetPath)
    const svg = await asset.text()
    assert.match(svg, /viewBox="0 0 24 24"/)
    for (const part of ['head', 'body', 'wings', 'feet']) {
      assert.ok(svg.includes('data-part="' + part + '"'), tone + ' sprite must include ' + part)
    }
    await page.getByRole('button',{name:'相棒のメッセージを変更'}).click()
    assert.equal((await page.getByRole('region',{name:'相棒'}).locator('[aria-live="polite"]').innerText()).includes(expected),false)
    assert.equal(await sprite.evaluate(img=>getComputedStyle(img).animationName!=='none'),animated)
    await page.close()
  }

  // 不合格をホームで記録して、PCのマウスとスマホのタッチで食べさせる。
  for (const touch of [false,true]) {
    const page = await browser.newPage({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch})
    page.on('pageerror',error=>failures.push(error.message))
    await page.addInitScript(()=>{globalThis.__devpathMode='feed'})
    await page.goto(base+'/')
    await page.getByRole('button',{name:'不合格だった'}).click()
    await page.getByLabel('結果を確認しました').check()
    await page.getByRole('button',{name:'不合格として保存'}).click()
    const dialog = page.getByRole('dialog',{name:'ここまでよくがんばったね。'})
    await dialog.waitFor()
    await dialog.getByRole('button',{name:'閉じる'}).click()
    await page.evaluate(()=>window.scrollTo(0,0))
    const token = page.locator('[data-buddy-food="a1"]')
    await token.waitFor()
    await token.scrollIntoViewIfNeeded()
    const sprite = page.locator('[data-buddy-tone]')
    await sprite.evaluate(element => {
      globalThis.__feedingPhases = [element.getAttribute('data-buddy-phase')]
      new MutationObserver(() => {
        globalThis.__feedingPhases.push(element.getAttribute('data-buddy-phase'))
      }).observe(element,{attributes:true,attributeFilter:['data-buddy-phase']})
    })
    const source = await token.boundingBox()
    const target = await sprite.boundingBox()
    const from = {x:source.x+source.width/2,y:source.y+source.height/2}
    const to = {x:target.x+target.width/2,y:target.y+target.height*.45}
    if (touch) {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]})
      for (let i=1;i<=6;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*i/6,y:from.y+(to.y-from.y)*i/6}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await cdp.detach()
    } else {
      // ドロップ先を外した場合は消費されない。
      await page.mouse.move(from.x,from.y)
      await page.mouse.down()
      await page.mouse.move(5,5,{steps:6})
      await page.mouse.up()
      assert.equal(await token.count(),1)
      await page.mouse.move(from.x,from.y)
      await page.mouse.down()
      await page.mouse.move(to.x,to.y,{steps:8})
      await page.mouse.up()
    }
    await page.locator('[data-buddy-flight]').waitFor({state:'visible'})
    await page.locator('[data-buddy-phase="celebrate"]').waitFor()
    assert.match(await sprite.getAttribute('src'),/chick-cheer\.svg$/)
    await page.locator('[data-buddy-effects="sparkles"]').waitFor({state:'attached'})
    await page.getByRole('status').filter({hasText:'のキャラクターを食べたよ！'}).waitFor()
    const phases = await page.evaluate(()=>globalThis.__feedingPhases)
    const suction = phases.indexOf('suck')
    assert.ok(suction > 0 && phases.slice(0,suction).includes('ready'), phases.join(','))
    assert.deepEqual(phases.slice(suction),['suck','chew','chew-open','chew','swallow','celebrate','idle'])
    await token.waitFor({state:'hidden'})
    await page.locator('[data-buddy-flight]').waitFor({state:'hidden'})
    assert.equal(await sprite.getAttribute('data-buddy-eating'),'false')
    await page.reload()
    await page.getByText('面接が近いね。',{exact:false}).first().waitFor()
    assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('devpath-test-buddy-food'))),[])
    assert.equal(await page.locator('[data-buddy-food]').count(),0)
    await page.close()
    console.log('Buddy feeding: '+(touch?'touch':'mouse'))
  }

  for (const [mode,reducedMotion] of [
    ['feed-static','no-preference'],['feed-reduced','reduce'],['feed-disabled','no-preference'],
    ['feed-error','no-preference'],['feed-many','no-preference'],
  ]) {
    const page = await browser.newPage({viewport:{width:390,height:900},reducedMotion})
    page.on('pageerror',error=>failures.push(error.message))
    await page.addInitScript(value=>{globalThis.__devpathMode=value},mode)
    await page.goto(base+'/')
    const foods = page.locator('[data-buddy-food]')
    if (mode === 'feed-disabled') {
      await page.getByText('今日も、自分のペースで進もう。',{exact:true}).waitFor()
      assert.equal(await foods.count(),0)
    } else {
      await foods.first().waitFor()
      if (mode === 'feed-many') {
        assert.equal(await foods.count(),4)
        await page.getByText('残り 5 件・4件ずつ表示').waitFor()
      }
      // キーボードでも食べさせられる。
      await foods.first().focus()
      await page.keyboard.press('Enter')
      if (mode === 'feed-error') {
        await page.getByRole('alert').filter({hasText:'食事イベントの保存失敗'}).waitFor()
        assert.equal(await foods.count(),1)
      } else {
        await page.getByRole('status').filter({hasText:'のキャラクターを食べたよ！'}).waitFor()
        if (mode === 'feed-many') {
          await page.locator('[data-buddy-flight]').waitFor({state:'hidden'})
          await page.locator('[data-buddy-food="feed-4"]').waitFor()
          assert.equal(await foods.count(),4)
        } else {
          assert.equal(await page.locator('[data-buddy-flight]').count(),0)
          assert.equal(await page.locator('[data-buddy-eating="true"]').count(),0)
          await foods.first().waitFor({state:'hidden'})
        }
      }
    }
    await page.close()
    console.log('Buddy feeding: '+mode)
  }

  const journal = await browser.newPage({viewport:{width:390,height:900}})
  journal.on('pageerror',error=>failures.push(error.message))
  await journal.goto(base+'/reflections')
  await journal.getByLabel('今日の気分').selectOption('tired')
  await journal.getByLabel('できたこと（任意）').fill('企業を調べた')
  await journal.getByLabel('振り返り（任意）').fill('少し休みたい')
  await journal.getByRole('button',{name:'振り返りを保存'}).click()
  await journal.getByText('振り返りを保存しました',{exact:true}).waitFor()
  await journal.getByText('できたこと：企業を調べた',{exact:true}).waitFor()
  await journal.getByRole('button',{name:'編集',exact:true}).click()
  await journal.getByLabel('振り返り（任意）').fill('明日は自分のペースで')
  await journal.getByRole('button',{name:'振り返りを保存'}).click()
  await journal.locator('article').getByText('明日は自分のペースで',{exact:true}).waitFor()
  await journal.getByRole('button',{name:'削除',exact:true}).waitFor()
  journal.once('dialog', dialog=>dialog.accept())
  await journal.getByRole('button',{name:'削除',exact:true}).click()
  await journal.getByText('振り返りを削除しました',{exact:true}).waitFor()
  await journal.getByText('まだ記録はありません。',{exact:true}).waitFor()
  await journal.close()
  console.log('Buddy settings, reduced motion, character assets and reflection CRUD checked')

  assert.deepEqual(failures, [])
} finally {
  await browser?.close()
  await server.close()
}
