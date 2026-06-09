import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import "./styles/variables.css";
import "./styles/global.css";
import "./styles/auth.css";
import "./styles/messenger.css";

ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);