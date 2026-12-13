import type { ReactNode } from "react";

interface EtapaProps {
  titulo: string;
  dica?: string;
  children: ReactNode;
}

export function Etapa({ titulo, children, dica }: EtapaProps) {
  return (
    <fieldset className="etapa">
      <legend>{titulo}</legend>
      {dica && <p className="dica etapa-dica">{dica}</p>}
      {children}
    </fieldset>
  );
}
