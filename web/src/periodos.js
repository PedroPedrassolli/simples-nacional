import { nomeDoMes, paraApi } from "./valores.js";

export const ANOS = [2026, 2027, 2028];

export const MESES_DE_APURACAO = ANOS.flatMap((ano) =>
  Array.from({ length: 12 }, (_, indice) => `${ano}-${String(indice + 1).padStart(2, "0")}`),
);

export const SUBLIMITE = 3_600_000;

export function podePassarDoSublimite(valores) {
  if (valores.modo === "meses" || !textosDosCampos(valores.periodo, valores.inicio).receitaAno)
    return false;
  const numero = (texto) => Number(paraApi(texto ?? "") ?? 0);
  const doMes = valores.receitas.reduce((total, receita) => total + numero(receita.valor), 0);
  return numero(valores.rbt12) + numero(valores.receita_mes_anterior) + doMes > SUBLIMITE;
}

const contar = (mes) => {
  const [ano, numero] = mes.split("-").map(Number);
  return ano * 12 + numero;
};

export function mesAntes(mes, quantos) {
  const total = contar(mes) - quantos - 1;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export function regrasDoAno(periodo) {
  const ano = Number(String(periodo).slice(0, 4));
  const novas = ano >= 2027;
  return { ano, novas, mesesDaJanela: novas ? 13 : 12 };
}

export function mesesDeInicio(periodo) {
  if (!periodo) return [];
  const { mesesDaJanela } = regrasDoAno(periodo);
  return Array.from({ length: mesesDaJanela }, (_, atras) => mesAntes(periodo, atras));
}

export function mesesDeAtividade(periodo, inicio) {
  if (!periodo || !inicio) return null;
  return contar(periodo) - contar(inicio);
}

export function mesesDoHistorico(periodo, inicio) {
  if (!periodo) return [];
  const { mesesDaJanela } = regrasDoAno(periodo);
  const meses = Array.from({ length: mesesDaJanela }, (_, posicao) =>
    mesAntes(periodo, mesesDaJanela - posicao),
  );
  return inicio ? meses.filter((mes) => mes >= inicio) : meses;
}

export function textosDosCampos(periodo, inicio) {
  return {
    ...textosDaReceita(periodo, inicio),
    ...textosDoSublimite(periodo, inicio),
    mesAnterior: textoDoMesAnterior(periodo, inicio),
  };
}

function textosDaReceita(periodo, inicio) {
  const meses = mesesDeAtividade(periodo, inicio);
  const { novas } = regrasDoAno(periodo);
  if (meses === null) {
    return novas
      ? {
          receita: "Receita bruta dos 12 meses antes do mês anterior (RBT12)",
          dicaReceita: periodo
            ? `A partir de 2027, a RBT12 vai de ${nomeDoMes(mesAntes(periodo, 13))} a ${nomeDoMes(mesAntes(periodo, 2))}.`
            : "A partir de 2027, a RBT12 pula o mês anterior ao de apuração.",
          folha: "Folha de salários dos mesmos 12 meses",
        }
      : {
          receita: "Receita bruta dos 12 meses anteriores (RBT12)",
          dicaReceita: "A soma do faturamento dos 12 meses antes do mês de apuração.",
          folha: "Folha de salários dos 12 meses anteriores",
        };
  }
  if (novas ? meses < 2 : meses === 0) {
    return { receita: null, dicaReceita: null, folha: novas ? null : "Folha de salários do mês" };
  }

  const divisor = novas ? meses - 1 : meses;
  const quantos = divisor === 1 ? "do mês" : `dos ${divisor} meses`;
  const ate = novas ? mesAntes(periodo, 1) : periodo;
  return {
    receita: "Receita bruta desde o início das atividades",
    dicaReceita: `A soma ${quantos} antes de ${nomeDoMes(ate)}. A conta tira a média e multiplica por 12.`,
    folha: "Folha de salários desde o início das atividades",
  };
}

function textosDoSublimite(periodo, inicio) {
  if (!periodo) return { receitaAno: null, receitaAnoAnterior: null };
  const [ano, mes] = periodo.split("-").map(Number);
  const comecouNoAno = Boolean(inicio) && Number(inicio.slice(0, 4)) === ano;
  return {
    receitaAno: mes > 1 && !comecouNoAno ? `Receita bruta de ${ano} até o mês anterior` : null,
    receitaAnoAnterior: comecouNoAno ? null : `Receita bruta de ${ano - 1}`,
  };
}

function textoDoMesAnterior(periodo, inicio) {
  if (!periodo || !regrasDoAno(periodo).novas || periodo.endsWith("-01")) return null;
  if (mesesDeAtividade(periodo, inicio) === 0) return null;
  return `Receita bruta de ${nomeDoMes(mesAntes(periodo, 1))}`;
}
