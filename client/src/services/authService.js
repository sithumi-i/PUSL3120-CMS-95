
import api, {
    authApi,
    setAccessToken,
    clearAccessToken,
    refreshAccessToken,
} from "./api";

async function register(userData) {
    const response = await authApi.post(
        "/auth/register",
        userData
    );

    return response.data;
}

async function login(credentials) {
    const response = await authApi.post(
        "/auth/login",
        credentials
    );

    const data = response.data.data;

    clearAccessToken();
    setAccessToken(data.accessToken);

    return data;
}

async function logout() {
    await authApi.post("/auth/logout");
    clearAccessToken();
}

async function getCurrentUser() {
    const response = await api.get("/auth/me");

    return response.data.data;
}

async function restoreSession() {
    await refreshAccessToken();

    return getCurrentUser();
}

async function acceptInvitation(invitationData) {
    const response = await authApi.post(
        "/invitations/accept",
        invitationData
    );

    return response.data;
}

const authService = {
    register,
    login,
    logout,
    getCurrentUser,
    restoreSession,
    acceptInvitation,
};

export default authService;
