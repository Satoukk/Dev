import { Settings } from "lucide-react";
import { Link } from "react-router-dom";

type Props = {
    title:string;
};

export default function Header(props:Props){
    return(
        <>
            <h1>{props.title ?? "Devpath"}</h1>
            <Link to="/Settings">
                <Settings size={24} color="#806b72"/>
            </Link>
        </>
    )
}