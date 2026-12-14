import { BrowserRouter, Routes, Route } from 'react-router-dom'

import SignUp from './page/SingUp'
import Verification from "./page/Verification"
import Login from "./page/Login"
import Settings from "./page/Settings"
import Home from "./page/Home"
import Companies from "./page/Companies";
import CompanyNew from "./page/CompanyNew";
import CompanyDetail from "./page/CompanyDetail";
import ApplicationNew from "./page/ApplicationNew";
import SelectionStepNew from "./page/SelectionStepNew";
import SelectionStepDetail from "./page/SelectionStepDetail";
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
                <Route path="/Companies" element={<Companies />}/>
                <Route path="/Companies/New" element={<CompanyNew />}/>
                <Route path="/Companies/:id" element={<CompanyDetail />}/>
                <Route path="/Companies/:id/Applications/New" element={<ApplicationNew />}/>
                <Route path="/Companies/:id/Applications/:applicationId/Steps/New" element={<SelectionStepNew />}/>
                <Route path="/Companies/:id/Applications/:applicationId/Steps/:stepId" element={<SelectionStepDetail />}/>
            </Routes>
       </BrowserRouter>
      </>
    )
}

export default App
