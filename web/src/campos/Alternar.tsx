import { useId } from "react";

interface AlternarProps<T extends string> {
  nome: string;
  titulo: string;
  opcoes: [T, string][];
  valor: T;
  aoMudar: (valor: T) => void;
}

export function Alternar<T extends string>({
  nome,
  titulo,
  opcoes,
  valor,
  aoMudar,
}: AlternarProps<T>) {
  const id = useId();
  return (
    <div className="campo">
      <p id={`${id}-titulo`} className="rotulo">
        {titulo}
      </p>
      <div className="alternar" role="radiogroup" aria-labelledby={`${id}-titulo`}>
        {opcoes.map(([codigo, texto]) => (
          <label key={codigo} className={valor === codigo ? "escolhido" : undefined}>
            <input
              type="radio"
              name={nome}
              value={codigo}
              checked={valor === codigo}
              onChange={() => aoMudar(codigo)}
            />
            {texto}
          </label>
        ))}
      </div>
    </div>
  );
}
