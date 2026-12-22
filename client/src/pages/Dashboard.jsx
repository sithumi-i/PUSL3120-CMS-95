
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import DashboardLayout from "../layouts/DashboardLayout";

export default function Dashboard() {
    const { user, workspace } = useAuth();

    const actions = [
        ...(user.role === "admin"
            ? [{
                to: "/users",
                title: "Manage users",
                description: "Manage team members, roles and permissions.",
            }]
            : []),
        ...(user.role === "admin" && workspace?.type === "organization"
            ? [{
                to: "/invitations",
                title: "Invite employees",
                description: "Add new members to your organization.",
            }]
            : []),
        {
            to: "/profile",
            title: "My profile",
            description: "View and update your account information.",
        },
    ];

    return (
        <DashboardLayout title="Dashboard">
            <div className="m1-page-heading">
                <div className="m1-eyebrow">WORKSPACE OVERVIEW</div>
                <h1>Welcome back, {user.name}!</h1>
                <p className="muted">
                    Manage your workspace and team from one place.
                </p>
            </div>

            <div className="dashboard-grid">
                <article className="info-card">
                    <h2>Workspace type</h2>
                    <div className="m1-stat">{workspace?.type}</div>
                    <p className="muted">{workspace?.name}</p>
                </article>

                <article className="info-card">
                    <h2>Your role</h2>
                    <div className="m1-stat">
                        {user.role === "admin" ? "Administrator" : user.role}
                    </div>
                    <p className="muted">Workspace access level</p>
                </article>

                <article className="info-card">
                    <h2>Account status</h2>
                    <div className="m1-stat">
                        <span className={`status-badge ${user.status}`}>
                            {user.status}
                        </span>
                    </div>
                    <p className="muted">Current account status</p>
                </article>
            </div>

            <section className="management-panel">
                <h2>Quick actions</h2>
                <p className="muted">
                    Access your workspace tools.
                </p>

                <div className="m1-quick-actions">
                    {actions.map((action) => (
                        <Link
                            key={action.to}
                            to={action.to}
                            className="m1-action-card"
                        >
                            <div>
                                <strong>{action.title}</strong>
                                <p>{action.description}</p>
                            </div>
                            <span aria-hidden="true">→</span>
                        </Link>
                    ))}
                </div>
            </section>

            <div className="m1-detail-grid">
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
            </div>
        </DashboardLayout>
    );
}
