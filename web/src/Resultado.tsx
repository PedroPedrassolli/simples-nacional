import type { RefObject } from "react";
import type { ResultadoDoCalculo } from "./api.ts";
import { Atraso } from "./Atraso.tsx";
import { Tributos } from "./Tributos.tsx";
import { semQuebra } from "./valores.ts";

const ROMANOS: Record<number, string> = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V" };

interface ResultadoProps {
  resultado: ResultadoDoCalculo;
  refTitulo: RefObject<HTMLHeadingElement | null>;
  desatualizado: boolean;
}

export default function Resultado({ resultado, refTitulo, desatualizado }: ResultadoProps) {
  const varias = resultado.atividades.length > 1;
  const primeira = resultado.atividades[0];

  return (
    <section
      className={desatualizado ? "cartao guia desatualizado" : "cartao guia"}
      aria-labelledby="resultado-titulo"
    >
      <h2 id="resultado-titulo" ref={refTitulo} tabIndex={-1} className="das">
        <span className="das-rotulo">DAS estimado</span>{" "}
        <span className="das-valor">{resultado.das}</span>
      </h2>
      <p className="das-mes">Referente a {resultado.periodo_nome}</p>

      {desatualizado && (
        <p className="nota nota-aviso">
          Você mudou os dados depois deste cálculo. Clique em Calcular para atualizar.
        </p>
      )}
      {resultado.avisos.map((aviso) => (
        <p key={aviso} className="nota nota-aviso">
          {semQuebra(aviso)}
        </p>
      ))}

      <div className="picote" aria-hidden="true" />

      <dl className="resumo">
        <Item
          rotulo={varias ? "Alíquota média" : "Alíquota efetiva"}
          valor={resultado.aliquota_efetiva}
        />
        <Item rotulo="RBT12" valor={resultado.rbt12} />
        {resultado.fator_r && <Item rotulo="Fator R" valor={resultado.fator_r} />}
        {!varias && primeira && (
          <>
            <Item
              rotulo="Faixa"
              valor={`${resultado.faixa}ª, alíquota nominal de ${resultado.aliquota_nominal}`}
            />
            <Item
              rotulo="Anexo"
              valor={`${ROMANOS[primeira.anexo]} – ${primeira.anexo_nome}`}
              largo
            />
          </>
        )}
      </dl>

      {varias && <Receitas atividades={resultado.atividades} />}
      <Tributos
        tributos={resultado.tributos}
        rodape={["DAS", resultado.aliquota_efetiva, resultado.das]}
      />
      {resultado.fora_do_das.length > 0 && <ForaDoDas resultado={resultado} />}
      {resultado.atraso && <Atraso atraso={resultado.atraso} das={resultado.das} />}

      <div className="acoes-resultado">
        <button type="button" className="botao secundario pequeno" onClick={() => window.print()}>
          Imprimir ou salvar a memória de cálculo
        </button>
      </div>
    </section>
  );
}

function Receitas({ atividades }: { atividades: ResultadoDoCalculo["atividades"] }) {
  return (
    <div className="receitas-resultado">
      <h3>DAS de cada receita</h3>
      <ul>
        {atividades.map((atividade) => (
          <li key={atividade.numero}>
            <span className="receita-nome">
              {atividade.numero}. {atividade.nome}
            </span>
            <strong className="receita-valor">{atividade.valor}</strong>
            <span className="detalhe">
              {semQuebra(
                `${atividade.receita} de receita · Anexo ${ROMANOS[atividade.anexo]}, ${atividade.faixa}ª faixa · ${atividade.percentual}`,
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ForaDoDas({ resultado }: { resultado: ResultadoDoCalculo }) {
  return (
    <div className="fora">
      <h3>Fora do DAS</h3>
      <ul className="fora-lista">
        {resultado.fora_do_das.map((estimativa) => (
          <li key={estimativa.tributo}>
            <span className="fora-nome">{estimativa.tributo}</span>
            <span className="fora-valor">{estimativa.valor ?? "a estimar"}</span>
            <span className="fora-texto">{semQuebra(estimativa.falta ?? estimativa.texto)}</span>
          </li>
        ))}
      </ul>
      <p className="fora-total">
        <span>Total estimado do mês (DAS + fora do DAS)</span>
        <strong>{resultado.total_estimado}</strong>
      </p>
    </div>
  );
}

function Item({ rotulo, valor, largo }: { rotulo: string; valor: string; largo?: boolean }) {
  return (
    <div className={largo ? "largo" : undefined}>
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  );
}
