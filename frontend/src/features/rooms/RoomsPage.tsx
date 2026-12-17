import {Link} from 'react-router-dom'
import {allCompanies} from '../../lib/api'
import {useLoad} from '../../hooks/useResource'
import {rooms} from '../../lib/constants'
import {Card,Character,Header,Loading} from '../../components/ui'
import styles from './rooms.module.css'
export function RoomsPage(){
  const r=useLoad(allCompanies)
  return <><Header title="おへや"/><p>企業を4つのおへやに分けて整理しよう。</p>{r.data?<>{Object.entries(rooms).map(([id,label],i)=>{const list=r.data!.filter(c=>c.roomCode===id);return <Link className={styles.room} data-room={i} key={id} to={'/companies?room='+id}><div><h2>{label}</h2><strong>{list.length} 社</strong></div><div className={styles.characters}>{list.slice(0,4).map(c=><Character key={c.id} id={c.characterId} size={36}/>)}</div><span>›</span></Link>})}<Card><Link to="/companies?room=unassigned">未所属の企業 ({r.data.filter(c=>!c.roomCode).length} 社) ›</Link></Card><p>おへやの移動は企業編集から行えます。</p></>:<Loading error={r.error} retry={r.refresh}/>}</>
}
