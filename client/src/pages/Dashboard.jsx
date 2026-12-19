
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
    const { user, workspace, logout } = useAuth();
    const navigate = useNavigate();

    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleLogout() {
        setSubmitting(true);
        setError("");

        try {
            await logout();
            navigate("/login", { replace: true });
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Logout failed. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="dashboard-page">
            <header className="dashboard-header">
                <div className="brand">OmniPost CMS</div>

                <button
                    onClick={handleLogout}
                    disabled={submitting}
                >
                    {submitting ? "Signing out..." : "Logout"}
                </button>
            </header>

            <section className="dashboard-content">
                <h1>Welcome, {user.name}</h1>

                <p className="muted">
                    You are signed in to your workspace.
                </p>

                {error && (
                    <div className="error-message" role="alert">
                        {error}
                    </div>
                )}

                <div className="dashboard-grid">
                    <article className="info-card">
                        <h2>Account information</h2>
                        <p><strong>Name:</strong> {user.name}</p>
                        <p><strong>Email:</strong> {user.email}</p>
                        <p><strong>Role:</strong> {user.role}</p>
                        <p><strong>Status:</strong> {user.status}</p>
                    </article>

                    <article className="info-card">
                        <h2>Workspace information</h2>
                        <p><strong>Name:</strong> {workspace?.name}</p>
                        <p><strong>Type:</strong> {workspace?.type}</p>
                        <p><strong>Status:</strong> {workspace?.status}</p>
                    </article>

                    {user.role === "admin" && (
                        <article className="info-card">
                            <h2>Administration</h2>
                            <p>You have administrator access.</p>

                            {workspace?.type === "organization" && (
                                <p>
                                    Employee invitation and management
                                    features will be available here.
                                </p>
                            )}
                        </article>
                    )}
                </div>
            </section>
        </main>
    );
}
