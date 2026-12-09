import {useState,useEffect} from "react"
import { getIdToken } from "../auth/authService";
import  Header  from "../components/header"
import CompanyList from "../components/CompanyList"
import Schedules from "../components/Schedules"
import ButtonNavigation from "../components/ButtonNavigation"
import styles from "../css/Home.module.css";

type Company ={
    companyCount:number,
    inProgressCount:number,
    offeredCount:number
}

type Schedule = {
    id: number,
    title: string,
    companyName: string | null,
    scheduled_on: string,
    start_time: string | null,
    end_time: string | null
}

//スケジュールの予定を取得
const getUpcomingSchedules = async () => {
    
    const token = await getIdToken();

    const response = await fetch("/api/v1/schedules/upcoming", {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    // ここから追加
    if (!response.ok) {
        throw new Error("予定の取得に失敗しました");
    }

    const result = await response.json();

    return result.data;
};

export default function Home(){
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [company,setCompany] = useState<Company>({
        companyCount: 0,
        inProgressCount: 0,
        offeredCount: 0
    })
    useEffect(()=>{
        //企業情報取得

     

        const companyhandler = async () =>{
        const token = await getIdToken();

        const response = await fetch("/api/v1/dashboard",{
                  headers: {
                  Authorization: `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error("企業情報の取得に失敗しました");
            }

            const result = await response.json();
            
            setCompany(result.data)
        }

        //予定取得
        const scheduleHandler = async () => {
           setIsLoading(true);

            try {
                const data = await getUpcomingSchedules();
                setSchedules(data);

            } catch (error) {
                console.error("予定取得エラー", error);
                alert("予定の取得に失敗しました");

            } finally {
                setIsLoading(false);
            }
        };

        companyhandler();
        scheduleHandler();
    },[])
    return (
    <div className={styles.home}>
        <Header/>

        <main className={styles.main}>

            <div className={styles.introduction}>
                <h2>就活状況</h2>
                <p>一歩ずつ、自分の未来へ。</p>
            </div>

            <CompanyList {...company}/>

            <Schedules
                schedules={schedules}
                isLoading={isLoading}
            />

        </main>

        <ButtonNavigation/>
    </div>
);
}