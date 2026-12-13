import { useId, type ReactNode } from "react";
import { Ajuda } from "./Ajuda.tsx";
import { descricao } from "./descricao.ts";

interface Opcao {
  valor: string;
  rotulo: string;
}

interface CampoListaProps {
  nome: string;
  rotulo: string;
  dica?: ReactNode;
  vazio?: string;
  opcoes?: Opcao[];
  grupos?: { rotulo: string; opcoes: Opcao[] }[];
  valor: string;
  erro?: string;
  aoMudar: (valor: string) => void;
}

export function CampoLista({
  nome,
  rotulo,
  dica,
  vazio,
  opcoes = [],
  grupos,
  valor,
  erro,
  aoMudar,
}: CampoListaProps) {
  const id = useId();
  const lista = (itens: Opcao[]) =>
    itens.map((opcao) => (
      <option key={opcao.valor} value={opcao.valor}>
        {opcao.rotulo}
      </option>
    ));
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      <select
        id={id}
        name={nome}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        aria-invalid={erro ? "true" : undefined}
        aria-describedby={descricao(id, dica, erro)}
      >
        {vazio && (
          <option value="" disabled>
            {vazio}
          </option>
        )}
        {grupos
          ? grupos.map((grupo) => (
              <optgroup key={grupo.rotulo} label={grupo.rotulo}>
                {lista(grupo.opcoes)}
              </optgroup>
            ))
          : lista(opcoes)}
      </select>
      <Ajuda id={id} erro={erro} />
    </div>
  );
}
