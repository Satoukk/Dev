import { Link } from "react-router-dom";
import { Clock, ChevronRight } from "lucide-react";
import styles from "../css/Schedules.module.css";


type Schedule = {
    id: number,
    title: string,
    companyName: string | null,
    scheduled_on: string,
    start_time: string | null,
    end_time: string | null
};

type Props = {
    schedules: Schedule[];
    isLoading: boolean;
};

export default function Schedules(props: Props) {

    if (props.isLoading) {
        return <p>予定を取得中...</p>;
    }

    return (
        <>
            <h2>直近の予定</h2>
            <Link to="/carender">すべて見る</Link>

            {props.schedules.length === 0 && (
               <p>直近の予定はありません</p>
            )}

                {props.schedules.map((schedule) => {
                const date = schedule.scheduled_on.split("-");

                const day = new Date(
                    Number(date[0]),
                    Number(date[1]) - 1,
                    Number(date[2])
                );

                const dayNumber = day.getDay();

                const week = ["日", "月", "火", "水", "木", "金", "土"];

                const dayName = week[dayNumber];

                const startTime = schedule.start_time;
                const endTime = schedule.end_time;

                let timeText = "時間未定";

                if (startTime && endTime) {
                    timeText = `${startTime} ～ ${endTime}`;
                } else if (startTime) {
                    timeText = startTime;
                } else if (endTime) {
                    timeText = `${endTime}まで`;
                }

                return (
                    <div className={styles.card} key={schedule.id}>

                        <div className={styles.date}>
                            <span>{Number(date[1])}月</span>
                            <strong>{Number(date[2])}</strong>
                            <span>{dayName}曜日</span>
                        </div>

                        <div className={styles.detail}>
                            <h3>{schedule.title}</h3>
                            <p>{schedule.companyName ?? "企業未設定"}</p>
                            <p>
                                <Clock size={14}/>
                                {timeText}
                            </p>
                        </div>

                        <ChevronRight size={20}/>
                    </div>
                    );
                })}
        </>

    );
}