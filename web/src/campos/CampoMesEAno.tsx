import { useId, type ReactNode } from "react";
import { NOMES_DOS_MESES } from "../valores.ts";
import { Ajuda } from "./Ajuda.tsx";
import { descricao } from "./descricao.ts";

type CampoDoMes = "mes_apuracao" | "ano_apuracao";

interface CampoMesEAnoProps {
  mes: string;
  ano: string;
  anos: number[];
  dica?: string;
  erro?: string;
  aoMudar: (campo: CampoDoMes, valor: string) => void;
}

export function CampoMesEAno({ mes, ano, anos, dica, erro, aoMudar }: CampoMesEAnoProps) {
  const id = useId();
  const lista = (nome: "mes" | "ano", rotulo: string, valor: string, opcoes: ReactNode) => (
    <div className="campo">
      <label htmlFor={`${id}-${nome}`} className="so-leitor">
        {rotulo} de apuração
      </label>
      <select
        id={`${id}-${nome}`}
        name={`${nome}_apuracao`}
        value={valor}
        onChange={(evento) => aoMudar(`${nome}_apuracao`, evento.target.value)}
        aria-invalid={erro && !valor ? "true" : undefined}
        aria-describedby={descricao(id, dica, erro)}
      >
        <option value="" disabled>
          {rotulo}
        </option>
        {opcoes}
      </select>
    </div>
  );
  return (
    <fieldset className="mes-e-ano">
      <legend>Mês de apuração</legend>
      {dica && (
        <p id={`${id}-dica`} className="dica">
          {dica}
        </p>
      )}
      <div className="mes-e-ano-campos">
        {lista(
          "mes",
          "Mês",
          mes,
          NOMES_DOS_MESES.map((nome, indice) => (
            <option key={nome} value={String(indice + 1).padStart(2, "0")}>
              {nome}
            </option>
          )),
        )}
        {lista(
          "ano",
          "Ano",
          ano,
          anos.map((item) => (
            <option key={item} value={String(item)}>
              {item}
            </option>
          )),
        )}
      </div>
      <Ajuda id={id} erro={erro} />
    </fieldset>
  );
}
