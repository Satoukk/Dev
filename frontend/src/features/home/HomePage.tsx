import {useState} from 'react'
import {Link} from 'react-router-dom'
import {allCompanies} from '../../lib/api'
import {useLoad,useResource} from '../../hooks/useResource'
import {events,statuses,today,shiftDate} from '../../lib/constants'
import type {Schedule,Profile} from '../../types/domain'
import {Card,Character,Empty,Header,Loading} from '../../components/ui'
import styles from './home.module.css'
export function HomePage(){
  const c=useLoad(allCompanies),s=useResource<Schedule[]>('/schedules?from='+today()+'&to='+shiftDate(today(),30)),p=useResource<Profile>('/users/me'),[message,setMessage]=useState(0)
  const near=s.data?.some(x=>x.eventType==='interview'&&x.scheduledOn<=shiftDate(today(),1))
  const words=[near?'面接が近いね。深呼吸して、いつもの自分で。':'今日も、自分のペースで進もう。','小さな一歩も、ちゃんと前進だよ。','休むことも大切。ここでひとやすみ。']
  return <><Header title={p.data?.displayName?'こんにちは、'+p.data.displayName+'さん':'ホーム'}/><Card><button className={styles.buddy} onClick={()=>setMessage(v=>(v+1)%words.length)} aria-label="相棒のメッセージを変更"><Character id="chick" size={76}/><span>{words[message]}<small>タップして話しかける</small></span></button></Card>{c.data?<div className={styles.stats}><Link to="/companies"><small>選考中</small><strong>{c.data.filter(x=>x.latestApplication?.status==='in_progress').length} 社</strong></Link><Link to="/companies"><small>内定</small><strong>{c.data.filter(x=>x.latestApplication?.status==='offered').length} 社</strong></Link></div>:<Loading error={c.error} retry={c.refresh}/>}<div className={styles.heading}><h2>直近の予定</h2><Link to="/calendar">すべて見る ›</Link></div><Card>{s.data?s.data.length?s.data.slice(0,5).map(x=><Link to="/calendar" className={styles.line} key={x.id}><small>{x.scheduledOn.slice(5)} {x.startTime??'終日'}</small><strong>{x.title}</strong><span>{events[x.eventType]}</span></Link>):<Empty>直近の予定はありません。</Empty>:<Loading error={s.error} retry={s.refresh}/>}</Card><div className={styles.heading}><h2>選考状況</h2><Link to="/companies">企業一覧 ›</Link></div><Card>{c.data?c.data.filter(x=>x.latestApplication).length?c.data.filter(x=>x.latestApplication).slice(0,5).map(x=><Link className={styles.line} key={x.id} to={'/applications/'+x.latestApplication!.id}><Character id={x.characterId} size={36}/><strong>{x.name}</strong><span>{statuses[x.latestApplication!.status]}</span></Link>):<Empty>まず企業を登録しましょう。</Empty>:<Loading error={c.error} retry={c.refresh}/>}</Card></>
}
