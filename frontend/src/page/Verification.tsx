import { checkEmailVerification,getDisplayName,getIdToken } from "../auth/authService";
import { useState } from "react"
import { Link } from "react-router-dom"
import styles from "../css/Verification.module.css"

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
        <main className={styles.page}>
            <section className={styles.card}>
                <div className={styles.brand}><span className={styles.brandMark}>D</span><span>DevPath</span></div>
                <div className={styles.icon} aria-hidden="true">✉</div>
                <div className={styles.heading}><p className={styles.eyebrow}>ONE LAST STEP</p><h1>メールを確認してください</h1><p className={styles.description}>登録したメールアドレスに確認メールをお送りしました。メール内の案内に沿って認証したあと、下のボタンを押してください。</p></div>
                <button className={styles.submit} type="button" onClick={verificationhandler}>メール認証を確認する</button>
                {message && <p className={styles.message} role="status">{message}</p>}
                <p className={styles.footer}>認証後はこちらから <Link to="/Login">ログイン</Link></p>
            </section>
            <p className={styles.copyright}>© 2025 DevPath</p>
        </main>
    )
}
