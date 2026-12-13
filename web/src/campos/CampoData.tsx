import { useId } from "react";
import { Ajuda } from "./Ajuda.tsx";
import { descricao } from "./descricao.ts";

interface CampoDataProps {
  nome: string;
  rotulo: string;
  dica?: string;
  valor: string;
  erro?: string;
  aoMudar: (valor: string) => void;
}

export function CampoData({ nome, rotulo, dica, valor, erro, aoMudar }: CampoDataProps) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      <input
        id={id}
        name={nome}
        type="date"
        className="data"
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={erro ? "true" : undefined}
        aria-describedby={descricao(id, dica, erro)}
      />
      <Ajuda id={id} erro={erro} />
    </div>
  );
}
