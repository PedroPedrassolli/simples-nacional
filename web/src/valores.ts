import type { Empresa } from "./api.ts";

export function paraApi(texto: string) {
  let limpo = String(texto).replace(/R\$/g, "").replace(/\s/g, "");

  if (limpo.includes(",")) {
    if (!/^(\d{1,3}(\.\d{3})+|\d+),\d{1,2}$/.test(limpo)) return null;
    limpo = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    limpo = limpo.replace(/\./g, "");
  }

  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return null;

  const [reais = "", centavos = ""] = limpo.split(".");
  return `${reais.replace(/^0+(?=\d)/, "")}.${centavos.padEnd(2, "0")}`;
}

export function formatarReais(texto: string) {
  const valor = paraApi(texto);
  if (valor === null) return texto;

  const [reais = "", centavos = ""] = valor.split(".");
  let comPontos = "";
  for (let posicao = 0; posicao < reais.length; posicao++) {
    if (posicao > 0 && (reais.length - posicao) % 3 === 0) comPontos += ".";
    comPontos += reais[posicao];
  }
  return `${comPontos},${centavos}`;
}

export function reais(centavos: number) {
  const texto = (centavos / 100).toFixed(2).replace(".", ",");
  return `R$\u00a0${formatarReais(texto)}`;
}

export function paraPercentual(texto: string) {
  const limpo = String(texto).replace(/%/g, "").replace(/\s/g, "").replace(",", ".");
  return /^\d{1,3}(\.\d{1,4})?$/.test(limpo) ? limpo.replace(/^0+(?=\d)/, "") : null;
}

export const NOMES_DOS_MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export function nomeDoMes(mes: string) {
  const [ano, numero] = mes.split("-");
  return `${NOMES_DOS_MESES[Number(numero) - 1]} de ${ano}`;
}

export function mesCurto(mes: string) {
  const [ano, numero] = mes.split("-");
  return `${NOMES_DOS_MESES[Number(numero) - 1]?.slice(0, 3)}/${ano}`;
}

export function semQuebra(texto: string) {
  return texto.replace(/(R\$|§§?|nº) /g, "$1 ");
}

export function dataBrasileira(iso: string) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function textoSimples({ optante, desde, excluida_em }: Partial<Empresa["simples"]>) {
  if (optante)
    return desde
      ? `Optante pelo Simples Nacional desde ${desde}.`
      : "Optante pelo Simples Nacional.";
  const exclusao = excluida_em ? ` (exclusão em ${excluida_em})` : "";
  return `Não consta como optante pelo Simples Nacional${exclusao}.`;
}
