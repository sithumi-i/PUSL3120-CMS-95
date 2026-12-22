
import api from "./api";

async function createInvitation(invitationData) {
    const response = await api.post(
        "/invitations",
        invitationData
    );

    return response.data.data;
}

async function getInvitations() {
    const response = await api.get("/invitations");

    return response.data.data;
}

async function revokeInvitation(invitationId) {
    const response = await api.patch(
        `/invitations/${invitationId}/revoke`
    );

    return response.data;
}

const invitationService = {
    createInvitation,
    getInvitations,
    revokeInvitation,
};

export default invitationService;
