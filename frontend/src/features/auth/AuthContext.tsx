import {createContext,useContext,useEffect,useState} from 'react'
import type {ReactNode} from 'react'
import {onIdTokenChanged,browserLocalPersistence,setPersistence,signOut} from 'firebase/auth'
import type {User} from 'firebase/auth'
import {auth} from '../../lib/firebase'
import {api} from '../../lib/api'
const Context=createContext<{user:User|null;loading:boolean;ready:boolean;error:string;retry:()=>void}>({user:null,loading:true,ready:false,error:'',retry:()=>{}})
export function AuthProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[ready,setReady]=useState(false),[version,setVersion]=useState(0)
  useEffect(()=>{
    let alive=true
    let off:undefined|(()=>void)
    setPersistence(auth,browserLocalPersistence).then(()=>{
      if(!alive)return
      off=onIdTokenChanged(auth,u=>{setUser(u);setLoading(false);setReady(false);setVersion(v=>v+1)})
    }).catch(()=>{if(alive){setError('認証の初期化に失敗しました');setLoading(false)}})
    return()=>{alive=false;off?.()}
  },[])
  useEffect(()=>{
    if(!user)return
    let alive=true
    api('/users/me/initialize','POST').then(()=>{if(alive){setReady(true);setError('')}},e=>{if(alive){setReady(false);setError(e.message);if(e.code==='ACCOUNT_DELETING')void signOut(auth)}})
    return()=>{alive=false}
  },[user,version])
  return <Context.Provider value={{user,loading,ready,error,retry:()=>setVersion(v=>v+1)}}>{children}</Context.Provider>
}
export const useAuth=()=>useContext(Context)
