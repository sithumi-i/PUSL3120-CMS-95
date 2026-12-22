
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function DashboardLayout({ title, children }) {
    const { user, workspace, logout } = useAuth();
    const navigate = useNavigate();

    const [menuOpen, setMenuOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const initials = user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("");

    const links = [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        ...(user.role === "admin"
            ? [{ to: "/users", label: "User Management", icon: "users" }]
            : []),
        ...(user.role === "admin" && workspace?.type === "organization"
            ? [{ to: "/invitations", label: "Invitations", icon: "mail" }]
            : []),
        { to: "/profile", label: "My Profile", icon: "profile" },
    ];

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
        <div className="m1-shell">
            {menuOpen && (
                <button
                    className="m1-overlay"
                    aria-label="Close navigation"
                    onClick={() => setMenuOpen(false)}
                />
            )}

            <aside className={`m1-sidebar ${menuOpen ? "is-open" : ""}`}>
                <div className="m1-brand">
                    <div className="brand-icon">
                        <NavIcon name="logo" />
                    </div>
                    <span>OmniPost CMS</span>
                </div>

                <div className="m1-workspace">
                    <small>YOUR WORKSPACE</small>
                    <strong>{workspace?.name}</strong>
                    <span>{workspace?.type}</span>
                </div>

                <div className="m1-nav-label">WORKSPACE</div>

                <nav className="m1-navigation" aria-label="Workspace navigation">
                    {links.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            onClick={() => setMenuOpen(false)}
                            className={({ isActive }) =>
                                `m1-nav-link ${isActive ? "active" : ""}`
                            }
                        >
                            <NavIcon name={link.icon} />
                            {link.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="m1-sidebar-footer">
                    <div className="m1-user">
                        <div className="m1-avatar">{initials}</div>
                        <div className="m1-user-details">
                            <strong>{user.name}</strong>
                            <small>{user.role}</small>
                        </div>
                    </div>

                    <button
                        className="m1-logout"
                        onClick={handleLogout}
                        disabled={submitting}
                    >
                        <NavIcon name="logout" />
                        {submitting ? "Signing out..." : "Sign out"}
                    </button>
                </div>
            </aside>

            <div className="m1-main">
                <header className="m1-topbar">
                    <div className="m1-breadcrumb">
                        <button
                            className="m1-menu-toggle"
                            aria-label="Open navigation"
                            aria-expanded={menuOpen}
                            onClick={() => setMenuOpen(!menuOpen)}
                        >
                            <NavIcon name="menu" />
                        </button>
                        <span>Workspace</span>
                        <span>/</span>
                        <strong>{title}</strong>
                    </div>

                    <NavLink to="/profile" className="m1-top-profile">
                        <div className="m1-avatar">{initials}</div>
                        <span>{user.role}</span>
                    </NavLink>
                </header>

                <main className="m1-content">
                    {error && (
                        <div className="error-message" role="alert">
                            {error}
                        </div>
                    )}
                    {children}
                </main>
            </div>
        </div>
    );
}

function NavIcon({ name }) {
    const paths = {
        logo: "M3 11L21 3L14 21L10 14L3 11ZM10 14L21 3",
        dashboard: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
        users: "M16 21V19A4 4 0 0 0 12 15H6A4 4 0 0 0 2 19V21M9 11A4 4 0 1 0 9 3A4 4 0 1 0 9 11M22 21V19A4 4 0 0 0 19 15M16 3A4 4 0 0 1 16 11",
        mail: "M3 5H21V19H3ZM3 5L12 13L21 5",
        profile: "M12 12A4 4 0 1 0 12 4A4 4 0 1 0 12 12M4 21V19A8 8 0 0 1 20 19V21",
        logout: "M10 17L15 12L10 7M15 12H3M14 3H21V21H14",
        menu: "M4 6H20M4 12H20M4 18H20",
    };

    return (
        <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={paths[name]} />
        </svg>
    );
}
