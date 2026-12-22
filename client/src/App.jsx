
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext.jsx";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import UserManagement from "./pages/UserManagement";
import Invitations from "./pages/Invitations";
import AcceptInvitation from "./pages/AcceptInvitation";
import Profile from "./pages/Profile";
import ProtectedRoute from "./routes/ProtectedRoute";

import "./App.css";

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>
                    <Route
                        path="/"
                        element={<Navigate to="/dashboard" replace />}
                    />

                    <Route path="/login" element={<Login />} />

                    <Route
                        path="/register"
                        element={<Register />}
                    />

                    <Route
                        path="/accept-invitation"
                        element={<AcceptInvitation />}
                    />

                    <Route element={<ProtectedRoute />}>
                        <Route
                            path="/dashboard"
                            element={<Dashboard />}
                        />

                        <Route
                            path="/profile"
                            element={<Profile />}
                        />
                    </Route>

                    <Route
                        element={
                            <ProtectedRoute allowedRoles={["admin"]} />
                        }
                    >
                        <Route
                            path="/users"
                            element={<UserManagement />}
                        />

                        <Route
                            path="/invitations"
                            element={<Invitations />}
                        />
                    </Route>

                    <Route
                        path="*"
                        element={<Navigate to="/" replace />}
                    />
                </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
