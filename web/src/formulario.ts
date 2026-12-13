import { opcoesDoTipo, REDUCOES } from "./atividades.ts";
import { mesesDoHistorico, regrasDoAno, textosDosCampos } from "./periodos.ts";
import { dataBrasileira, formatarReais, nomeDoMes, paraApi, paraPercentual } from "./valores.ts";

export const FORA_VAZIO = {
  aliquota_iss: "",
  aliquota_icms: "",
  creditos_icms: "",
  aliquota_ibs: "",
  creditos_ibs: "",
  aliquota_cbs: "",
  creditos_cbs: "",
  folha_empregados: "",
  pro_labore: "",
  rat: "",
  fap: "",
  st_valor: "",
  st_ipi: "",
  st_mva: "",
  st_aliquota_interna: "",
  st_aliquota_propria: "",
  difal_valor: "",
  difal_aliquota_interna: "",
  difal_aliquota_interestadual: "",
};

export type Fora = typeof FORA_VAZIO;

const ROTULOS_DE_FORA: Record<string, string> = {
  aliquota_iss: "Alíquota do ISS do município",
  aliquota_icms: "Alíquota do ICMS",
  creditos_icms: "Créditos de ICMS do mês",
  aliquota_ibs: "Alíquota do IBS",
  creditos_ibs: "Créditos de IBS do mês",
  aliquota_cbs: "Alíquota da CBS",
  creditos_cbs: "Créditos de CBS do mês",
  folha_empregados: "Salários dos empregados no mês",
  pro_labore: "Pró-labore e autônomos no mês",
  rat: "RAT",
  fap: "FAP",
  st_valor: "Venda com ICMS-ST (a empresa é a substituta)",
  st_ipi: "IPI e encargos da venda com ICMS-ST",
  st_mva: "MVA do ICMS-ST",
  st_aliquota_interna: "Alíquota do ICMS no destino",
  st_aliquota_propria: "Alíquota do ICMS da operação própria",
  difal_valor: "Compras de outros estados (DIFAL)",
  difal_aliquota_interna: "Alíquota interna do ICMS (DIFAL)",
  difal_aliquota_interestadual: "Alíquota interestadual do ICMS (DIFAL)",
};

const PERCENTUAIS_DE_FORA = new Set<string>([
  "aliquota_iss",
  "aliquota_icms",
  "aliquota_ibs",
  "aliquota_cbs",
  "st_mva",
  "st_aliquota_interna",
  "st_aliquota_propria",
  "difal_aliquota_interna",
  "difal_aliquota_interestadual",
]);

export interface Receita {
  id: number;
  tipo: string;
  valor: string;
  opcoes: string[];
  reducoes: Record<string, string>;
}

export function novaReceita(id: number, tipo = "", valor = ""): Receita {
  return { id, tipo, valor, opcoes: [], reducoes: {} };
}

export const MEI_VAZIO: Mei = {
  atividade: "",
  transportador: false,
  inicio: "",
  receita_ano: "",
  salario_minimo: "",
};

export interface Mei {
  atividade: string;
  transportador: boolean;
  inicio: string;
  receita_ano: string;
  salario_minimo: string;
}

export interface LinhaDoMes {
  receita?: string;
  exportacao?: string;
  folha?: string;
}

export interface Valores {
  regime: "simples" | "mei";
  mes_apuracao: string;
  ano_apuracao: string;
  periodo: string;
  inicio: string;
  receitas: Receita[];
  modo: "totais" | "meses";
  rbt12: string;
  rbt12_exportacao: string;
  folha12: string;
  receita_mes_anterior: string;
  receita_ano: string;
  receita_ano_anterior: string;
  receita_ano_exportacao: string;
  meses: Record<string, LinhaDoMes>;
  ibs_cbs_fora: boolean;
  icms_fixo: string;
  iss_fixo: string;
  pagamento: string;
  fora: Fora;
  mei: Mei;
}

export type Erros = Record<string, string>;

export interface ComoMudou {
  formatacao?: boolean;
}

export type AoMudar = (mudanca: Partial<Valores>, como?: ComoMudou) => void;

export function parcial<K extends keyof Valores>(nome: K, valor: Valores[K]) {
  const mudanca: Partial<Valores> = {};
  mudanca[nome] = valor;
  return mudanca;
}
export type Parametros = Record<string, string>;

export type Resumo = ReturnType<typeof resumoDasReceitas>;

export const VAZIO: Valores = {
  regime: "simples",
  mes_apuracao: "",
  ano_apuracao: "",
  periodo: "",
  inicio: "",
  receitas: [novaReceita(1)],
  modo: "totais",
  rbt12: "",
  rbt12_exportacao: "",
  folha12: "",
  receita_mes_anterior: "",
  receita_ano: "",
  receita_ano_anterior: "",
  receita_ano_exportacao: "",
  meses: {},
  ibs_cbs_fora: false,
  icms_fixo: "",
  iss_fixo: "",
  pagamento: "",
  fora: FORA_VAZIO,
  mei: MEI_VAZIO,
};

export const EXEMPLO: Valores = {
  ...VAZIO,
  mes_apuracao: "03",
  ano_apuracao: "2026",
  periodo: "2026-03",
  receitas: [novaReceita(1, "servicos_3", "40.000,00")],
  rbt12: "500.000,00",
};

export function periodoDe(mes: string, ano: string) {
  return mes && ano ? `${ano}-${mes}` : "";
}

export function resumoDasReceitas(receitas: Receita[]) {
  return {
    exportacao: receitas.some((receita) => receita.opcoes.includes("exportacao")),
    fatorR: receitas.some((receita) => receita.tipo === "fator_r"),
    anexoIV: receitas.some((receita) => receita.tipo === "servicos_4"),
  };
}

const PREENCHA = "Preencha este campo.";
const SO_NUMEROS = "Use só números, como 500.000,00.";

export function conferir(valores: Valores) {
  const { erros, parametros } = conferirMes(valores);
  if (valores.inicio) parametros.inicio = valores.inicio;

  const ano = regrasDoAno(valores.periodo).ano;
  parametros.atividades = receitas(valores.receitas, ano, erros);
  const resumo = resumoDasReceitas(valores.receitas);
  if (valores.modo === "meses") Object.assign(parametros, meses(valores, resumo, erros));
  else Object.assign(parametros, totais(valores, resumo, erros));
  opcional(valores, "receita_ano_anterior", parametros, erros);
  if (valores.ibs_cbs_fora && regrasDoAno(valores.periodo).novas) parametros.ibs_cbs_fora = "1";
  opcional(valores, "icms_fixo", parametros, erros);
  opcional(valores, "iss_fixo", parametros, erros);
  Object.assign(parametros, foraDoDas(valores.fora, erros));
  conferirPagamento(valores, parametros, erros);
  return { parametros, erros };
}

export function conferirMes(valores: Pick<Valores, "periodo">) {
  const erros: Erros = {};
  const parametros: Parametros = {};
  if (valores.periodo) parametros.periodo = valores.periodo;
  else erros.periodo = "Escolha o mês e o ano de apuração.";
  return { erros, parametros };
}

export function conferirPagamento(
  valores: Pick<Valores, "pagamento">,
  parametros: Parametros,
  erros: Erros,
) {
  const texto = String(valores.pagamento ?? "").trim();
  if (texto === "") return;
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) parametros.pagamento = texto;
  else erros.pagamento = "Use uma data completa, como 15/07/2026.";
}

function receitas(lista: Receita[], ano: number, erros: Erros) {
  return lista
    .map((receita, indice) => {
      if (!receita.tipo) erros[`receitas.${indice}.tipo`] = "Escolha o tipo da receita.";
      const valor = paraApi(receita.valor);
      if (valor === null || Number(valor) <= 0) {
        erros[`receitas.${indice}.valor`] =
          String(receita.valor).trim() === ""
            ? PREENCHA
            : "Use um valor maior que zero, como 40.000,00.";
      }
      const opcoes = receita.opcoes
        .filter((codigo) => opcoesDoTipo(receita.tipo, ano).includes(codigo))
        .map((codigo) => (codigo in REDUCOES ? reducao(receita, codigo, indice, erros) : codigo));
      return [receita.tipo, valor, opcoes.join("+")].filter(Boolean).join(":");
    })
    .join(";");
}

function reducao(receita: Receita, codigo: string, indice: number, erros: Erros) {
  const texto = String(receita.reducoes?.[codigo] ?? "").trim();
  const percentual = paraPercentual(texto);
  const valido =
    percentual !== null && /^\d{1,2}(\.\d+)?$/.test(percentual) && Number(percentual) > 0;
  if (!valido) {
    erros[`receitas.${indice}.${codigo}`] =
      texto === ""
        ? "Informe a redução em %, como 40."
        : "Use um percentual maior que 0 e menor que 100, como 40 (100% é a isenção).";
  }
  return `${codigo}=${percentual ?? ""}`;
}

function totais(valores: Valores, resumo: Resumo, erros: Erros) {
  const textos = textosDosCampos(valores.periodo, valores.inicio);
  const parametros: Parametros = {};
  if (textos.receita) obrigatorio(valores, "rbt12", parametros, erros);
  if (textos.receita && resumo.exportacao)
    obrigatorio(valores, "rbt12_exportacao", parametros, erros);
  if (resumo.fatorR && textos.folha) obrigatorio(valores, "folha12", parametros, erros);
  if (textos.mesAnterior) obrigatorio(valores, "receita_mes_anterior", parametros, erros);
  if (textos.receitaAno) opcional(valores, "receita_ano", parametros, erros);
  if (textos.receitaAno && resumo.exportacao)
    opcional(valores, "receita_ano_exportacao", parametros, erros);
  return parametros;
}

function meses(valores: Valores, resumo: Resumo, erros: Erros) {
  const parametros: Parametros = {};
  for (const mes of mesesDoHistorico(valores.periodo, valores.inicio)) {
    const linha = valores.meses[mes] ?? {};
    const receita = paraApi(linha.receita ?? "");
    if (receita === null) {
      erros[`meses.${mes}.receita`] =
        String(linha.receita ?? "").trim() === "" ? PREENCHA : SO_NUMEROS;
    }
    const partes = [receita];
    for (const [campo, usa] of [
      ["exportacao", resumo.exportacao],
      ["folha", resumo.fatorR],
    ] as const) {
      const texto = usa ? String(linha[campo] ?? "").trim() : "";
      const valor = texto === "" ? "0" : paraApi(texto);
      if (valor === null) erros[`meses.${mes}.${campo}`] = SO_NUMEROS;
      partes.push(valor);
    }
    parametros[`mes_${mes}`] = partes.join(":");
  }
  return parametros;
}

function obrigatorio<N extends string>(
  valores: Record<N, string>,
  nome: N,
  parametros: Parametros,
  erros: Erros,
  chave: string = nome,
) {
  const valor = paraApi(valores[nome]);
  if (valor !== null) parametros[nome] = valor;
  else erros[chave] = String(valores[nome]).trim() === "" ? PREENCHA : SO_NUMEROS;
}

export function opcional<N extends string>(
  valores: Record<N, string>,
  nome: N,
  parametros: Parametros,
  erros: Erros,
  chave: string = nome,
) {
  if (String(valores[nome] ?? "").trim() === "") return;
  obrigatorio(valores, nome, parametros, erros, chave);
}

function foraDoDas(fora: Fora, erros: Erros) {
  const parametros: Parametros = {};
  for (const [nome, texto] of Object.entries(fora)) {
    if (String(texto).trim() === "") continue;
    const valor = converterFora(nome, texto);
    if (valor === null) erros[`fora.${nome}`] = mensagemFora(nome);
    else parametros[nome] = valor;
  }
  return parametros;
}

function converterFora(nome: string, texto: string) {
  if (PERCENTUAIS_DE_FORA.has(nome)) return paraPercentual(texto);
  if (nome === "rat") return /^[123]$/.test(texto) ? texto : null;
  if (nome === "fap") {
    const fap = String(texto).trim().replace(",", ".");
    return /^\d(\.\d{1,4})?$/.test(fap) ? fap : null;
  }
  return paraApi(texto);
}

function mensagemFora(nome: string) {
  if (PERCENTUAIS_DE_FORA.has(nome)) return "Use só números, como 3,5 (para 3,5%).";
  if (nome === "rat") return "Escolha 1%, 2% ou 3%.";
  if (nome === "fap") return "Use um número como 1,0000.";
  return SO_NUMEROS;
}

type CampoEmReais =
  | "rbt12"
  | "rbt12_exportacao"
  | "folha12"
  | "receita_mes_anterior"
  | "receita_ano"
  | "receita_ano_exportacao"
  | "receita_ano_anterior"
  | "icms_fixo"
  | "iss_fixo";

export function linhasDaMemoria(valores: Valores) {
  const { novas } = regrasDoAno(valores.periodo);
  const textos = textosDosCampos(valores.periodo, valores.inicio);
  const resumo = resumoDasReceitas(valores.receitas);
  const linhas: [string, string][] = [["Mês de apuração", nomeDoMes(valores.periodo)]];
  linhas.push([
    "Início das atividades",
    valores.inicio ? nomeDoMes(valores.inicio) : `há ${novas ? 13 : 12} meses ou mais`,
  ]);
  if (novas && valores.ibs_cbs_fora) linhas.push(["IBS e CBS", "fora do DAS (regime regular)"]);

  const se = (mostra: unknown, rotulo: string | null, nome: CampoEmReais) => {
    const texto = String(valores[nome] ?? "").trim();
    if (mostra && rotulo && texto !== "") linhas.push([rotulo, `R$ ${formatarReais(texto)}`]);
  };
  if (valores.modo === "meses") {
    linhas.push(["Meses anteriores", "informados mês a mês (tabela abaixo)"]);
  } else {
    se(textos.receita, textos.receita, "rbt12");
    se(
      textos.receita && resumo.exportacao,
      "Receita de exportação nos mesmos meses",
      "rbt12_exportacao",
    );
    se(resumo.fatorR && textos.folha, textos.folha, "folha12");
    se(textos.mesAnterior, textos.mesAnterior, "receita_mes_anterior");
    se(textos.receitaAno, textos.receitaAno, "receita_ano");
    se(
      textos.receitaAno && resumo.exportacao,
      `Receita de exportação de ${valores.periodo.slice(0, 4)} até o mês anterior`,
      "receita_ano_exportacao",
    );
  }
  se(textos.receitaAnoAnterior, textos.receitaAnoAnterior, "receita_ano_anterior");
  se(true, "ICMS em valor fixo", "icms_fixo");
  se(true, "ISS em valor fixo", "iss_fixo");

  for (const [nome, texto] of Object.entries(valores.fora)) {
    if (String(texto).trim() === "") continue;
    linhas.push([ROTULOS_DE_FORA[nome] ?? nome, valorDeFora(nome, String(texto).trim())]);
  }
  if (valores.pagamento) linhas.push(["Data do pagamento", dataBrasileira(valores.pagamento)]);
  return linhas;
}

function valorDeFora(nome: string, texto: string) {
  if (PERCENTUAIS_DE_FORA.has(nome) || nome === "rat") return `${texto}%`;
  if (nome === "fap") return texto;
  return `R$ ${formatarReais(texto)}`;
}
