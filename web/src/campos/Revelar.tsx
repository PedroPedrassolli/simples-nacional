import type { ReactNode } from "react";

interface RevelarProps {
  titulo: string;
  dica?: string;
  selo?: string;
  aberto?: boolean;
  aoAlternar?: (aberto: boolean) => void;
  className?: string;
  children: ReactNode;
}

export function Revelar({
  titulo,
  dica,
  selo,
  aberto,
  aoAlternar,
  className,
  children,
}: RevelarProps) {
  return (
    <details
      className={["revelar", className].filter(Boolean).join(" ")}
      open={aberto}
      onToggle={(evento) => aoAlternar?.(evento.currentTarget.open)}
    >
      <summary>
        <span className="revelar-textos">
          <span className="revelar-titulo">
            {titulo} {selo && <span className="selo">{selo}</span>}
          </span>
          {dica && <span className="revelar-dica">{dica}</span>}
        </span>
      </summary>
      <div className="revelar-corpo">{children}</div>
    </details>
  );
}
