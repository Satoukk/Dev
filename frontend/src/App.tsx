import { BrowserRouter, Routes, Route } from 'react-router-dom'

import SignUp from './page/SingUp'
import Verification from "./page/Verification"
import Login from "./page/Login"


function App() {
    return(
      <>
       <BrowserRouter>
            <Routes>
                <Route path="/" element={<SignUp />} />
                <Route path="/Verification" element={<Verification/>}/>
                <Route path="/Login" element={<Login/>}/>
            </Routes>
       </BrowserRouter>
      </>
    )
}

export default App
