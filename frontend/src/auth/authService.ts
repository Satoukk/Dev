import {createUserWithEmailAndPassword,updateProfile,sendEmailVerification} from "firebase/auth"
import { auth } from "../lib/firebase"
import { signInWithEmailAndPassword } from "firebase/auth";

export const singUp = async ( 
    username:string,
    email:string,
    password:string
) => {
    const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
    )
    const user = result.user;

    await updateProfile(user,{
        displayName:username
    });

    await sendEmailVerification(user);

    return result.user
}

export const checkEmailVerification = async () => {
    const user = auth.currentUser

    if(!user){
        return false
    }

    await user.reload();

    return user.emailVerified;
};

export const getDisplayName = async () => {
    const user = auth.currentUser;

    return await user?.displayName;
};

//トークンを取得
export const getIdToken = async () => {

    await auth.authStateReady();

    const user = auth.currentUser;

    if (!user) {
        throw new Error("ログインしていません");
    }

    return await user.getIdToken(true);
};

export const login = async(
    email:string,
    password:string
) =>{
    const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
    );

    return credential.user;
}