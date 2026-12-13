import { CampoReais } from "./campos/CampoReais.tsx";
import { Revelar } from "./campos/Revelar.tsx";
import { parcial, type AoMudar, type Erros, type Valores } from "./formulario.ts";

interface CamposExtrasProps {
  valores: Valores;
  erros: Erros;
  aoMudar: AoMudar;
  aberto: boolean;
  aoAlternar: (aberto: boolean) => void;
}

export function CamposDeValorFixo({
  valores,
  erros,
  aoMudar,
  aberto,
  aoAlternar,
}: CamposExtrasProps) {
  const campo = (nome: "icms_fixo" | "iss_fixo", rotulo: string) => (
    <CampoReais
      nome={nome}
      rotulo={rotulo}
      valor={valores[nome]}
      erro={erros[nome]}
      aoMudar={(valor, como) => aoMudar(parcial(nome, valor), como)}
    />
  );
  return (
    <Revelar
      className="opcional"
      titulo="ICMS ou ISS em valor fixo"
      selo="opcional"
      dica="Para ME com receita de até R$ 360.000,00, quando o estado ou o município adota"
      aberto={aberto}
      aoAlternar={aoAlternar}
    >
      <p className="dica">
        Informe o valor mensal que o estado ou o município cobra. A calculadora tira o imposto do
        percentual e soma o valor fixo ao DAS. Escritórios de contabilidade com ISS fixo também usam
        estes campos (LC 123/2006, art. 18, § 22-A).
      </p>
      <div className="grade">
        {campo("icms_fixo", "ICMS por mês")}
        {campo("iss_fixo", "ISS por mês")}
      </div>
    </Revelar>
  );
}
