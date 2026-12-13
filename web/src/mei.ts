import { conferirMes, conferirPagamento, opcional, type Valores } from "./formulario.ts";
import { mesAntes } from "./periodos.ts";
import { dataBrasileira, formatarReais, nomeDoMes } from "./valores.ts";

export const ATIVIDADES_DO_MEI = [
  { valor: "comercio", rotulo: "Comércio", dica: "Paga o valor fixo de ICMS." },
  { valor: "industria", rotulo: "Indústria", dica: "Paga o valor fixo de ICMS." },
  { valor: "servicos", rotulo: "Serviços", dica: "Paga o valor fixo de ISS." },
  {
    valor: "comercio_servicos",
    rotulo: "Comércio e serviços",
    dica: "Paga os valores fixos de ICMS e de ISS.",
  },
];

export function iniciosDoMei(periodo: string) {
  if (!periodo) return [];
  const mes = Number(periodo.slice(5, 7));
  return Array.from({ length: mes }, (_, atras) => mesAntes(periodo, atras));
}

export function conferirMei(valores: Valores) {
  const { erros, parametros } = conferirMes(valores);
  parametros.regime = "mei";
  const mei = valores.mei;
  if (mei.atividade) parametros.mei_atividade = mei.atividade;
  else erros["mei.atividade"] = "Escolha a atividade do MEI.";
  if (mei.transportador) parametros.transportador = "1";
  if (mei.inicio && iniciosDoMei(valores.periodo).includes(mei.inicio)) {
    parametros.inicio = mei.inicio;
  }
  opcional(mei, "receita_ano", parametros, erros, "mei.receita_ano");
  opcional(mei, "salario_minimo", parametros, erros, "mei.salario_minimo");
  conferirPagamento(valores, parametros, erros);
  return { parametros, erros };
}

export function linhasDaMemoriaDoMei(valores: Valores) {
  const mei = valores.mei;
  const atividade = ATIVIDADES_DO_MEI.find((item) => item.valor === mei.atividade);
  const linhas: [string, string][] = [
    ["Mês de apuração", nomeDoMes(valores.periodo)],
    ["Atividade", atividade ? atividade.rotulo : ""],
  ];
  if (mei.transportador) linhas.push(["Transportador autônomo de cargas", "sim"]);
  if (mei.inicio) linhas.push(["Início das atividades", nomeDoMes(mei.inicio)]);
  for (const [nome, rotulo] of [
    ["receita_ano", `Receita bruta de ${valores.periodo.slice(0, 4)}`],
    ["salario_minimo", "Salário mínimo informado"],
  ] as const) {
    const texto = String(mei[nome] ?? "").trim();
    if (texto !== "") linhas.push([rotulo, `R$ ${formatarReais(texto)}`]);
  }
  if (valores.pagamento) linhas.push(["Data do pagamento", dataBrasileira(valores.pagamento)]);
  return linhas;
}
