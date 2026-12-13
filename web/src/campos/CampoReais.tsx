import { useId, type ReactNode } from "react";
import type { ComoMudou } from "../formulario.ts";
import { formatarReais } from "../valores.ts";
import { Ajuda } from "./Ajuda.tsx";
import { descricao } from "./descricao.ts";

interface CampoReaisProps {
  nome: string;
  rotulo: string;
  dica?: ReactNode;
  valor: string;
  erro?: string;
  aoMudar: (valor: string, como?: ComoMudou) => void;
  rotuloOculto?: boolean;
}

export function CampoReais({
  nome,
  rotulo,
  dica,
  valor,
  erro,
  aoMudar,
  rotuloOculto,
}: CampoReaisProps) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id} className={rotuloOculto ? "so-leitor" : undefined}>
        {rotulo}
      </label>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      <div className={erro ? "reais invalido" : "reais"}>
        <span aria-hidden="true">R$</span>
        <input
          id={id}
          name={nome}
          inputMode="decimal"
          autoComplete="off"
          maxLength={20}
          placeholder="0,00"
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          onBlur={(evento) => {
            const formatado = formatarReais(evento.target.value);
            if (formatado !== evento.target.value) aoMudar(formatado, { formatacao: true });
          }}
          aria-invalid={erro ? "true" : undefined}
          aria-describedby={descricao(id, dica, erro)}
        />
      </div>
      <Ajuda id={id} erro={erro} />
    </div>
  );
}
