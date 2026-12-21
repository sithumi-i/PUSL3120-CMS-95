
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import userService from "../services/userService";

export default function UserManagement() {
    const { user, workspace } = useAuth();

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [busyId, setBusyId] = useState(null);
    const [search, setSearch] = useState("");

    useEffect(() => {
        let active = true;

        userService.getUsers()
            .then((data) => {
                if (active) setUsers(data);
            })
            .catch((error) => {
                if (active) {
                    setError(
                        error.response?.data?.message ||
                        "Unable to load users."
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    async function handleRoleChange(userId, role) {
        setError("");
        setSuccess("");
        setBusyId(userId);

        try {
            const updatedUser =
                await userService.updateUserRole(userId, role);

            setUsers((previous) =>
                previous.map((item) =>
                    (item._id || item.id) === userId
                        ? updatedUser
                        : item
                )
            );

            setSuccess("User role updated successfully.");
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to update user role."
            );
        } finally {
            setBusyId(null);
        }
    }

    async function handleStatusChange(member) {
        const userId = member._id || member.id;

        const nextStatus =
            member.status === "active"
                ? "inactive"
                : "active";

        const confirmed = window.confirm(
            `Are you sure you want to ${
                nextStatus === "inactive"
                    ? "deactivate"
                    : "activate"
            } ${member.name}?`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");
        setBusyId(userId);

        try {
            const updatedUser =
                await userService.updateUserStatus(
                    userId,
                    nextStatus
                );

            setUsers((previous) =>
                previous.map((item) =>
                    (item._id || item.id) === userId
                        ? updatedUser
                        : item
                )
            );

            setSuccess("User status updated successfully.");
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to update user status."
            );
        } finally {
            setBusyId(null);
        }
    }

    const filteredUsers = users.filter((member) =>
        `${member.name} ${member.email} ${member.role}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    return (
        <main className="dashboard-page">
            <header className="dashboard-header">
                <div className="brand">OmniPost CMS</div>

                <Link to="/dashboard" className="primary-link">
                    Back to Dashboard
                </Link>
            </header>

            <section className="dashboard-content">
                <h1>User Management</h1>

                <p className="muted">
                    Manage users and permissions in{" "}
                    {workspace?.name}.
                </p>

                <div className="dashboard-grid">
                    <article className="info-card">
                        <h2>Total Users</h2>
                        <div className="stat-value">
                            {users.length}
                        </div>
                    </article>

                    <article className="info-card">
                        <h2>Active Users</h2>
                        <div className="stat-value">
                            {users.filter(
                                (item) => item.status === "active"
                            ).length}
                        </div>
                    </article>

                    <article className="info-card">
                        <h2>Inactive Users</h2>
                        <div className="stat-value">
                            {users.filter(
                                (item) => item.status === "inactive"
                            ).length}
                        </div>
                    </article>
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

                <section className="management-panel">
                    <div className="management-toolbar">
                        <h2>Workspace Members</h2>

                        <input
                            type="search"
                            placeholder="Search users..."
                            aria-label="Search users"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    {loading ? (
                        <p>Loading users...</p>
                    ) : (
                        <div className="table-wrapper">
                            <table className="management-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Role</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredUsers.map((member) => {
                                        const memberId =
                                            member._id || member.id;

                                        const isProtected =
                                            member.role === "admin" ||
                                            memberId ===
                                                (user.id || user._id);

                                        return (
                                            <tr key={memberId}>
                                                <td>
                                                    {member.name}
                                                </td>

                                                <td>
                                                    {member.email}
                                                </td>

                                                <td>
                                                    {isProtected ? (
                                                        <span className="role-badge">
                                                            {member.role}
                                                        </span>
                                                    ) : (
                                                        <select
                                                            aria-label={`Role for ${member.name}`}
                                                            value={member.role}
                                                            disabled={busyId !== null}
                                                            onChange={(event) =>
                                                                handleRoleChange(
                                                                    memberId,
                                                                    event.target.value
                                                                )
                                                            }
                                                        >
                                                            <option value="editor">
                                                                Editor
                                                            </option>
                                                            <option value="reviewer">
                                                                Reviewer
                                                            </option>
                                                            <option value="viewer">
                                                                Viewer
                                                            </option>
                                                        </select>
                                                    )}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`status-badge ${member.status}`}
                                                    >
                                                        {member.status}
                                                    </span>
                                                </td>

                                                <td>
                                                    {isProtected ? (
                                                        <span className="muted">
                                                            Protected
                                                        </span>
                                                    ) : (
                                                        <button
                                                            className={
                                                                member.status === "active"
                                                                    ? "danger-button"
                                                                    : "activate-button"
                                                            }
                                                            disabled={busyId !== null}
                                                            onClick={() =>
                                                                handleStatusChange(member)
                                                            }
                                                        >
                                                            {busyId === memberId
                                                                ? "Updating..."
                                                                : member.status === "active"
                                                                    ? "Deactivate"
                                                                    : "Activate"}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {filteredUsers.length === 0 && (
                                        <tr>
                                            <td colSpan={5}>
                                                No users found.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </section>
        </main>
    );
}
