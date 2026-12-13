import type { AtrasoDoPagamento } from "./api.ts";

interface AtrasoProps {
  atraso: AtrasoDoPagamento;
  das: string;
}

export function Atraso({ atraso, das }: AtrasoProps) {
  return (
    <div className="atraso">
      <h3>Pago em {atraso.pagamento}</h3>
      {atraso.dias === 0 ? (
        <p className="detalhe">
          Dentro do prazo (vencimento em {atraso.vencimento}): sem multa nem juros.
        </p>
      ) : (
        <dl className="atraso-contas">
          <div>
            <dt>DAS</dt>
            <dd>{das}</dd>
          </div>
          <div>
            <dt>
              Multa ({atraso.multa_percentual}, {atraso.dias} {atraso.dias === 1 ? "dia" : "dias"})
            </dt>
            <dd>{atraso.multa}</dd>
          </div>
          <div>
            <dt>Juros ({atraso.juros_percentual})</dt>
            <dd>{atraso.juros}</dd>
          </div>
          <div className="atraso-total">
            <dt>Total a pagar</dt>
            <dd>{atraso.total}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
