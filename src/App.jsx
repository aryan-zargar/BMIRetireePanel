import React, { useEffect, useState } from "react";
import './App.css'
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import Login from "./pages/Login";
import MainPanel from "./pages/MainPanel";
import PayslipPage from "./pages/PayslipPage";
import AdministrativeRules from "./pages/AdministrativeRules";
import axios from "axios";
import NotFound from "./pages/NotFound";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    localStorage.getItem("token") ? true : false,
  );

  const PrivateRoute = ({ children }) => {
    return isLoggedIn ? children : <Navigate to="/" replace />;
  };

  useEffect(() => {
    axios
      .get("http://192.168.5.95:8080/api/v1/payroll-slips/user", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })
      .catch((error) => {
        if (
          error.response &&
          error.response.status === 401 &&
          error.response.data?.code === "SESSION_EXPIRED"
        ) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          setIsLoggedIn(false);
          navigate("/", { replace: true });
        }

        console.log(error);
      });
  }, []);

  return (
    <div style={{fontFamily:"Rubik"}} >
      <Router >
        <Routes>
          <Route path="/" element={<Login setIsLoggedIn={setIsLoggedIn} />} />
          <Route
            path="/panel"
            element={
              <PrivateRoute>
                <MainPanel setIsLoggedIn={setIsLoggedIn} />
              </PrivateRoute>
            }
          />
          <Route
            path="/payslip"
            element={
              <PrivateRoute>
                <PayslipPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/administrative-rules"
            element={
              <PrivateRoute>
                <AdministrativeRules />
              </PrivateRoute>
            }
          />
          <Route
            path="*"
            element={<NotFound/>}
          />
        </Routes>
      </Router>
    </div>
  );
}

export default App;
