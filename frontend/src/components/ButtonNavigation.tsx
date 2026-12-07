import {
    House,
    Building2,
    Armchair,
    CalendarDays
} from "lucide-react";

import styles from "../css/ButtonNavigation.module.css";

export default function ButtonNavigation() {
    return (
        <div className={styles.navigation}>
            <button className={styles.active}>
                <House size={22}/>
                ホーム
            </button>

            <button>
                <Building2 size={22}/>
                企業一覧
            </button>

            <button>
                <Armchair size={22}/>
                おへや
            </button>

            <button>
                <CalendarDays size={22}/>
                カレンダー
            </button>
        </div>
    );
}