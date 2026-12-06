import { Settings } from "lucide-react";
import { Link } from "react-router-dom";
import styles from "../css/Header.module.css"

type Props = {
    title?: string;
};

export default function Header(props: Props) {
    return(
        <>
            <header className={styles.header}>
                <h1>{props.title ?? "DevPath"}</h1>
                <Link to="/Settings">
                    <Settings size={24} color="#806b72" />
                </Link>
            </header>
        </>
    );
}