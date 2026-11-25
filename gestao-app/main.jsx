import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Loja from "./Loja.jsx";
import "./styles.css";

const isStorefront = window.location.pathname.endsWith("/loja");
createRoot(document.getElementById("root")).render(<React.StrictMode>{isStorefront ? <Loja /> : <App />}</React.StrictMode>);
