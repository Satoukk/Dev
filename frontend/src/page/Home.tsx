import {useState,useEffect} from "react"
import  Header  from "../components/header"
import CompanyList from "../components/CompanyList"
import Schedules from "../components/Schedules"
import ButtonNavigation from "../components/ButtonNavigation"

type Company ={
    companyCount:number,
    inProgressCount:number,
    offeredCount:number
}
export default function Home(){
    const [company,setCompany] = useState<Company>({
        companyCount: 0,
        inProgressCount: 0,
        offeredCount: 0
    })
    useEffect(()=>{
        const companyhandler = async () =>{
            const response = await fetch("/api/v1/dashboard");
            const result = await response.json();
            
            setCompany(result.data)
        }

        companyhandler();
    },[])
    return(
        <>
            <Header/>
            <CompanyList {...company}/>
            <Schedules/>
            <ButtonNavigation/>
        </>
    )
}