import { useSyncExternalStore } from "react";

const ouvintes = new Set<() => void>();

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

function temaAtual() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function useTema() {
  const tema = useSyncExternalStore(assinar, temaAtual, () => "dark");

  function alternar() {
    const novo = tema === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = novo;
    salvar(novo);
    ouvintes.forEach((ouvinte) => ouvinte());
  }

  return { tema, alternar };
}

function salvar(tema: string) {
  try {
    localStorage.setItem("theme", tema);
    return true;
  } catch {
    return false;
  }
}
