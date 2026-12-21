
import api from "./api";

async function getUsers() {
    const response = await api.get("/users");
    return response.data.data;
}

async function getUser(userId) {
    const response = await api.get(`/users/${userId}`);
    return response.data.data;
}

async function updateUserRole(userId, role) {
    const response = await api.patch(
        `/users/${userId}/role`,
        { role }
    );

    return response.data.data;
}

async function updateUserStatus(userId, status) {
    const response = await api.patch(
        `/users/${userId}/status`,
        { status }
    );

    return response.data.data;
}

async function updateProfile(profileData) {
    const response = await api.patch(
        "/users/me",
        profileData
    );

    return response.data.data;
}

const userService = {
    getUsers,
    getUser,
    updateUserRole,
    updateUserStatus,
    updateProfile,
};

export default userService;
