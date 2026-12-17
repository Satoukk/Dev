import {useEffect,useState,useCallback} from 'react'
import {api} from '../lib/api'
export function useResource<T>(path:string|null){
  const [version,setVersion]=useState(0)
  const [state,setState]=useState<{key:string|null;version:number;data?:T;error?:string}>({key:null,version:-1})
  useEffect(()=>{
    if(!path)return
    let active=true
    api<T>(path).then(data=>{if(active)setState({key:path,version,data})},e=>{if(active)setState({key:path,version,error:e.message})})
    return ()=>{active=false}
  },[path,version])
  const refresh=useCallback(()=>setVersion(v=>v+1),[])
  const current=state.key===path&&state.version===version
  return {data:current?state.data:undefined,error:current?state.error:undefined,loading:!!path&&!current,refresh}
}
export function useLoad<T>(load:()=>Promise<T>){
  const [version,setVersion]=useState(0)
  const [state,setState]=useState<{version:number;data?:T;error?:string}>({version:-1})
  useEffect(()=>{let active=true;load().then(data=>{if(active)setState({version,data})},e=>{if(active)setState({version,error:e.message})});return()=>{active=false}},[load,version])
  const refresh=useCallback(()=>setVersion(v=>v+1),[])
  return {data:state.version===version?state.data:undefined,error:state.version===version?state.error:undefined,loading:state.version!==version,refresh}
}
