import type { Tributo } from "./api.ts";

interface TributosProps {
  tributos: Tributo[];
  rodape: [string, string, string];
  legenda?: string;
}

export function Tributos({
  tributos,
  rodape,
  legenda = "Divisão do DAS entre os tributos",
}: TributosProps) {
  const total = tributos.reduce((soma, tributo) => soma + tributo.valor_centavos, 0);
  const [rotulo, percentual, valor] = rodape;
  const valorDoRodape = Number(valor.replace(/\D/g, ""));

  return (
    <>
      <table className="tabela tributos">
        <caption>{legenda}</caption>
        <thead>
          <tr>
            <th scope="col">Tributo</th>
            <th scope="col">% da receita</th>
            <th scope="col">Valor</th>
          </tr>
        </thead>
        <tbody>
          {tributos.map((tributo) => (
            <tr key={tributo.nome}>
              <th scope="row">
                {tributo.nome}
                <Barra parte={tributo.valor_centavos} total={total} />
              </th>
              <td>{tributo.percentual}</td>
              <td>{tributo.valor}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{rotulo}</th>
            <td>{percentual}</td>
            <td>{valor}</td>
          </tr>
        </tfoot>
      </table>
      {total !== valorDoRodape && (
        <p className="fonte">
          Cada tributo é arredondado para o centavo separadamente, por isso a soma da tabela pode
          diferir do total em alguns centavos.
        </p>
      )}
    </>
  );
}

function Barra({ parte, total }: { parte: number; total: number }) {
  const largura = total > 0 ? (parte / total) * 100 : 0;
  return (
    <svg
      className="barra"
      viewBox="0 0 100 4"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="barra-trilho" width="100" height="4" />
      <rect className="barra-parte" width={largura.toFixed(2)} height="4" />
    </svg>
  );
}
