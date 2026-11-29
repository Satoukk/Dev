import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import SignUp from './page/SingUp'
import Verification from "./page/Verification"

function App() {
    return(
      <>
       <BrowserRouter>
            <Routes>
                <Route path="/" element={<SignUp />} />
                <Route path="/Verification" element={<Verification/>}/>
            </Routes>
       </BrowserRouter>
      </>
    )
}

export default App