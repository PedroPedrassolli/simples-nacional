import type { ResultadoDoCalculo } from "./api.ts";
import { agrupar } from "./passos.ts";
import { dataBrasileira, semQuebra } from "./valores.ts";

export function ContaPassoAPasso({ resultado }: { resultado: ResultadoDoCalculo }) {
  const { tabela, passos } = resultado;
  const grupos = agrupar(passos);

  return (
    <details className="cartao revelar secao-passos">
      <summary>
        <span className="revelar-textos">
          <span className="revelar-titulo">Ver a conta passo a passo</span>
          <span className="revelar-dica">{passos.length} passos, com a base legal de cada um</span>
        </span>
      </summary>
      <div className="revelar-corpo">
        {grupos.map(([grupo, itens]) => (
          <section key={grupo} className="grupo-de-passos" aria-label={grupo}>
            <h3>{grupo}</h3>
            <ol className="linha-do-tempo">
              {itens.map((passo) => (
                <li key={`${grupo}-${passo.titulo}`}>
                  <div className="passo-cabeca">
                    <h4>{passo.titulo}</h4>
                    <p className="fonte">{semQuebra(passo.fonte)}</p>
                  </div>
                  <p className="passo-texto">{semQuebra(passo.texto)}</p>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {tabela && (
          <p className="fonte">
            {resultado.atividades.length === 1
              ? `Tabela na redação da ${tabela.redacao}, em vigor desde ${dataBrasileira(tabela.vigencia)}. `
              : `Tabelas em vigor desde ${dataBrasileira(tabela.vigencia)}. `}
            <a href={tabela.fonte}>Texto da lei no Planalto</a>.
          </p>
        )}
      </div>
    </details>
  );
}
