import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { calcular, type ResultadoDoCalculo } from "./api.ts";
import Anteriores from "./Anteriores.tsx";
import { Alternar } from "./campos/Alternar.tsx";
import { Caixa } from "./campos/Caixa.tsx";
import { CampoLista } from "./campos/CampoLista.tsx";
import { CampoMesEAno } from "./campos/CampoMesEAno.tsx";
import { Etapa } from "./campos/Etapa.tsx";
import { CampoDePagamento } from "./CampoDePagamento.tsx";
import { CamposDeValorFixo } from "./CamposDeValorFixo.tsx";
import CamposDoMei from "./CamposDoMei.tsx";
import CamposForaDoDas from "./CamposForaDoDas.tsx";
import {
  conferir,
  EXEMPLO,
  MEI_VAZIO,
  parcial,
  periodoDe,
  resumoDasReceitas,
  VAZIO,
  type ComoMudou,
  type Erros,
  type Valores,
} from "./formulario.ts";
import { conferirMei } from "./mei.ts";
import MemoriaDeCalculo from "./MemoriaDeCalculo.tsx";
import { ANOS, mesesDeInicio, podePassarDoSublimite, regrasDoAno } from "./periodos.ts";
import Receitas from "./Receitas.tsx";
import { ContaPassoAPasso } from "./ContaPassoAPasso.tsx";
import Resultado from "./Resultado.tsx";
import ResultadoDoMei from "./ResultadoDoMei.tsx";
import { nomeDoMes } from "./valores.ts";

const EXEMPLO_DO_MEI: Valores = {
  ...VAZIO,
  regime: "mei",
  mes_apuracao: "03",
  ano_apuracao: "2026",
  periodo: "2026-03",
  mei: { ...MEI_VAZIO, atividade: "comercio" },
};

const FECHADAS = { sublimite: false, fora: false, fixo: false, pagamento: false };

type Parte = keyof typeof FECHADAS;

interface Estado {
  carregando: boolean;
  resultado: ResultadoDoCalculo | null;
  erro: string | null;
  entradas: Valores | null;
}

const SEM_RESULTADO: Estado = { carregando: false, resultado: null, erro: null, entradas: null };

export default function Calculadora({ consulta }: { consulta: ReactNode }) {
  const [valores, setValores] = useState<Valores>(VAZIO);
  const [erros, setErros] = useState<Erros>({});
  const [estado, setEstado] = useState<Estado>(SEM_RESULTADO);
  const [desatualizado, setDesatualizado] = useState(false);
  const [abertas, setAbertas] = useState(FECHADAS);
  const [tentativasComErro, setTentativasComErro] = useState(0);
  const pedido = useRef(0);
  const mudancas = useRef(0);
  const formulario = useRef<HTMLFormElement>(null);
  const tituloResultado = useRef<HTMLHeadingElement>(null);
  const regras = regrasDoAno(valores.periodo);
  const resumo = resumoDasReceitas(valores.receitas);
  const mei = valores.regime === "mei";
  const abrir = (parte: Parte, aberta = true) =>
    setAbertas((atual) => ({ ...atual, [parte]: aberta }));

  useEffect(() => {
    if (estado.resultado) tituloResultado.current?.focus();
  }, [estado.resultado]);

  useEffect(() => {
    if (tentativasComErro > 0)
      formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [tentativasComErro]);

  function mudar(mudanca: Partial<Valores>, como: ComoMudou = {}) {
    const novos = { ...valores, ...mudanca };
    if ("mes_apuracao" in mudanca || "ano_apuracao" in mudanca)
      novos.periodo = periodoDe(novos.mes_apuracao, novos.ano_apuracao);
    if (!mesesDeInicio(novos.periodo).includes(novos.inicio)) novos.inicio = "";
    if (!podePassarDoSublimite(valores) && podePassarDoSublimite(novos)) abrir("sublimite");
    if (!como.formatacao) {
      mudancas.current++;
      if (estado.resultado) setDesatualizado(true);
    }
    setValores(novos);
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const conferido = mei ? conferirMei(valores) : conferir(valores);
    setErros(conferido.erros);
    const chaves = Object.keys(conferido.erros);
    if (chaves.some((chave) => chave.startsWith("receita_ano")) || podePassarDoSublimite(valores)) {
      abrir("sublimite");
    }
    if (chaves.some((chave) => chave.startsWith("fora."))) abrir("fora");
    if (chaves.some((chave) => chave.endsWith("_fixo"))) abrir("fixo");
    if (chaves.includes("pagamento")) abrir("pagamento");
    if (chaves.length > 0) {
      setTentativasComErro((total) => total + 1);
      return;
    }

    const estePedido = ++pedido.current;
    const mudancasNoPedido = mudancas.current;
    setEstado({ ...SEM_RESULTADO, carregando: true });
    const { resultado, erro } = await calcular(conferido.parametros);
    if (estePedido !== pedido.current) return;
    setEstado({
      carregando: false,
      resultado: resultado ?? null,
      erro: erro ?? null,
      entradas: valores,
    });
    setDesatualizado(mudancas.current !== mudancasNoPedido);
    if (resultado?.fora_do_das?.some((estimativa) => estimativa.falta)) abrir("fora");
  }

  function recomecar(novosValores: Valores) {
    pedido.current++;
    setValores(novosValores);
    setErros({});
    setEstado(SEM_RESULTADO);
    setDesatualizado(false);
    setAbertas(FECHADAS);
  }

  const inicios = [
    { valor: "", rotulo: regras.novas ? "Há 13 meses ou mais" : "Há 12 meses ou mais" },
    ...mesesDeInicio(valores.periodo).map((mes) => ({ valor: mes, rotulo: nomeDoMes(mes) })),
  ];

  return (
    <div className="layout">
      <form ref={formulario} className="formulario cartao" onSubmit={enviar} noValidate>
        <Etapa titulo="Mês e empresa">
          <Alternar
            nome="regime"
            titulo="Regime da empresa"
            opcoes={[
              ["simples", "Simples Nacional"],
              ["mei", "MEI"],
            ]}
            valor={valores.regime}
            aoMudar={(regime) => mudar({ regime })}
          />
          <CampoMesEAno
            mes={valores.mes_apuracao}
            ano={valores.ano_apuracao}
            anos={ANOS}
            dica="O mês do DAS que você quer calcular (de 2026 a 2028)."
            erro={erros.periodo}
            aoMudar={(campo, valor) => mudar(parcial(campo, valor))}
          />
          {mei ? (
            <CamposDoMei valores={valores} erros={erros} aoMudar={mudar} />
          ) : (
            <>
              <CampoLista
                nome="inicio"
                rotulo="Início das atividades"
                dica="Se a empresa começou há pouco tempo, escolha o mês em que ela começou. A lista aparece depois do mês de apuração."
                opcoes={inicios}
                valor={valores.inicio}
                aoMudar={(inicio) => mudar({ inicio })}
              />
              {regras.novas && (
                <Caixa
                  nome="ibs_cbs_fora"
                  rotulo="A empresa optou por pagar o IBS e a CBS fora do DAS (regime regular)"
                  dica="Opção de 2027 em diante (Res. CGSN 140/2018, art. 40-C): o DAS fica sem o IBS e a CBS, que são apurados à parte, com créditos."
                  marcada={valores.ibs_cbs_fora}
                  aoMudar={(ibs_cbs_fora) => mudar({ ibs_cbs_fora })}
                />
              )}
              <CamposDeValorFixo
                valores={valores}
                erros={erros}
                aoMudar={mudar}
                aberto={abertas.fixo}
                aoAlternar={(aberta) => abrir("fixo", aberta)}
              />
            </>
          )}
        </Etapa>

        {!mei && (
          <>
            <Etapa
              titulo="Receitas do mês"
              dica="Uma linha por atividade, como no PGDAS-D. Com uma atividade só, preencha só a primeira."
            >
              <Receitas
                receitas={valores.receitas}
                ano={regras.ano}
                erros={erros}
                aoMudar={(receitas, como) => mudar({ receitas }, como)}
              />
            </Etapa>

            <Etapa titulo="Meses anteriores">
              <Anteriores
                valores={valores}
                erros={erros}
                resumo={resumo}
                aoMudar={mudar}
                sublimiteAberto={abertas.sublimite}
                aoAlternarSublimite={(aberta) => abrir("sublimite", aberta)}
              />
            </Etapa>

            <CamposForaDoDas
              valores={valores}
              erros={erros}
              resumo={resumo}
              aoMudar={mudar}
              aberto={abertas.fora}
              aoAlternar={(aberta) => abrir("fora", aberta)}
            />
          </>
        )}

        <CampoDePagamento
          valores={valores}
          erros={erros}
          aoMudar={mudar}
          aberto={abertas.pagamento}
          aoAlternar={(aberta) => abrir("pagamento", aberta)}
        />

        <div className="acoes">
          <button type="submit" className="botao primario" disabled={estado.carregando}>
            {estado.carregando ? "Calculando…" : "Calcular"}
          </button>
          <button
            type="button"
            className="botao secundario"
            onClick={() => recomecar(mei ? EXEMPLO_DO_MEI : EXEMPLO)}
          >
            Usar um exemplo
          </button>
          <button type="button" className="botao discreto" onClick={() => recomecar(VAZIO)}>
            Limpar
          </button>
        </div>

        {estado.erro && (
          <p className="erro" role="alert">
            {estado.erro}
          </p>
        )}
      </form>

      <div className="lateral">
        {estado.resultado?.regime === "mei" && (
          <ResultadoDoMei
            resultado={estado.resultado}
            refTitulo={tituloResultado}
            desatualizado={desatualizado}
          />
        )}
        {estado.resultado && estado.resultado.regime !== "mei" && (
          <Resultado
            resultado={estado.resultado}
            refTitulo={tituloResultado}
            desatualizado={desatualizado}
          />
        )}
        {!estado.resultado && <ComoFunciona carregando={estado.carregando} mei={mei} />}
      </div>

      {estado.resultado && <ContaPassoAPasso resultado={estado.resultado} />}
      {estado.resultado && estado.entradas && (
        <MemoriaDeCalculo resultado={estado.resultado} entradas={estado.entradas} />
      )}

      <div className="consulta">{consulta}</div>
    </div>
  );
}

function ComoFunciona({ carregando, mei }: { carregando: boolean; mei: boolean }) {
  return (
    <section className="cartao como" aria-labelledby="como-titulo" aria-busy={carregando}>
      <p className={carregando ? "como-estado carregando" : "como-estado"}>
        {carregando && <span className="girando" aria-hidden="true" />}
        {carregando
          ? "Calculando o DAS…"
          : "Preencha os dados e clique em Calcular: o DAS aparece aqui."}
      </p>
      <h2 id="como-titulo">Como a conta é feita</h2>
      {mei ? (
        <>
          <ol>
            <li>
              <strong>INSS.</strong> 5% do salário mínimo do ano (12% para o transportador autônomo
              de cargas).
            </li>
            <li>
              <strong>ICMS e ISS.</strong> Valores fixos por mês, conforme a atividade; a partir de
              2027, também a CBS e o IBS.
            </li>
            <li>
              <strong>Limite.</strong> Com a receita do ano, a conta confere o limite do MEI e diz o
              que acontece acima dele.
            </li>
          </ol>
          <p className="fonte">LC 123/2006, art. 18-A; Res. CGSN 140/2018, arts. 100 a 101.</p>
        </>
      ) : (
        <>
          <ol>
            <li>
              <strong>Faixa.</strong> A receita dos 12 meses (RBT12) diz em qual das 6 faixas do
              anexo a empresa está.
            </li>
            <li>
              <strong>Alíquota efetiva.</strong> (RBT12 × alíquota nominal − parcela a deduzir) ÷
              RBT12.
            </li>
            <li>
              <strong>Cada receita.</strong> Cada atividade usa o seu anexo e deixa de fora o que já
              foi pago (substituição tributária, ISS retido, exportação, isenção…).
            </li>
            <li>
              <strong>DAS.</strong> A soma das receitas × percentuais, dividida entre os tributos.
            </li>
          </ol>
          <p className="fonte">
            LC 123/2006, art. 18, §§ 1º a 4º-A; Res. CGSN 140/2018, arts. 21 a 25.
          </p>
        </>
      )}
    </section>
  );
}
