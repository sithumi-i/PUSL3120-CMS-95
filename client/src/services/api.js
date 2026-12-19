
import axios from "axios";

const config = {
    baseURL: import.meta.env.VITE_API_URL,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
};

const api = axios.create(config);
const authApi = axios.create(config);

let accessToken = null;
let refreshPromise = null;
let sessionVersion = 0;
let unauthorizedHandler = null;

export function setAccessToken(token) {
    accessToken = token;
}

export function getAccessToken() {
    return accessToken;
}

export function clearAccessToken() {
    accessToken = null;
    sessionVersion++;
}

export function setUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;
}

// Share one refresh request between concurrent API calls
export function refreshAccessToken() {
    if (!refreshPromise) {
        const version = sessionVersion;

        refreshPromise = authApi
            .post("/auth/refresh")
            .then((response) => {
                const token = response.data.data.accessToken;

                if (version !== sessionVersion) {
                    throw new Error("Session changed");
                }

                setAccessToken(token);

                return token;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

// Attach access token to protected requests
api.interceptors.request.use((config) => {
    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
});

// Automatically refresh expired access tokens
api.interceptors.response.use(
    (response) => response,

    async (error) => {
        const originalRequest = error.config;

        if (
            error.response?.status !== 401 ||
            !originalRequest ||
            originalRequest._retry ||
            originalRequest.skipAuthRefresh
        ) {
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        const version = sessionVersion;

        try {
            const token = await refreshAccessToken();

            if (version !== sessionVersion) {
                return Promise.reject(error);
            }

            originalRequest.headers.Authorization =
                `Bearer ${token}`;

            return api(originalRequest);

        } catch (refreshError) {
            if (
                version === sessionVersion &&
                [401, 403].includes(
                    refreshError.response?.status
                )
            ) {
                clearAccessToken();
                unauthorizedHandler?.();
            }

            return Promise.reject(refreshError);
        }
    }
);

export { authApi };
export default api;
