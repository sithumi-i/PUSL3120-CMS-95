
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import authService from "../services/authService";

export default function AcceptInvitation() {
    const navigate = useNavigate();
    const { isAuthenticated, loading } = useAuth();

    const [token, setToken] = useState(() =>
        new URLSearchParams(
            window.location.hash.slice(1)
        ).get("token") || ""
    );

    const [name, setName] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (!/^[a-f0-9]{64}$/i.test(token.trim())) {
            setError("Invalid invitation token.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (password.length < 8) {
            setError(
                "Password must contain at least 8 characters."
            );
            return;
        }

        if (new TextEncoder().encode(password).length > 72) {
            setError("Password must not exceed 72 bytes.");
            return;
        }

        setSubmitting(true);

        try {
            await authService.acceptInvitation({
                token: token.trim(),
                name: name.trim(),
                password,
            });

            navigate("/login", { replace: true });
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to accept invitation."
            );
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return <p>Loading...</p>;
    }

    if (isAuthenticated) {
        return (
            <main className="auth-page">
                <section className="auth-card">
                    <h1>Already signed in</h1>

                    <p>
                        Please log out before accepting
                        an employee invitation.
                    </p>

                    <Link
                        to="/dashboard"
                        className="primary-link"
                    >
                        Back to Dashboard
                    </Link>
                </section>
            </main>
        );
    }

    return (
        <main className="auth-page">
            <section className="auth-card">
                <div className="brand">OmniPost CMS</div>

                <h1>Join your organization</h1>

                <p className="muted">
                    Accept your invitation and create
                    your employee account.
                </p>

                {error && (
                    <div className="error-message" role="alert">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <label htmlFor="token">
                        Invitation token
                    </label>

                    <input
                        id="token"
                        type="password"
                        value={token}
                        onChange={(event) =>
                            setToken(event.target.value)
                        }
                        autoComplete="off"
                        required
                    />

                    <label htmlFor="name">Full name</label>

                    <input
                        id="name"
                        value={name}
                        onChange={(event) =>
                            setName(event.target.value)
                        }
                        autoComplete="name"
                        required
                    />

                    <label htmlFor="password">Password</label>

                    <input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(event) =>
                            setPassword(event.target.value)
                        }
                        autoComplete="new-password"
                        minLength={8}
                        required
                    />

                    <label htmlFor="confirmPassword">
                        Confirm password
                    </label>

                    <input
                        id="confirmPassword"
                        type="password"
                        value={confirmPassword}
                        onChange={(event) =>
                            setConfirmPassword(event.target.value)
                        }
                        autoComplete="new-password"
                        required
                    />

                    <button
                        type="submit"
                        disabled={submitting}
                    >
                        {submitting
                            ? "Joining workspace..."
                            : "Accept Invitation"}
                    </button>
                </form>

                <p className="auth-footer">
                    <Link to="/login">Back to Sign in</Link>
                </p>
            </section>
        </main>
    );
}
