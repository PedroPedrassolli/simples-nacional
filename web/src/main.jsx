import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./estilo.css";
import App from "./App.jsx";

const raiz = document.getElementById("root");
const pagina = (
  <StrictMode>
    <App />
  </StrictMode>
);

if (raiz.firstElementChild) {
  hydrateRoot(raiz, pagina);
} else {
  createRoot(raiz).render(pagina);
}
