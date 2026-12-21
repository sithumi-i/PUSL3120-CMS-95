import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import invitationService from "../services/invitationService";

export default function Invitations() {
  const { workspace } = useAuth();

  const [invitations, setInvitations] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [invitationLink, setInvitationLink] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (workspace?.type !== "organization") {
      return;
    }

    let active = true;

    invitationService
      .getInvitations()
      .then((data) => {
        if (active) setInvitations(data);
      })
      .catch((error) => {
        if (active) {
          setError(
            error.response?.data?.message || "Unable to load invitations.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspace?.type]);

  async function handleSubmit(event) {
    event.preventDefault();

    setBusy(true);
    setError("");
    setSuccess("");
    setInvitationLink("");

    try {
      const data = await invitationService.createInvitation({
        email,
        role,
      });

      const link =
        `${window.location.origin}/accept-invitation` +
        `#token=${encodeURIComponent(data.invitationToken)}`;

      setInvitationLink(link);
      setEmail("");
      setSuccess("Invitation created successfully.");

      const updated = await invitationService.getInvitations();

      setInvitations(updated);
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to complete invitation request.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(invitationId) {
    if (!window.confirm("Revoke this invitation?")) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await invitationService.revokeInvitation(invitationId);

      setInvitations(await invitationService.getInvitations());

      setInvitationLink("");
      setSuccess("Invitation revoked successfully.");
    } catch (error) {
      setError(error.response?.data?.message || "Unable to revoke invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(invitationLink);

      setSuccess("Invitation link copied.");
    } catch {
      setError("Please copy the link manually.");
    }
  }

  if (workspace?.type !== "organization") {
    return <Navigate to="/dashboard" replace />;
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
        <h1>Employee Invitations</h1>

        <p className="muted">Invite employees to {workspace.name}.</p>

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
          <h2>Invite a new employee</h2>

          <form className="management-form" onSubmit={handleSubmit}>
            <label htmlFor="inviteEmail">Employee email</label>

            <input
              id="inviteEmail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="inviteRole">Assign role</label>

            <select
              id="inviteRole"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            >
              <option value="editor">Editor</option>
              <option value="reviewer">Reviewer</option>
              <option value="viewer">Viewer</option>
            </select>

            <button
              className="primary-link"
              type="submit"
              disabled={busy || loading}
            >
              {busy ? "Processing..." : "Create Invitation"}
            </button>
          </form>

          {invitationLink && (
            <div className="invitation-result">
              <h3>Invitation link</h3>

              <p>
                Share this link privately with the intended employee. It is
                valid for 48 hours.
              </p>

              <input
                aria-label="Invitation link"
                value={invitationLink}
                readOnly
                onFocus={(event) => event.target.select()}
              />

              <button className="primary-link" onClick={copyLink}>
                Copy Invitation Link
              </button>
            </div>
          )}
        </section>

        <section className="management-panel">
          <h2>Invitation History</h2>

          {loading ? (
            <p>Loading invitations...</p>
          ) : (
            <div className="table-wrapper">
              <table className="management-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Expires At</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {invitations.map((item) => {
                    const expired =
                      item.status === "pending" &&
                      new Date(item.expiresAt).getTime() <= currentTime;

                    return (
                      <tr key={item._id || item.id}>
                        <td>{item.email}</td>

                        <td>
                          <span className="role-badge">{item.role}</span>
                        </td>

                        <td>{expired ? "expired" : item.status}</td>

                        <td>{new Date(item.expiresAt).toLocaleString()}</td>

                        <td>
                          {item.status === "pending" ? (
                            <button
                              className="danger-button"
                              disabled={busy}
                              onClick={() => handleRevoke(item._id || item.id)}
                            >
                              Revoke
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {invitations.length === 0 && (
                    <tr>
                      <td colSpan={5}>No invitations found.</td>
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
