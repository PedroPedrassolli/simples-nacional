import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./estilo.css";
import App from "./App.tsx";

const raiz = document.getElementById("root");
if (!raiz) throw new Error("O index.html precisa do elemento #root");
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
