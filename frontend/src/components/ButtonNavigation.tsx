import styles from "../css/ButtonNavigation.module.css"

export default function ButtonNavigation(){
    return(
        <>
            <div className={styles.navigation}>
                <button>ホーム</button>
                <button>企業一覧</button>
                <button>おへや</button>
                <button>カレンダー</button>
            </div>
        </>
    )
}