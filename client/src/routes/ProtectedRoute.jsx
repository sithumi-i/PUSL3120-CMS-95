
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ allowedRoles }) {
    const {
        user,
        loading,
        isAuthenticated,
        sessionError,
    } = useAuth();

    if (loading) {
        return (
            <main className="auth-page">
                <p>Loading your workspace...</p>
            </main>
        );
    }

    if (sessionError && !isAuthenticated) {
        return (
            <main className="auth-page">
                <section className="auth-card">
                    <p role="alert">{sessionError}</p>
                    <button onClick={() => window.location.reload()}>
                        Try again
                    </button>
                </section>
            </main>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}
