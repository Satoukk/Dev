import {useState} from "react"
import styles from "../css/CompanyList.module.css"

type Props ={
    companyCount:number,
    inProgressCount:number,
    offeredCount:number
}

export default function CommpanyList(props:Props){
    return(
        <>
            <div className={styles.box}>
                <div className={styles.card}>
                    <p>登録企業数</p>
                    <strong>{props.companyCount}</strong>
                </div>
                <div className={styles.card}>
                    <p>選考企業数</p>
                    <strong>{props.inProgressCount}</strong>
                </div>
                <div className={styles.card}>
                    <p>内定企業数</p>
                    <strong>{props.offeredCount}</strong>
                </div>
            </div>
        </>
    )
}