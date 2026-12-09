import {
    House,
    Building2,
    Armchair,
    CalendarDays
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {  useLocation } from "react-router-dom";

import styles from "../css/ButtonNavigation.module.css";

export default function ButtonNavigation() {
    const navigate = useNavigate();
    return (
        <div className={styles.navigation}>
            <button className={location.pathname === "/Home" ? styles.active : ""} onClick={()=>navigate("/Home")} >
                <House size={22}/>
                ホーム
            </button>

            <button className={location.pathname === "/Companies" ? styles.active : ""} onClick={()=>navigate("/Companies")}>
                <Building2 size={22} />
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