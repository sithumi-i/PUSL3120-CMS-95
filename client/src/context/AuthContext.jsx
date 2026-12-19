
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import authService from "../services/authService";

import {
    clearAccessToken,
    setUnauthorizedHandler,
} from "../services/api";

const AuthContext = createContext(null);

let initializationPromise = null;

function initializeSession() {
    if (!initializationPromise) {
        initializationPromise = authService
            .restoreSession()
            .finally(() => {
                initializationPromise = null;
            });
    }

    return initializationPromise;
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [workspace, setWorkspace] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sessionError, setSessionError] = useState(null);

    // Restore login session when application starts
    useEffect(() => {
        let active = true;

        setUnauthorizedHandler(() => {
            setUser(null);
            setWorkspace(null);
        });

        async function initializeAuth() {
            try {
                const data = await initializeSession();

                if (active) {
                    setUser(data.user);
                    setWorkspace(data.workspace);
                }

            } catch (error) {
                if (active) {
                    clearAccessToken();
                    setUser(null);
                    setWorkspace(null);

                    if (
                        ![401, 403].includes(
                            error.response?.status
                        )
                    ) {
                        setSessionError(
                            "Unable to restore your session."
                        );
                    }
                }

            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        initializeAuth();

        return () => {
            active = false;
            setUnauthorizedHandler(null);
        };
    }, []);

    async function login(credentials) {
        const data = await authService.login(credentials);

        setUser(data.user);
        setWorkspace(data.workspace);
        setSessionError(null);

        return data;
    }

    async function register(userData) {
        return authService.register(userData);
    }

    async function logout() {
        await authService.logout();

        setUser(null);
        setWorkspace(null);
        setSessionError(null);
    }

    async function refreshProfile() {
        const data = await authService.getCurrentUser();

        setUser(data.user);
        setWorkspace(data.workspace);

        return data;
    }

    function hasRole(...roles) {
        return Boolean(
            user && roles.includes(user.role)
        );
    }

    const value = {
        user,
        workspace,
        loading,
        sessionError,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
        hasRole,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used within AuthProvider"
        );
    }

    return context;
}
