# ADR 0002: convenções do front

- Data: 13/12/2026
- Situação: aceita (SIMP-40)

## Contexto

A página era JavaScript com JSX: um campo errado na resposta da API ou um nome de campo do
formulário com erro de digitação só aparecia no navegador. O Duel Project já segue convenções que
pegam isso antes do PR, e o Pedro pediu as mesmas nos outros projetos.

## Decisão

1. **TypeScript estrito** (`strict` e `noUncheckedIndexedAccess`) em `web/src`, nos testes de
   ponta a ponta, nos scripts e nas configurações, com `npm run typecheck` na CI. O formato da
   resposta da API fica em `web/src/api.ts`, e o do formulário (`Valores`) em
   `web/src/formulario.ts`.
2. **Regras de organização**, conferidas pelo `web/src/convencoes.test.ts`:
   - um componente exportado por arquivo (os campos ficam em `web/src/campos/`, um por
     arquivo, e os ícones são um `Icone` só, com `nome`);
   - hook em arquivo `.ts`;
   - só o `web/src/api.ts` chama a API;
   - nada de `useMemo`, `useCallback` ou `memo` à mão.
3. **Orçamento de tamanho** na CI depois do build (`npm run budget`), com brotli: JavaScript até
   78 KB, CSS até 7 KB e `index.html` (já com a página) até 6 KB. No SIMP-40: 73,0, 5,9 e 4,6 KB.
4. **Código sem uso** barrado pelo knip (`npm run knip`).
5. **Acessibilidade WCAG 2.2 AA** no axe.
6. Mudança de um campo do formulário passa por `parcial(nome, valor)`, que o TypeScript confere
   (nome que não existe ou valor do tipo errado não compila).

## O que ficou de fora

- **React Compiler.** Medido aqui, ele somou 11 KB com gzip (84,1 para 95,3 KB) ao JavaScript e
  não mudou o tempo de resposta ao digitar: com a CPU 6 vezes mais lenta, a mediana ficou em
  32 ms com e sem ele, e o pior caso variou de 168 a 192 ms nos dois. A página já sai pronta do
  build (pré-renderizada), então o que pesa é o JavaScript a baixar. As regras do compilador
  continuam no lint (`eslint-plugin-react-hooks`).

## Consequências

- Mudou a resposta da API (`api/calcular.rb` ou `api/cnpj.rb`)? Atualize os tipos em
  `web/src/api.ts` e as fixtures de `web/e2e/fixtures` no mesmo PR.
- O orçamento só sobe com o motivo e a medição no PR.
