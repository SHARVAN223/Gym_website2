import { Navigate, useLocation } from "react-router-dom";

const ProtectedRoute = ({ children }) => {
    const location = useLocation();
    const token = localStorage.getItem("access");

  
    if (token) {
        return children;
    }

  
    const planId = new URLSearchParams(location.search).get("plan");

    if (planId) {
        localStorage.setItem("pendingPlanId", planId);
    }

    return (
        <Navigate
            to={planId ? `/login?plan=${planId}` : "/login"}
            replace
        />
    );
};

export default ProtectedRoute;