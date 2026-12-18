
import { useEffect, useState } from "react";
import api from "./services/api";
import "./App.css";

function App() {
    const [status, setStatus] = useState("Connecting...");
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        api.get("/health")
            .then((response) => {
                setStatus(response.data.message);
                setConnected(response.data.success === true);
            })
            .catch(() => {
                setStatus("Backend connection failed");
                setConnected(false);
            });
    }, []);

    return (
        <main style={{ textAlign: "center", padding: "50px" }}>
            <h1>OmniPost CMS</h1>
            <h2>Full Stack Development Project</h2>

            <p>PUSL3120 - Group 95</p>

            <h3>System Connection Status</h3>

            <p style={{ color: connected ? "green" : "orange" }}>
                {status}
            </p>
        </main>
    );
}

export default App;
