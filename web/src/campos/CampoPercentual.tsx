import { useId, type ReactNode } from "react";
import { Ajuda } from "./Ajuda.tsx";
import { descricao } from "./descricao.ts";

interface CampoPercentualProps {
  nome: string;
  rotulo: string;
  dica?: ReactNode;
  valor: string;
  erro?: string;
  aoMudar: (valor: string) => void;
  sufixo?: string;
}

export function CampoPercentual({
  nome,
  rotulo,
  dica,
  valor,
  erro,
  aoMudar,
  sufixo = "%",
}: CampoPercentualProps) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      <div className={erro ? "reais percentual invalido" : "reais percentual"}>
        <input
          id={id}
          name={nome}
          inputMode="decimal"
          autoComplete="off"
          maxLength={10}
          placeholder="0,00"
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          aria-invalid={erro ? "true" : undefined}
          aria-describedby={descricao(id, dica, erro)}
        />
        {sufixo && <span aria-hidden="true">{sufixo}</span>}
      </div>
      <Ajuda id={id} erro={erro} />
    </div>
  );
}
