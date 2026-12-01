import { useState } from "react"
import styles from "../css/Login.module.css"
import { login } from "../auth/authService"
import { useNavigate ,Link} from "react-router-dom"


export default function Login(){
    const [password,setPassword] = useState("");
    const [email,setEmail] = useState("");
    const [message,setMessage] = useState("");
    const navigate = useNavigate();

    //Login処理
    const handlerLogin = async() => {
        try{
            const user = await login(email,password);

            if(!user){
                setMessage("ユーザー情報がありません");
            }else{
                 console.log(user);
                 navigate("/Home");
            }
        }catch(error){
            console.error(error);
        }
    }
    return(
        <main className={styles.page}>
            <section className={styles.card}>
                <div className={styles.brand}><span className={styles.brandMark}>D</span><span>DevPath</span></div>
                <div className={styles.heading}><p className={styles.eyebrow}>WELCOME BACK</p><h1>ログイン</h1><p className={styles.description}>アカウントにログインして、就職活動の管理を続けましょう。</p></div>
                <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void handlerLogin() }}>
                    <label className={styles.field}>メールアドレス<input type="email" placeholder="you@example.com" onChange={(e)=>setEmail(e.target.value)} value={email} required /></label>
                    <label className={styles.field}>パスワード<input type="password" placeholder="パスワードを入力" onChange={(e)=>setPassword(e.target.value)} value={password} required /></label>
                    <button className={styles.submit} type="submit">ログイン</button>
                </form>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <p className={styles.footer}>アカウントをお持ちでない方は <Link to="/">新規登録</Link></p>
            </section>
            <p className={styles.copyright}>© 2025 DevPath</p>
        </main>
    )
} 
