import type { Parametros } from "./formulario.ts";

const TEMPO_LIMITE = 15_000;

const ERRO_CALCULO = "Não deu para calcular agora. Tente de novo em instantes.";
const ERRO_CNPJ = "Não deu para consultar o CNPJ agora. Tente de novo em instantes.";

export interface Tributo {
  nome: string;
  percentual: string;
  valor: string;
  valor_centavos: number;
}

export interface Atividade {
  numero: number;
  tipo: string;
  nome: string;
  opcoes: string[];
  exportacao: boolean;
  receita: string;
  anexo: number;
  anexo_nome: string;
  faixa: number;
  rbt12: string;
  aliquota_nominal: string;
  aliquota_efetiva: string;
  percentual: string;
  valor: string;
  valor_centavos: number;
  tributos: Tributo[];
}

interface ForaDoDas {
  tributo: string;
  base: string | null;
  valor: string | null;
  valor_centavos: number | null;
  texto: string;
  falta: string | null;
  fonte: string;
}

export interface Passo {
  titulo: string;
  texto: string;
  fonte: string;
  grupo: string;
}

export interface AtrasoDoPagamento {
  vencimento: string;
  pagamento: string;
  dias: number;
  total_centavos: number;
  multa_percentual: string;
  multa: string;
  juros_percentual: string;
  juros: string;
  total: string;
}

interface LimiteDoMei {
  limite: string;
  receita_ano: string;
  excesso: string;
  diferenca: string | null;
  situacao: string;
}

export interface ResultadoDoCalculo {
  regime?: string;
  periodo: string;
  periodo_nome: string;
  ano: number;
  fator_r: string | null;
  anexo: number;
  anexo_nome: string;
  faixa: number;
  rbt12: string;
  aliquota_nominal: string;
  das: string;
  das_centavos: number;
  receita: string;
  aliquota_efetiva: string;
  tributos: Tributo[];
  total_estimado: string;
  total_estimado_centavos: number;
  atividades: Atividade[];
  fora_do_das: ForaDoDas[];
  passos: Passo[];
  aviso: string | null;
  avisos: string[];
  atraso: AtrasoDoPagamento | null;
  tabela: { fonte: string; redacao: string; vigencia: string };
  atividade?: string;
  transportador?: boolean;
  limite?: LimiteDoMei;
}

export interface Empresa {
  cnpj: string;
  razao_social: string;
  situacao: string;
  cnae: { codigo: string; descricao: string };
  simples: { optante: boolean; desde: string | null; excluida_em: string | null };
  fonte: string;
}

export async function calcular(
  parametros: Parametros,
): Promise<{ resultado?: ResultadoDoCalculo; erro?: string }> {
  try {
    const resposta = await fetch(`/api/calcular?${new URLSearchParams(parametros)}`, {
      signal: AbortSignal.timeout(TEMPO_LIMITE),
    });
    const corpo = await resposta.json();
    if (resposta.ok) return { resultado: corpo };
    return { erro: corpo.erro ?? ERRO_CALCULO };
  } catch {
    return { erro: ERRO_CALCULO };
  }
}

export async function consultarCnpj(cnpj: string): Promise<{ empresa?: Empresa; erro?: string }> {
  try {
    const resposta = await fetch(`/api/cnpj?${new URLSearchParams({ cnpj })}`, {
      signal: AbortSignal.timeout(TEMPO_LIMITE),
    });
    const corpo = await resposta.json();
    if (resposta.ok) return { empresa: corpo };
    return { erro: corpo.erro ?? ERRO_CNPJ };
  } catch {
    return { erro: ERRO_CNPJ };
  }
}
