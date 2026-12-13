import type { Passo } from "./api.ts";

export function agrupar(passos: Passo[]) {
  const grupos = new Map<string, Passo[]>();
  for (const passo of passos) {
    if (!grupos.has(passo.grupo)) grupos.set(passo.grupo, []);
    grupos.get(passo.grupo)?.push(passo);
  }
  return [...grupos];
}
