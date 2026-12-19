
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
    const { register, isAuthenticated, loading } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        workspaceType: "individual",
        workspaceName: "",
    });

    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (form.password !== form.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (form.password.length < 8) {
            setError("Password must contain at least 8 characters.");
            return;
        }

        if (new TextEncoder().encode(form.password).length > 72) {
            setError("Password must not exceed 72 bytes.");
            return;
        }

        setSubmitting(true);

        try {
            await register({
                name: form.name,
                email: form.email,
                password: form.password,
                workspaceType: form.workspaceType,
                ...(form.workspaceType === "organization"
                    ? { workspaceName: form.workspaceName }
                    : {}),
            });

            navigate("/login", { replace: true });
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Registration failed. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return <p>Loading...</p>;
    }

    if (isAuthenticated) {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <main className="auth-page">
            <section className="auth-card">
                <div className="brand">OmniPost CMS</div>

                <h1>Create your account</h1>
                <p className="muted">
                    Get started with your own workspace.
                </p>

                {error && (
                    <div className="error-message" role="alert">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <label htmlFor="name">Full name</label>
                    <input
                        id="name"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        autoComplete="name"
                        required
                    />

                    <label htmlFor="email">Email address</label>
                    <input
                        id="email"
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        autoComplete="email"
                        required
                    />

                    <label htmlFor="workspaceType">
                        Workspace type
                    </label>

                    <select
                        id="workspaceType"
                        name="workspaceType"
                        value={form.workspaceType}
                        onChange={handleChange}
                    >
                        <option value="individual">
                            Individual
                        </option>
                        <option value="organization">
                            Organization
                        </option>
                    </select>

                    {form.workspaceType === "organization" && (
                        <>
                            <label htmlFor="workspaceName">
                                Organization name
                            </label>

                            <input
                                id="workspaceName"
                                name="workspaceName"
                                value={form.workspaceName}
                                onChange={handleChange}
                                required
                            />
                        </>
                    )}

                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        name="password"
                        value={form.password}
                        onChange={handleChange}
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
                        name="confirmPassword"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        autoComplete="new-password"
                        required
                    />

                    <button type="submit" disabled={submitting}>
                        {submitting
                            ? "Creating account..."
                            : "Create account"}
                    </button>
                </form>

                <p className="auth-footer">
                    Already have an account?{" "}
                    <Link to="/login">Sign in</Link>
                </p>
            </section>
        </main>
    );
}
