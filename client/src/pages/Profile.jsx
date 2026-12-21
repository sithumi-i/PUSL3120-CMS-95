
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import userService from "../services/userService";

export default function Profile() {
    const { user, workspace, refreshProfile } = useAuth();

    const [name, setName] = useState(user.name);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const initials = user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join("");

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!name.trim()) {
            setError("Full name is required.");
            return;
        }

        if (name.trim() === user.name) {
            setError("No changes to save.");
            return;
        }

        setSubmitting(true);

        try {
            await userService.updateProfile({
                name: name.trim(),
            });

            try {
                await refreshProfile();
                setSuccess("Profile updated successfully.");
            } catch {
                setSuccess(
                    "Profile saved. Refresh the page to see your updated information."
                );
            }
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to update profile. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="dashboard-page">
            <header className="dashboard-header">
                <div className="brand">OmniPost CMS</div>

                <Link to="/dashboard" className="primary-link">
                    Back to Dashboard
                </Link>
            </header>

            <section className="dashboard-content">
                <h1>My Profile</h1>

                <p className="muted">
                    View and manage your account information.
                </p>

                <article className="info-card profile-card">
                    <div className="profile-summary">
                        <div className="profile-avatar">
                            {initials}
                        </div>

                        <div>
                            <h2>{user.name}</h2>

                            <p className="profile-role">
                                {user.role} · {user.status}
                            </p>
                        </div>
                    </div>

                    {error && (
                        <div className="error-message" role="alert">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="success-message" role="status">
                            {success}
                        </div>
                    )}

                    <form
                        className="profile-form"
                        onSubmit={handleSubmit}
                    >
                        <label htmlFor="profile-name">
                            Full name
                        </label>

                        <input
                            id="profile-name"
                            type="text"
                            value={name}
                            onChange={(event) =>
                                setName(event.target.value)
                            }
                            required
                            disabled={submitting}
                        />

                        <label htmlFor="profile-email">
                            Email address
                        </label>

                        <input
                            id="profile-email"
                            type="email"
                            value={user.email}
                            readOnly
                        />

                        <label htmlFor="profile-role">
                            Role
                        </label>

                        <input
                            id="profile-role"
                            value={user.role}
                            readOnly
                        />

                        <label htmlFor="profile-workspace">
                            Workspace
                        </label>

                        <input
                            id="profile-workspace"
                            value={workspace?.name || ""}
                            readOnly
                        />

                        <label htmlFor="profile-type">
                            Workspace type
                        </label>

                        <input
                            id="profile-type"
                            value={workspace?.type || ""}
                            readOnly
                        />

                        <label htmlFor="profile-status">
                            Account status
                        </label>

                        <input
                            id="profile-status"
                            value={user.status}
                            readOnly
                        />

                        <p className="profile-note">
                            You can update your full name.
                            Other account details are read-only.
                        </p>

                        <button
                            type="submit"
                            disabled={submitting}
                        >
                            {submitting
                                ? "Saving..."
                                : "Save Changes"}
                        </button>
                    </form>
                </article>
            </section>
        </main>
    );
}
