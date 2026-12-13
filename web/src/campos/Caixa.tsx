import { useId, type ReactNode } from "react";

interface CaixaProps {
  nome: string;
  rotulo: string;
  dica?: ReactNode;
  marcada: boolean;
  aoMudar: (marcada: boolean) => void;
  children?: ReactNode;
}

export function Caixa({ nome, rotulo, dica, marcada, aoMudar, children }: CaixaProps) {
  const id = useId();
  return (
    <div className="caixa">
      <input
        id={id}
        name={nome}
        type="checkbox"
        checked={marcada}
        onChange={(evento) => aoMudar(evento.target.checked)}
        aria-describedby={dica ? `${id}-dica` : undefined}
      />
      <label htmlFor={id}>{rotulo}</label>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      {children && <div className="caixa-extra">{children}</div>}
    </div>
  );
}
