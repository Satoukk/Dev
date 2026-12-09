import { BrowserRouter, Routes, Route } from 'react-router-dom'

import SignUp from './page/SingUp'
import Verification from "./page/Verification"
import Login from "./page/Login"
import Settings from "./page/Settings"
import Home from "./page/Home"
import Companies from "./page/Companies";

function App() {
    return(
      <>
       <BrowserRouter>
            <Routes>
                <Route path="/" element={<SignUp />} />
                <Route path="/Verification" element={<Verification/>}/>
                <Route path="/Login" element={<Login/>}/>
                <Route path="/Settings" element={<Settings/>}/>
                <Route path="/Home" element={<Home/>}/>
                <Route path="/Companies" element={<Companies/>}/>
            </Routes>
       </BrowserRouter>
      </>
    )
}

export default App
