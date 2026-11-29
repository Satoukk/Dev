import { checkEmailVerification,getDisplayName,getIdToken } from "../auth/authService";
import { useState } from "react"

export default function Verification(){
    const [message,setMessage] = useState("");
    const verificationhandler = async () =>{
        const result = await checkEmailVerification();

        if(!result){
            console.log("エラー")
            setMessage("認証できていません")
        }
        else{
            console.log("メール認証成功")
            const name = await getDisplayName();
            const token = await getIdToken();

            //API
            const response = await fetch("/api/v1/users/name",{
                method:"POST",
                headers:{
                    "Content-Type":"application/json",
                    Authorization:`Bearer ${token}`
                },
                body: JSON.stringify({
                    displayName:name
                })
            });

            console.log(response.status);
            console.log(await response.json());

            setMessage("メール認証が完了しました")
        }
    }
    return(
        <>
            <h1>メールを確認してください</h1>
            <button onClick = {verificationhandler}>メール認証完了</button>
            <p>{message}</p>
        </>
    )
}