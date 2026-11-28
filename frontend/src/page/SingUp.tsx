import { useState } from "react"
import { singUp } from "../auth/authService"

export default function SingUp(){
    const [email,setEmail] = useState("");
    const [password,setPassword] = useState("")

    const singUpHandler = async() => {
        try{
            const user = await singUp(email,password)

            console.log(user.uid)
            console.log("登録成功")
        }catch(error){
            console.error(error)
        }

    }

    return(
        <>
            <h1>新規登録</h1>
            <input type = "email"  onChange={(e)=>setEmail(e.target.value)} value={email} placeholder = "メールアドレス" />
            <input type = "password" onChange={(e)=>setPassword(e.target.value)} value={password} placeholder="パスワード"/>
            <button onClick={singUpHandler}>新規登録</button>
        </>
    )
}