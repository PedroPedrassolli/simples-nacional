# ADR 0001: código sem comentários

- **Data:** 13/12/2026
- **Situação:** aceita (SIMP-38). É a mesma regra do Duel Project.

## Contexto

As regras fiscais estavam explicadas em comentários, com a base legal, o link e a data da
conferência espalhados pelo código, pelos YAML e pela página. Comentário envelhece sem
ninguém perceber e não aparece para quem procura "onde está a regra do Fator R". O Pedro
pediu a regra do Duel Project aqui também.

## Decisão

1. **Sem comentários** em Ruby, nos YAML, nos scripts, no HTML e na página (JavaScript, CSS e
   testes).
2. **Ficam só** a versão ao lado da Action fixada pelo SHA (`uses: ...@<sha> # v4.2.2`) e o que
   as ferramentas leem: `#!`, `frozen_string_literal`, `rubocop:disable`, `shellcheck disable`,
   `zizmor: ignore`, `eslint-disable` e o marcador `<!--app-->` do `web/index.html`, que o
   `web/scripts/prerender.mjs` troca pela página pronta. O `Style/Documentation` do RuboCop,
   que pede comentário em cada módulo, fica desligado.
3. **Onde mora o porquê:**
   - a fonte de cada tabela fica nos campos do próprio YAML (`fonte`, `redacao`, `vigencia`,
     `conferido_em`);
   - a regra, a base legal, o link e a data da conferência de cada arquivo de `lib/`, `api/` e
     `data/` ficam em [`docs/regras-por-arquivo.md`](../regras-por-arquivo.md);
   - o que não é óbvio na página, nos testes, nos scripts e nos workflows fica em
     [`docs/cuidados-no-codigo.md`](../cuidados-no-codigo.md);
   - o motivo de cada mudança fica no PR e no card do Jira.

## Consequências

- Mudou uma regra, uma tabela ou uma fonte? Atualize o doc no mesmo PR.
- Os comentários saíram com uma ferramenta que compara a árvore de sintaxe (Ruby e
  JavaScript) e os dados carregados (YAML) antes e depois de cada arquivo: a conta não mudou.
