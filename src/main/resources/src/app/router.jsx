import { Navigate, createBrowserRouter, useLocation } from "react-router-dom";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import MessengerPage from "@/pages/MessengerPage";
import ProtectedRoute from "@/features/auth/ProtectedRoute";
import { useAuth } from "@/features/auth/AuthContext";

function RouteLoader() {
    return (
        <div className="page-loader">
            <div className="page-loader__spinner" />
            <p>Загрузка...</p>
        </div>
    );
}

function HomeRedirect() {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return <RouteLoader />;
    }

    return <Navigate to={isAuthenticated ? "/messenger" : "/login"} replace />;
}

function GuestRoute({ children }) {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <RouteLoader />;
    }

    if (isAuthenticated) {
        const redirectTo = location.state?.from?.pathname || "/messenger";
        return <Navigate to={redirectTo} replace />;
    }

    return children;
}

export const router = createBrowserRouter(
    [
        {
            path: "/",
            element: <HomeRedirect />,
        },
        {
            path: "/login",
            element: (
                <GuestRoute>
                    <LoginPage />
                </GuestRoute>
            ),
        },
        {
            path: "/register",
            element: (
                <GuestRoute>
                    <RegisterPage />
                </GuestRoute>
            ),
        },
        {
            path: "/forgot-password",
            element: (
                <GuestRoute>
                    <ForgotPasswordPage />
                </GuestRoute>
            ),
        },
        {
            path: "/messenger",
            element: (
                <ProtectedRoute>
                    <MessengerPage />
                </ProtectedRoute>
            ),
        },
        {
            path: "*",
            element: <Navigate to="/" replace />,
        },
    ],
    {
        future: {
            v7_startTransition: true,
        },
    },
);
