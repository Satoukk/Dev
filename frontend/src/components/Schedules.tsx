import { Link } from "react-router-dom";
import { Clock, ChevronRight } from "lucide-react";
import styles from "../css/Schedules.module.css";

export default function Schedules() {
    return (
        <section className={styles.container}>

            <div className={styles.header}>
                <h2>直近の予定</h2>
                <Link to="/calendar">すべて見る</Link>
            </div>

            <div className={styles.card}>

                <div className={styles.date}>
                    <span>12月</span>
                    <strong>08</strong>
                    <span>火曜日</span>
                </div>

                <div className={styles.detail}>
                    <h3>一次面接</h3>
                    <p>ABCテック</p>
                    <p>
                        <Clock size={14} />
                        13:00〜14:00
                    </p>
                </div>

                <ChevronRight size={20} />

            </div>

        </section>
    );
}