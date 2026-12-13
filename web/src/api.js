const TEMPO_LIMITE = 15_000;

const ERRO_CALCULO = "Não deu para calcular agora. Tente de novo em instantes.";
const ERRO_CNPJ = "Não deu para consultar o CNPJ agora. Tente de novo em instantes.";

export async function calcular(parametros) {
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

export async function consultarCnpj(cnpj) {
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
