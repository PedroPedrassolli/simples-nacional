import { CampoData } from "./campos/CampoData.tsx";
import { Revelar } from "./campos/Revelar.tsx";
import type { AoMudar, Erros, Valores } from "./formulario.ts";

interface CampoDePagamentoProps {
  valores: Valores;
  erros: Erros;
  aoMudar: AoMudar;
  aberto: boolean;
  aoAlternar: (aberto: boolean) => void;
}

export function CampoDePagamento({
  valores,
  erros,
  aoMudar,
  aberto,
  aoAlternar,
}: CampoDePagamentoProps) {
  return (
    <Revelar
      className="opcional"
      titulo="Pagamento em atraso"
      selo="opcional"
      dica="Multa e juros do DAS pago depois do vencimento"
      aberto={aberto}
      aoAlternar={aoAlternar}
    >
      <CampoData
        nome="pagamento"
        rotulo="Data do pagamento"
        dica="O DAS vence no dia 20 do mês seguinte (ou no dia útil depois). Pago depois, tem multa de 0,33% por dia (até 20%) e juros pela Selic."
        valor={valores.pagamento}
        erro={erros.pagamento}
        aoMudar={(pagamento) => aoMudar({ pagamento })}
      />
    </Revelar>
  );
}
