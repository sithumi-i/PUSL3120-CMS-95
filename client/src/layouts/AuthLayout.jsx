
export default function AuthLayout({ children }) {
    return (
        <main className="auth-page">
            <aside className="auth-visual">
                <div className="auth-brand">
                    <div className="brand-icon">
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M3 11L21 3L14 21L10 14L3 11Z"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinejoin="round"
                            />
                            <path
                                d="M10 14L21 3"
                                stroke="currentColor"
                                strokeWidth="2"
                            />
                        </svg>
                    </div>

                    <span>OmniPost CMS</span>
                </div>

                <div className="auth-visual-content">
                    <span className="auth-eyebrow">
                        SOCIAL MEDIA MANAGEMENT
                    </span>

                    <h2>
                        One workspace.
                        <br />
                        Every connection.
                    </h2>

                    <p>
                        Manage your content, collaborate with
                        your team and simplify your publishing
                        workflow.
                    </p>

                    <div className="auth-features">
                        <span>Content management</span>
                        <span>Team collaboration</span>
                        <span>Secure access</span>
                    </div>
                </div>

                <footer className="auth-visual-footer">
                    OmniPost CMS · Your content, connected.
                </footer>
            </aside>

            <div className="auth-form-area">
                <section className="auth-card">
                    {children}
                </section>
            </div>
        </main>
    );
}
