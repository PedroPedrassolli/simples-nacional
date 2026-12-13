import type { ReactNode } from "react";

export function Ajuda({ id, dica, erro }: { id: string; dica?: ReactNode; erro?: string }) {
  return (
    <>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="erro-campo">
          {erro}
        </p>
      )}
    </>
  );
}
