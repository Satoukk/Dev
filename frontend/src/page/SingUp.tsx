import { useState } from "react"
import { useNavigate ,Link} from "react-router-dom"
import { singUp } from "../auth/authService"
import styles from "../css/SingUp.module.css"

export default function SingUp(){
    const navigate = useNavigate();
    const [email,setEmail] = useState("");
    const [password,setPassword] = useState("");
    const [ name,setName ] = useState("");
    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const singUpHandler = async() => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        try{
            await singUp(name.trim(),email.trim(),password)

            // Account creation succeeded; continue to email verification.
            console.log("登録成功")
            navigate("/Verification")
        }catch{
            setMessage("登録できませんでした。入力内容をご確認ください。")
        } finally {
            setIsSubmitting(false);
        }
    }

    return(
        <main className={styles.page}>
            <section className={styles.card}>
                <div className={styles.brand}><span className={styles.brandMark}>D</span><span>DevPath</span></div>
                <div className={styles.heading}><p className={styles.eyebrow}>START YOUR JOURNEY</p><h1>新規登録</h1><p className={styles.description}>まずはアカウントを作成して、就職活動をスマートに管理。</p></div>
                <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void singUpHandler() }}>
                    <label className={styles.field}>ユーザー名<input type="text" autoComplete="name" placeholder="山田 花子" value={name} onChange={(e)=>setName(e.target.value)} required /></label>
                    <label className={styles.field}>メールアドレス<input type="email" autoComplete="email" placeholder="you@example.com" onChange={(e)=>setEmail(e.target.value)} value={email} required /></label>
                    <label className={styles.field}>パスワード<input type="password" autoComplete="new-password" placeholder="8文字以上で入力" onChange={(e)=>setPassword(e.target.value)} value={password} minLength={8} required /></label>
                    <button className={styles.submit} type="submit" disabled={isSubmitting}>{isSubmitting ? "登録中…" : "アカウントを作成"}</button>
                </form>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <p className={styles.footer}>すでにアカウントをお持ちですか？ <Link to="/Login">ログイン</Link></p>
            </section>
            <p className={styles.copyright}>© 2025 DevPath</p>
        </main>
            )
}
