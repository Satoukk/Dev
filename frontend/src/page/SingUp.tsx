import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { singUp } from "../auth/authService"

export default function SingUp(){
    const navigate = useNavigate();
    const [email,setEmail] = useState("");
    const [password,setPassword] = useState("");
    const [ name,setName ] = useState("");

    const singUpHandler = async() => {
        try{
            const user = await singUp(name,email,password)

            console.log(user.uid)
            console.log("登録成功")
            navigate("/Verification")
        }catch(error){
            console.error(error)
        }
    }

    return(
        <>
            <h1>新規登録</h1>
            <input type = "text" placeholder="ユーザー名" value={name} onChange={(e)=>setName(e.target.value)}/>
            <input type = "email"  onChange={(e)=>setEmail(e.target.value)} value={email} placeholder = "メールアドレス" />
            <input type = "password" onChange={(e)=>setPassword(e.target.value)} value={password} placeholder="パスワード"/>
            <button onClick={singUpHandler}>新規登録</button>
        </>
    )
}