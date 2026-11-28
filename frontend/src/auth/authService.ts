import {createUserWithEmailAndPassword} from "firebase/auth"
import { auth } from "../lib/firebase"

export const singUp = async ( 
    email:string,
    password:string
) => {
    const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
    )

    return result.user
}
