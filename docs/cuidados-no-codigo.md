# Cuidados no código

O que não dá para ler no nome nem no teste: página, testes, scripts e workflows, arquivo por arquivo. Era o que estava nos comentários até o SIMP-38 ([ADR 0001](adr/0001-sem-comentarios.md)). Mudou um destes pontos? Atualize aqui no mesmo PR.

## `.github/dependabot.yml`

- `version: 2`: O Dependabot abre PRs semanais atualizando as Actions dos workflows e os pacotes npm da página. A biblioteca Ruby não tem dependências, e as ferramentas de teste (Minitest, RuboCop...) já vêm sempre na versão mais nova na CI, porque o Gemfile.lock não é versionado.

As Actions estão fixadas pelo commit (SHA) com a versão no comentário ("@3d3c42e... # v7.0.1"); o Dependabot atualiza os dois juntos. O grupo "actions" entra sozinho quando a CI passa (ver workflows/auto-merge.yml); os pacotes npm esperam revisão.

Grupos por família: pacotes que dependem uns dos outros (ex.: eslint e @eslint/js; vite e @vitejs/plugin-react) sobem juntos, senão a CI falha por falta do par. cooldown: espera alguns dias antes de sugerir uma versão recém-lançada.

## `.github/scripts/jira-transition.sh`

- `set -euo pipefail`: Move um card do Jira para outro status, pela API REST do Jira. Usado por .github/workflows/jira.yml (no lugar das regras de automação do Jira, que no plano Free têm só 150 passos por mês).

Uso: jira-transition.sh CHAVE "Status de destino" categorias-permitidas ex.: jira-transition.sh SIMP-3 "Em análise" "new,indeterminate" Categorias do status atual (do Jira): new = A fazer, indeterminate = em andamento, done = concluído/cancelado. Se o card estiver numa categoria fora da lista, nada é feito (ex.: nunca reabrir um card concluído).

Mover o card é um extra: quando algo dá errado (card que não existe, Jira fora do ar, transição que não existe), o script só avisa e termina com sucesso, para não deixar a CI ou o merge automático vermelhos por causa do Jira.

Precisa de JIRA_EMAIL e JIRA_API_TOKEN (secrets do GitHub) e JIRA_SITE.

- `if [ "$current_name" = "Cancelado" ]; then`: "Cancelado" fica na categoria "new" no Jira, mas é decisão final: nunca sai dele sozinho.

## `.github/workflows/auto-merge.yml`

- `name: Auto-merge`: Mescla sozinho os PRs que passam em todas as verificações.

Para segurar um PR (revisar com calma, esperar algo), use o rótulo "segurar" ou deixe o PR em rascunho. Do Dependabot, entra sozinho o grupo "actions" (versões das Actions dos workflows, que a CI inteira e o actionlint conferem); os pacotes npm da página esperam revisão.

O PR só entra se: 1. não é rascunho, não tem o rótulo "segurar" e vem deste repositório; 2. a CI passou no commit ATUAL do PR (a CI testa a regra em Ruby, as tabelas, a função da API e a página; não há prévia por PR); 3. o PR está atualizado com a main (o que foi testado é exatamente o que vai para a main). Atrás da main? Clique em "Update branch" e espere. Nunca roda o código do PR: só a API do GitHub e o script do Jira da main.

- `actions: read`: ler as execuções da CI

- `- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`: Sempre a main (o script do Jira), nunca o código do PR.

- `run: |`: Merge feito com o GITHUB_TOKEN não dispara outros workflows (regra do GitHub contra loops). Por isso este passo mesmo move o card do Jira para "Concluído", que é o que o jira.yml faria.

- `number=$(gh api "repos/$REPO/commits/$SHA/pulls" \`: PR aberto cujo último commit é o que acabou de ser verificado.

- `[ "$from_fork" = "false" ] || skip "vem de um fork; precisa de revisão."`: 1. O PR pode entrar sozinho?

- `ci=$(gh api "repos/$REPO/actions/workflows/ci.yml/runs?head_sha=$SHA&event=pull_request" \`: 2. A CI passou no commit atual?

- `behind=$(gh api "repos/$REPO/compare/main...$SHA" --jq .behind_by)`: 3. Atualizado com a main?

- `gh pr merge "$number" --repo "$REPO" --squash --delete-branch --match-head-commit "$SHA" \`: Mensagem do commit na main: só o título do PR, sem a lista de commits da branch.

- `gh workflow run cloud-run.yml --repo "$REPO" --ref main`: O merge feito com o GITHUB_TOKEN não dispara o push na main, então o deploy do Cloud Run é chamado aqui. Por isso o job pede `actions: write`.

- `key=$(printf '%s' "$title" | grep -oiE '^SIMP-[0-9]+' ||`: Card do Jira: a chave vem do começo do título ("SIMP-3: ...") ou da branch.

## `.github/workflows/ci.yml`

- `name: CI`: Roda os testes e o lint a cada push na main e em todo pull request.

As Actions estão fixadas pelo commit (o SHA), com a versão no comentário: uma tag como "v7" pode ser movida para outro código, o SHA não. O Dependabot atualiza os dois juntos (ver .github/dependabot.yml).

- `on:`: Roda em todo PR, inclusive nos que só mudam Markdown: o repositório é público (minutos ilimitados) e o merge automático espera sempre a CI do commit.

- `concurrency:`: Num PR, um push novo cancela a execução anterior. Na main, cada commit termina a sua (o histórico da main fica com o resultado de todos).

- `workflows:`: trechos "run:") e os scripts de .github/scripts e scripts/.

- `- name: actionlint`: O SHA256 vem do arquivo de checksums da release do actionlint. Se o download vier diferente (arquivo trocado ou corrompido), o job para antes de rodar.

- `- name: shellcheck`: Cada problema vira uma anotação no PR, com arquivo e linha. (As aspas simples são de propósito: o $err é do template do actionlint.) anotação no PR ("arquivo:linha:coluna: nível: mensagem" → "::error ...").

- `ruby:`: A regra do Simples (lib/), as tabelas (data/) e as funções da API (api/).

- `- uses: ruby/setup-ruby@dded702b094698505298fa97dd589e6cd7f0db38 # v1.347.0`: Sem "ruby-version": a Action lê o .ruby-version.

- `- name: Mesma versão do Ruby na CI e no Gemfile`: O Gemfile diz a versão do Ruby (a mesma do Dockerfile do Cloud Run); a CI lê o .ruby-version. Os dois precisam bater.

- `- name: Testes`: O mínimo de 100% é cobrado pelo test/test_helper.rb.

- `- name: RuboCop`: O formato "github" transforma cada problema numa anotação no PR, com arquivo e linha.

- `web:`: A página (web/): React + Vite, build estático.

- `- name: Instalar dependências`: Instala exatamente as versões do package-lock.json.

- `- name: Testes (node --test)`: Funções puras do formulário (src/*.test.js).

- `- name: Vulnerabilidades nos pacotes`: Só dependências que vão para o site (sem as de desenvolvimento) e só nível alto, para a CI não ficar vermelha por avisos que não chegam ao visitante.

- `- name: Testes no navegador (Playwright)`: Acessibilidade (axe, temas claro e escuro), 320 px sem rolagem lateral e textos.

- `- name: Lighthouse`: Mede o build (web/dist) servido localmente, 3 vezes. Falha com acessibilidade, boas práticas ou SEO abaixo de 100, ou desempenho abaixo de 95 (ver web/lighthouserc.json).

- `- name: Notas do Lighthouse`: As notas e o que ficou abaixo da nota máxima viram anotações no PR.

## `.github/workflows/cloud-run.yml`

- `--min-instances 1`: Fica sempre uma instância ligada. Sem ela, quem abre a página depois de um tempo parado espera o container subir; na Vercel a página vinha da CDN na hora. A instância parada custa pouco e o teste grátis do Google Cloud cobre.
- `--memory 256Mi`: O WEBrick com a regra do Simples usa bem menos que isso. Menos memória deixa a instância sempre ligada mais barata.
- `grep -qi "^content-encoding: br"`: Confere que a página sai comprimida e com `Cache-Control: no-cache`, no PR (imagem local) e depois de publicar.

## `.github/workflows/jira.yml`

- `name: Jira`: Move os cards do Jira conforme o trabalho anda no GitHub: branch criada (simp-3-...)      → Em andamento  (só se o card ainda estiver em "A fazer") PR aberto ("SIMP-3: ...")       → Em análise    (nunca mexe em card concluído) PR mesclado                     → Concluído     (nunca mexe em card concluído)

A chave vem só do nome da branch ou do começo do título do PR: citar outros cards na descrição ou nos commits não move nada. Faz o papel das regras de automação do Jira, que no plano Free têm só 150 passos/mês. Precisa dos secrets JIRA_EMAIL e JIRA_API_TOKEN; sem eles, só avisa.

- `if: >-`: Branches e PRs de robôs (Dependabot) não têm card.

- `key=$(printf '%s' "$TITLE" | grep -oiE '^SIMP-[0-9]+' || true)`: Chave do card: começo do título do PR ("SIMP-3: ...") ou nome da branch ("simp-3-...").

## `.github/workflows/rodape-pr.yml`

- `name: Rodapé dos PRs`: Tira do corpo dos PRs e dos comentários o rodapé que algumas ferramentas acrescentam sozinhas quando o texto é criado pela API ("Generated by [nome](link)" e o link da sessão), para ficar só o que foi escrito. A edição é feita com o GITHUB_TOKEN, então não dispara outros workflows.

Custo: o job só roda quando o texto tem o rodapé (o "if" abaixo). Nos outros casos a execução aparece como pulada e não gasta minutos.

- `if: >-`: Só PR do próprio repositório (em PR de fork o token não pode escrever) e só comentário do dono do repositório.

- `python3 - texto.md <<'PY'`: Apaga as linhas do rodapé e, no fim do texto, os separadores "---" e as linhas vazias que sobrarem.

## `.github/workflows/selic.yml`

- `name: Selic`: Atualiza a Selic dos juros de mora (data/selic.yml) uma vez por mês.

O Banco Central publica a Selic acumulada de cada mês (série 4390) no começo do mês seguinte. Este workflow baixa a série de 2026 em diante, regrava o data/selic.yml (SimplesNacional::Atraso.yaml_da_serie confere o formato de cada linha), roda os testes e, se algo mudou, faz o commit direto na main. A série também traz o mês corrente, com a Selic acumulada só até o dia: o yaml_da_serie deixa de fora o mês da conferência e os seguintes, senão a tabela teria um mês pela metade (juros menores e sem o aviso de mês sem Selic). Foi isso que travou a execução de 04/12/2026 (SIMP-52). Depois do commit, o workflow chama o cloud-run.yml para publicar (o push feito com o GITHUB_TOKEN não dispara outros workflows); são 12 deploys por ano.

Custo: repositório público, minutos sem limite; mesmo assim, cerca de 2 min por mês. Se o Banco Central ainda não publicou o mês, nada muda e o próximo mês recupera.

- `- cron: "23 10 3 * *"`: Dia 3 de cada mês, 07:23 em Brasília (10:23 UTC). Os agendamentos do GitHub podem atrasar algumas horas; não faz diferença aqui.

- `- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`: Com as credenciais do GITHUB_TOKEN, para o push no fim.

- `- name: Baixar a série 4390 do Banco Central`: A API do Banco Central pede o intervalo de datas (dd/mm/aaaa). --fail faz o job parar se ela responder com erro, em vez de gravar a página de erro.

- `- name: Testes`: Os testes conferem as contas de multa e juros com as taxas novas antes do commit.

- `- name: Commit na main`: Só faz o commit quando algum mês mudou ou entrou (a data da conferência sozinha não justifica um deploy). O commit do GITHUB_TOKEN não dispara a CI de novo: os testes acima já rodaram com o arquivo novo.

## `.github/workflows/uptime.yml`

- `name: Uptime`: Monitor de disponibilidade (adaptado do portfólio): a cada 4 horas, e logo depois de cada deploy de produção, confere a página e as duas funções com curl. Se algo falhar, abre uma issue "Site fora do ar" (ou comenta na que já existe); quando volta ao normal, comenta e fecha a issue sozinho. Deploy de produção com falha abre uma issue com o rótulo "deploy". Com o app do GitHub no Slack inscrito em issues, os avisos chegam em #simples.

Custo: 6 execuções por dia de menos de 1 minuto (só curl, sem checkout nem navegador). O repositório é público: minutos sem limite.

- `workflow_run:`: Roda quando o workflow "Cloud Run" termina. Os de PR (que só montam a imagem) não contam.

- `if: >-`: Em deploys, só os que deram certo e vieram da main (produção).

- `concurrency:`: Uma verificação por vez. Fica no job (e não no workflow): as execuções puladas não podem cancelar a que importa.

- `expect() {`: expect CAMINHO STATUS [TEXTO]: confere o status HTTP e, se passado, um trecho da resposta. Tenta até 3 vezes (com 60 s de intervalo) antes de considerar falha.

- `expect / 200 "Receita bruta dos 12 meses anteriores (RBT12)"`: A página vem pré-renderizada: o formulário já está no HTML.

- `expect "/api/calcular?periodo=2026-03&anexo=3&rbt12=500000.00&receita_mes=40000.00" 200 '"`: Conta conhecida (feita à mão no test/calculo_test.rb): R$ 3.988,80.

- `expect "/api/calcular?periodo=2026-03&rbt12=500000.00&atividades=revenda:30000.00:st_icms;`: Duas receitas (test/segregacao_test.rb): R$ 1.342,24 + R$ 997,20 = R$ 2.339,44.

- `expect "/api/calcular?regime=mei&periodo=2026-03&mei_atividade=comercio" 200 '"das_centavo`: MEI de comércio (test/mei_test.rb): 5% de R$ 1.621,00 + R$ 1,00 de ICMS = R$ 82,05.

- `expect "/api/cnpj?cnpj=11222333000180" 400 "CNPJ inválido"`: CNPJ com dígito errado: responde sem chamar a BrasilAPI.

- `headers=$(curl --silent --max-time 30 --head "$SITE/" || true)`: Cabeçalhos de segurança da página (definidos em deploy/cloudrun/cabecalhos.json).

- `- name: Fechar a issue de deploy com falha`: Deploy de produção que deu certo resolve a falha de deploy anterior.

- `deploy-failed:`: Deploy de produção que falhou não chega a rodar a verificação acima (o site continua na versão anterior). Este job avisa por uma issue com o rótulo "deploy"; só existe uma aberta por vez, e falhas seguidas viram comentários nela.

## `.github/workflows/visual-update.yml`

- `name: Imagens dos testes visuais`: Gera de novo as imagens dos testes visuais (web/e2e/visual.spec.js-snapshots/) no mesmo Linux e no mesmo Chromium da CI, e faz o commit na branch do PR.

Quando usar: o visual mudou de propósito (ou é a primeira vez). Coloque o rótulo "atualizar-imagens" no PR, ou rode à mão em Actions escolhendo a branch. Confira as imagens no PR depois.

O commit é feito com o GITHUB_TOKEN, e commit assim não dispara a CI (regra do GitHub contra loops): depois dele, faça mais um push na branch para a CI rodar com as imagens. Custo: ~4 min por execução, só quando alguém pede (o repositório é público).

- `contents: write`: commit das imagens na branch

- `pull-requests: write`: tirar o rótulo do PR

- `if: >-`: Só para PR deste repositório (de um fork, o token não pode escrever na branch).

- `- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`: A branch do PR (e não o merge com a main), com credencial para o push no fim.

- `- name: Gerar as imagens`: "all": regrava todas as imagens, mesmo as que mudaram menos que a tolerância.

## `.rubocop.yml`

- `TargetRubyVersion: 3.3`: A mesma versão do Ruby do container do Cloud Run (ver Gemfile).

- `Style/StringLiterals:`: Aspas duplas em tudo: assim não é preciso trocar de aspas ao interpolar.

- `Metrics/BlockLength:`: Os testes usam describe/it, que viram blocos grandes.

- `Metrics/ParameterLists:`: Entrada.conferir recebe os campos do formulário como argumentos nomeados, um por campo: mais claro do que juntar tudo num objeto só para ficar abaixo do limite de 5.

## `Gemfile`

- `ruby "~> 3.3.0"`: O Dockerfile do Cloud Run usa esta versão (a função da API roda no Ruby 3.3). A CI lê o .ruby-version e confere que os dois batem (.github/workflows/ci.yml).

- `gem "br_validators", "~> 0.3", ">= 0.3.2"`: A biblioteca (lib/) não tem dependências: usa só a biblioteca padrão do Ruby. A consulta opcional de CNPJ (api/cnpj.rb) usa a gem br_validators: valida o CNPJ e consulta a BrasilAPI. A 0.2.1 é a primeira com a Consulta completa.

- `group :development, :test do`: Estas gems são só para desenvolvimento e testes. O container do Cloud Run não instala nenhuma delas, porque o Dockerfile tem BUNDLE_WITHOUT=development:test.

## `Rakefile`

- `Rake::TestTask.new(:test) do |task|`: bundle exec rake test (ou só bundle exec rake) roda todos os testes do Ruby.


## `deploy/cloudrun/Dockerfile`

- `brotli --keep --best`: Gera ao lado de cada arquivo de texto do build uma cópia .br e outra .gz. O WEBrick não comprime nada sozinho, e sem isso o JavaScript ia com 280 KB em vez de uns 80 KB.

## `deploy/cloudrun/servidor.rb`

- `class Arquivos < WEBrick::HTTPServlet::FileHandler`: Serve a cópia .br ou .gz quando o navegador aceita (Accept-Encoding) e manda `Vary: Accept-Encoding`. Só troca respostas 200 de arquivo: pedido com Range (206) e 304 continuam como o WEBrick fez.
- `URI.decode_www_form(requisicao.query_string.to_s)`: O WEBrick separa a query também por `;`, e a lista de atividades usa `;`. Aqui só o `&` separa.

## `deploy/cloudrun/cabecalhos.json`

- `"Cache-Control": "no-cache"`: A página e os arquivos sem hash sempre conferem com o servidor (resposta 304 se nada mudou). Sem isso o navegador guardava a página antiga por um tempo depois de um deploy, apontando para um JavaScript que não existe mais. Os de /assets/ e /fontes/ trocam por um cache de um ano, e a API manda o próprio cabeçalho.

## `test/ano_2027_test.rb`

- `describe "regras de 2027" do`: Regras de 2027 e 2028: Anexos da LC 214/2025 (art. 519; Anexo III com a correção da LC 227/2026) e a Res. CGSN 140/2018 na redação da Res. CGSN 190/2026. Valores fictícios, conferidos com uma implementação independente em Python.

- `it "divide entre a CBS e o IBS em vez de Cofins e PIS/Pasep" do`: A alíquota nominal das faixas 1 a 5 não mudou: 9,972% × 40.000 = 3.988,80, como em 2026.

- `it "usa o Anexo I" do`: Vai para o Anexo I (Res. CGSN 140/2018, art. 25, § 1º, I): 6,728% × 10.000 = 672,80.

- `it "fica no Anexo II" do`: Anexo II, 3ª faixa: (500.000 × 10% − 13.860) ÷ 500.000 = 7,228%; × 10.000 = 722,80.

- `it "tira a CBS e o IBS" do`: CBS 15,33% + IBS 0,17% = 15,5%: 6,728% × 84,5% × 30.000 = 1.705,55.

- `it "transfere a diferença também para o IBS" do`: 5ª faixa: 16,7491%; ISS 40% = 6,6997% > 5%. Os outros (federais e IBS) ficam com (16,7491% − 5%) × os pesos da nota do anexo: IBS 0,40%.

- `it "calcula o ICMS e o IBS pela 5ª faixa" do`: Federais: (4.000.000 × 18,9% − 378.000) ÷ 4.000.000 = 9,45%. ICMS e IBS pela 5ª faixa: 12,1175% × (33,5% + 0,17%) (art. 21, IV). 400.000 × 13,53% = 54.119,85.

- `it "usa a 1ª faixa e o Fator R de 28%" do`: 1ª faixa do Anexo III (Fator R de 28%, art. 26, § 6º): 6% × 20.000 = 1.200,00.

- `let(:entrada) do`: Março a junho de atividade antes de julho; a média usa os meses antes de junho (3): 60.000 ÷ 3 × 12 = 240.000 → Anexo I, 2ª faixa: 4,825% × 20.000 = 965,00.

- `let(:entrada) do`: 3.400.000 + 400.000 = 3.800.000: acima de 3.600.000, até 20%. Sem percentual maior: 5ª faixa com a RBT12 de 3.300.000, (3.300.000 × 14,3% − 87.300) ÷ 3.300.000 = 11,6545%; × 400.000 = 46.618,18.

- `let(:entrada) do`: 3.400.000 + 1.000.000 = 4.400.000 > 4.320.000: sai do DAS a partir do mês seguinte.

- `let(:entrada) do`: Receita de 2026 acima do sublimite: o ICMS e o IBS ficam fora o ano todo (art. 12). 6ª faixa, federais: (3.700.000 × 18,9% − 378.000) ÷ 3.700.000 = 8,6838%; × 300.000 = 26.051,35.

## `test/api_calcular_test.rb`

- `describe "api/calcular.rb" do`: Testa a função sem servidor: o request e o response são objetos simples com os mesmos métodos que o runtime usa. Valores fictícios.

- `before { query.merge!("inicio" => "2026-03", "rbt12" => "", "receita_mes" => "20000.00", "`: RBT12 = 20.000 × 12 = 240.000 → Anexo I, 2ª faixa: (240.000 × 7,3% − 5.940) ÷ 240.000 = 4,825%.

- `it "calcula cada receita e devolve a lista" do`: Ver test/segregacao_test.rb: 1.342,24 + 997,20 = 2.339,44.

- `before { query["receita_mes"] = "40000.5" }`: 40.000,50 × 9,972% = 3.988,84986... → R$ 3.988,85.

- `before { query["pagamento"] = "2026-07-15" }`: R$ 3.988,80 vencido em 20/04/2026 e pago em 15/07/2026: multa de 20% (R$ 797,76) e juros de 3,19% (Selic de maio e junho e 1% de julho: R$ 127,24).

## `test/api_cnpj_test.rb`

- `describe "api/cnpj.rb" do`: Nenhum teste chama a internet: a consulta da br_validators usa um cliente falso, que devolve [status, corpo] como a BrasilAPI. CNPJs e empresas fictícios.

- `before do`: O cliente falso responde na hora da chamada, com o status e os dados do teste.

- `after { BrValidators::Consulta.cliente = nil }`: Volta para o cliente de verdade, para não afetar outros testes.

- `it "devolve o mesmo que a fixture dos testes da página" do`: Os testes da página (web/e2e) simulam esta API com web/e2e/fixtures/cnpj.json.

## `test/atraso_test.rb`

- `describe SimplesNacional::Atraso do`: Multa e juros do DAS pago em atraso (Lei 9.430/1996, art. 61; Res. CGSN 140/2018, art. 40). Selic de data/selic.yml: maio de 2026 1,07% e junho 1,12%.

- `def com_selic_publicada_ate(ultimo_mes)`: Os testes de mês sem Selic usam a tabela cortada num mês fixo. Com o arquivo de verdade, eles quebravam assim que o mês saía (o de dezembro de 2026 quebraria a atualização de janeiro). O `ensure` limpa a tabela guardada, e o próximo teste lê o arquivo de novo.

- `def moveis(ano) # rubocop:disable Metrics/AbcSize, Metrics/MethodLength`: Carnaval (segunda e terça), Sexta-Feira Santa e Corpus Christi, a partir da Páscoa (algoritmo de Meeus/Jones/Butcher), de 2026 a 2029. É uma conta de referência, copiada do algoritmo como ele é publicado: quebrar em partes só para o RuboCop a deixaria mais difícil de conferir.

- `assert_includes moveis(2026), Date.new(2026, 4, 3)`: a Sexta-Feira Santa de 2026, para conferir a conta

- `describe "no passo a passo" do`: Revenda de R$ 10.000,00 na 1ª faixa do Anexo I (4%): DAS de R$ 400,00.

- `assert_equal 49_276, resultado.atraso.total`: 400,00 + 80,00 de multa + 3,19% de juros (12,76)

## `test/calculo_test.rb`

- `describe SimplesNacional::Calculo do`: Os valores de exemplo são fictícios. As contas esperadas foram feitas à mão a partir das tabelas da LC 123/2006 (data/anexos/), sem usar o código que está sendo testado.

- `def calcular(**dados) = SimplesNacional.calcular(periodo: "2026-01", **dados)`: Janeiro: a receita do ano antes do mês é zero, então a RBT12 alta não esbarra no sublimite (ver test/sublimite_test.rb) e os exemplos testam só a faixa.

- `it "calcula a alíquota efetiva e o DAS no Anexo III" do`: Anexo III, 3ª faixa: (500.000 × 13,5% − 17.640) ÷ 500.000 = 9,972%; 40.000 × 9,972% = 3.988,80.

- `let(:entrada) { { periodo: "2026-03", rbt12: 30_000_000, receita_mes: 2_500_000, anexo: 1 `: (300.000 × 7,3% − 5.940) ÷ 300.000 = 5,32%; 25.000 × 5,32% = 1.330,00.

- `let(:entrada) { { periodo: "2026-01", rbt12: 400_000_000, receita_mes: 30_000_000, anexo: `: Federais: (4.000.000 × 30,5% − 540.000) ÷ 4.000.000 = 17%. ISS pela 5ª faixa: (4.000.000 × 23% − 62.100) ÷ 4.000.000 = 21,4475%; × 23,5% = 5,0401625%, acima do teto: fica 5% (Res. CGSN 140/2018, art. 21, III, a e b). 300.000 × (17% + 5,0401625%) = 66.120,4875 → 66.120,49.

- `let(:entrada) { { periodo: "2026-03", rbt12: 0, receita_mes: 4_000_000, anexo: 3 } }`: Res. CGSN 140/2018, art. 21, parágrafo único: só para a alíquota, a RBT12 vale R$ 1,00. Anexo III, 1ª faixa: 6%; 40.000 × 6% = 2.400,00.

- `let(:entrada) { { periodo: "2026-03", rbt12: 10_000_000, receita_mes: 1238, anexo: 1 } }`: 4% de R$ 12,38 = 49,52 centavos → R$ 0,50.

- `it "dá o valor de cada tributo, na ordem do anexo" do`: 40.000 × 9,972% × percentual da 3ª faixa do Anexo III, arredondado para o centavo: IRPJ 4% = 159,552; CSLL 3,5% = 139,608; Cofins 13,64% = 544,0723; PIS/Pasep 2,96% = 118,0685; CPP 43,4% = 1.731,1392; ISS 32,5% = 1.296,36.

- `let(:entrada) { { periodo: "2026-01", rbt12: 350_000_000, receita_mes: 40_000_000, anexo: `: Anexo IV, 5ª faixa, com o ISS no teto: a soma dos tributos dá R$ 66.996,58 e o DAS, R$ 66.996,57 (16,74914...% de R$ 400.000,00).

## `test/fator_r_test.rb`

- `describe SimplesNacional::FatorR do`: Valores fictícios. As contas esperadas foram feitas à mão a partir das tabelas dos Anexos III e V (data/anexos/) e da regra dos 28% (LC 123/2006, art. 18, §§ 5º-J e 5º-M).

- `it "usa o Anexo III" do`: R$ 150.000 ÷ R$ 500.000 = 30% → Anexo III, 3ª faixa: alíquota efetiva de 9,972% e DAS de R$ 3.988,80.

- `let(:folha12) { 13_999_999 }`: R$ 139.999,99 ÷ R$ 500.000 = 27,999998% → Anexo V, 3ª faixa: (500.000 × 19,5% − 9.900) ÷ 500.000 = 17,52%; 40.000 × 17,52% = R$ 7.008,00.

## `test/fixtures_da_pagina_test.rb`

- `FIXTURES_DA_PAGINA = {`: Os testes da página (web/e2e) simulam a API com respostas guardadas em web/e2e/fixtures/. Este teste garante que elas são iguais ao que a API devolve hoje: se o JSON mudar, a CI avisa. Para atualizar as fixtures depois de mudar a API de propósito: ATUALIZAR_FIXTURES=1 bundle exec rake test (e confira o diff). Os parâmetros são os que a página manda (web/src/formulario.js). Valores fictícios.

## `test/fora_do_das_test.rb`

- `describe SimplesNacional::ForaDoDas do`: Estimativas do que fica fora do DAS, com dados que a pessoa informa (LC 123/2006, arts. 18, § 5º-C, e 20; LC 116/2003, arts. 8º e 8º-A; Lei 8.212/1991, art. 22; Lei 10.666/2003, art. 10; Res. CGSN 140/2018, arts. 22-A e 40-C na redação da Res. CGSN 190/2026). Valores fictícios.

- `let(:base) { { periodo: "2026-03", rbt12: 370_000_000, receita_ano: 60_000_000, receita_an`: Receita de 2025 acima do sublimite: o ICMS e o ISS de 2026 ficam fora do DAS.

- `it "estima cada um e soma ao DAS no total" do`: ISS: 50.000 × 3% = 1.500,00. ICMS: 100.000 × 18% − 5.000 = 13.000,00.

- `it "estima a CPP pela folha, o RAT e o FAP" do`: 30.000 × (20% + 2% × 1,5) + 5.000 × 20% = 6.900 + 1.000 = 7.900,00.

- `it "estima a CBS e pede a alíquota do IBS" do`: Só a receita interna paga: CBS = 100.000 × 8,8% − 3.000 = 5.800,00. Sem a alíquota do IBS, ele fica sem estimativa.

- `describe "com ICMS por substituição tributária como substituta" do`: Valores fictícios: R$ 100,00 com MVA de 40%, ICMS interno de 18% no destino e 12% na operação própria. Contas à parte: 140,00 × 18% − 12,00 = 13,20; com R$ 10,00 de IPI, 154,00 × 18% − 12,00 = 15,72.

- `describe "com diferencial de alíquota" do`: R$ 100,00 de compras de outro estado, 17,5% interna e 12% interestadual: 100,00 × 5,5% = 5,50.

## `test/historico_test.rb`

- `describe SimplesNacional::Historico do`: Mês a mês: a calculadora soma a janela da RBT12 (LC 123/2006, art. 18, § 1º; Res. CGSN 140/2018, art. 21, II, a; em 2027, os 12 meses antes do mês anterior, redação da Res. CGSN 190/2026), a receita do ano e a folha do Fator R. Valores fictícios.

- `let(:meses) do`: Um histórico de março de 2025 a fevereiro de 2026, com receita 40.000 + 1.000 por mês (março de 2025 = 41.000 ... fevereiro de 2026 = 52.000) e folha de 12.000 por mês.

- `it "soma a RBT12, a receita do ano e a folha" do`: RBT12 = 41.000 + ... + 52.000 = 558.000; receita de 2026 até fevereiro = 51.000 + 52.000 = 103.000; folha = 144.000. Fator R = 144.000 ÷ 558.000 = 25,8% → Anexo V.

- `let(:meses) do`: A RBT12 de março de 2027 vai de fevereiro de 2026 a janeiro de 2027 (pula fevereiro de 2027).

- `assert_equal [78_000_000, 25_000_000], [subject.dados.interno.informada, subject.dados.rec`: 10.000 + ... + 120.000 = 780.000; receita do ano = janeiro (120.000) + fevereiro (130.000).

- `let(:meses) { { "2026-01" => { receita: 2_000_000 }, "2026-02" => { receita: 4_000_000 } }`: Início em janeiro de 2026: a janela começa no início (janeiro e fevereiro).

- `assert_equal [6_000_000, 36_000_000], [subject.dados.interno.informada, subject.dados.inte`: 60.000 ÷ 2 × 12 = 360.000.

## `test/inicio_de_atividade_test.rb`

- `describe SimplesNacional::InicioDeAtividade do`: Empresa com menos de 12 meses de atividade (LC 123/2006, art. 18, § 2º; Res. CGSN 140/2018, art. 22, §§ 2º a 4º, e art. 26, § 4º). Valores fictícios, contas feitas à mão.

- `let(:primeiro_mes) { { periodo: "2026-03", anexo: 1, receita_mes: 2_000_000, inicio: "2026`: No 1º mês de atividade (março de 2026). Os outros exemplos mudam a partir daqui.

- `it "usa a receita do mês × 12, sem pedir a receita anterior" do`: RBT12 = 20.000 × 12 = 240.000 → Anexo I, 2ª faixa: (240.000 × 7,3% − 5.940) ÷ 240.000 = 4,825%. 20.000 × 4,825% = 965,00.

- `let(:entrada) { primeiro_mes.merge(anexo: :fator_r, folha12: 500_000) }`: Folha = 5.000 × 12 = 60.000; 60.000 ÷ 240.000 = 25% → Anexo V, 2ª faixa: (240.000 × 18% − 4.500) ÷ 240.000 = 16,125%; 20.000 × 16,125% = 3.225,00.

- `let(:quatro_meses) do`: Novembro e dezembro de 2025, janeiro e fevereiro de 2026: R$ 100.000,00 no total. RBT12 = 100.000 ÷ 4 × 12 = 300.000 → Anexo I, 2ª faixa: (300.000 × 7,3% − 5.940) ÷ 300.000 = 5,32%. 30.000 × 5,32% = 1.596,00.

- `let(:entrada) { quatro_meses.merge(anexo: :fator_r, folha12: 3_000_000) }`: Folha de R$ 30.000,00 nos 4 meses: 30.000 ÷ 100.000 = 30% → Anexo III, 2ª faixa: (300.000 × 11,2% − 9.360) ÷ 300.000 = 8,08%; 30.000 × 8,08% = 2.424,00.

- `let(:entrada) do`: A exportação também é anualizada, separada (Res. CGSN 140/2018, art. 23): 40.000 ÷ 4 × 12 = 120.000.

- `let(:entrada) { { periodo: "2026-03", anexo: 1, inicio: "2025-08", rbt12: 10_000_000, rece`: 7 meses (agosto de 2025 a fevereiro de 2026): 100.000 ÷ 7 × 12 = 171.428,571... → 1ª faixa.

- `let(:entrada) { primeiro_mes.merge(receita_mes: 50_000_000) }`: 1º mês com R$ 500.000,00: RBT12 = 6.000.000 → última faixa (Res. CGSN 140/2018, art. 22, § 5º). Federais: (6.000.000 × 19% − 378.000) ÷ 6.000.000 = 12,7%; ICMS pela 5ª faixa: (6.000.000 × 14,3% − 87.300) ÷ 6.000.000 × 33,5% = 4,303075%. 500.000 × 17,003075% = 85.015,375.

## `test/isencao_e_valor_fixo_test.rb`

- `describe "isenção, redução e valor fixo" do`: Isenção e redução de ICMS e ISS (Res. CGSN 140/2018, art. 35), ICMS e ISS em valor fixo (art. 33) e a atividade com IPI e ISS (LC 123/2006, art. 18, § 4º, VI). Valores fictícios, RBT12 de R$ 500.000,00 (3ª faixa). As contas esperadas foram feitas à parte, com frações: Anexo I: 6,728% × 33,5% de ICMS; Anexo II: 8,0% e 32% de ICMS; Anexo III: 9,972% × 32,5% de ISS.

- `it "usa o Anexo II sem o ICMS e com o ISS do Anexo III" do`: Anexo II sem o ICMS (8% − 2,56%) + o ISS do Anexo III (3,2409%) = 8,15594%.

- `it "tira o percentual do ISS e soma o valor fixo ao DAS" do`: RBT12 de R$ 200.000,00 (2ª faixa), sem o ISS: R$ 886,72; mais R$ 400,00 de ISS fixo.

## `test/limite_da_exportacao_test.rb`

- `describe SimplesNacional::LimiteDaExportacao do`: O limite extra da exportação (LC 123/2006, art. 3º, §§ 14 e 15; Res. CGSN 140/2018, art. 24, § 8º). R$ 200.000,00 de exportação em outubro, com RBT12 de exportação de R$ 4.700.000,00. Contas feitas à parte, com frações: sem limite, 7,18809% (6ª faixa do Anexo I sem Cofins, PIS/Pasep e locais); metade acima do limite, pela 6ª faixa com R$ 4.800.000,00.

- `it "usa a receita desde o início e o limite proporcional em 2026" do`: Início em julho: limite de R$ 2.400.000,00; desde o início, R$ 2.500.000,00 de exportação.

## `test/limite_test.rb`

- `describe SimplesNacional::Limite do`: Receita acima do limite de R$ 4.800.000,00 (LC 123/2006, art. 3º, II, §§ 9º, 9º-A, 10 e 12; art. 18, §§ 16 e 16-A; Res. CGSN 140/2018, art. 24, II). Valores fictícios, conferidos com uma implementação independente em Python. Anexo III, RBT12 de 4.700.000 (6ª faixa): federais = (4.700.000 × 33% − 648.000) ÷ 4.700.000 = 19,2128%; acima do limite (art. 24, II, a): (4.800.000 × 33% − 648.000) ÷ 4.800.000 = 19,5%. Receita do ano de 4.600.000 antes do mês: passou do sublimite em mais de 20% (4.320.000), então o ISS já está fora do DAS.

- `it "usa a alíquota da 6ª faixa com R$ 4.800.000,00 na parte acima" do`: 4.600.000 + 400.000 = 5.000.000: metade do mês acima do limite. 400.000 × (½ × 19,2128% + ½ × 19,5%) = 77.425,53.

- `it "calcula e avisa a exclusão a partir do mês seguinte" do`: 5.900.000 > 5.760.000. 200.000 × 19,2128% + 1.100.000 × 19,5% = 252.925,53.

- `let(:entrada) { { periodo: "2026-12", anexo: 1, rbt12: 530_000_000, receita_ano: 500_000_0`: Revenda: (4.800.000 × 19% − 378.000) ÷ 4.800.000 = 11,125% em toda a receita do mês.

- `let(:entrada) do`: Sem percentual maior (art. 24 na redação da Res. CGSN 190/2026): RBT12 de 4.700.000 no Anexo III de 2027: (4.700.000 × 32,9% − 648.000) ÷ 4.700.000 = 19,1128%; 400.000 × 19,1128% = 76.451,06.

## `test/mei_test.rb`

- `describe SimplesNacional::Mei do`: DAS do MEI (LC 123/2006, art. 18-A; Res. CGSN 140/2018, arts. 100, 101 e 115). Salário mínimo de 2026: R$ 1.621,00 (Decreto 12.797/2025). Valores fictícios.

- `it "usa o limite proporcional no ano de início e estima a diferença sobre o excesso" do`: Início em abril: R$ 6.750,00 × 9 = R$ 60.750,00. Excesso de R$ 4.250,00 × 4% (1ª faixa do Anexo I).

- `it "usa o anexo da indústria do ano" do`: A partir de 2027, a indústria usa o Anexo I (4% na 1ª faixa).

- `assert_equal [135, 0], [resultado.atraso.multa, resultado.atraso.juros]`: 1,65% de R$ 82,05

## `test/reparticao_test.rb`

- `describe SimplesNacional::Reparticao do`: Contas feitas à mão com os percentuais de repartição dos Anexos da LC 123/2006 e a Resolução CGSN 140/2018, art. 21, III. Receitas fictícias.

- `def percentuais(anexo, rbt12)`: Percentuais de um anexo para uma RBT12 (em centavos), pelo mesmo caminho do cálculo.

- `resultado = percentuais(3, 50_000_000)`: Anexo III, 3ª faixa, RBT12 de R$ 500.000,00: alíquota efetiva de 9,972%.

- `it "usa a repartição da nota do anexo na 5ª faixa" do`: Anexo III, 5ª faixa, RBT12 de R$ 3.600.000,00: (3.600.000 × 21% − 125.640) ÷ 3.600.000 = 17,51%. O ISS daria 17,51% × 33,5% = 5,86585%; pela nota do anexo, fica 5% e cada federal leva (17,51% − 5%) × o percentual da nota: IRPJ 6,02%.

- `it "não mexe no ISS que fica abaixo de 5%" do`: Anexo V, 5ª faixa, no limite: (3.600.000 × 23% − 62.100) ÷ 3.600.000 = 21,275%; × 23,5% = 4,9996%.

- `it "calcula o ICMS com a 5ª faixa e soma aos federais" do`: Anexo I, RBT12 de R$ 4.000.000,00. Federais: (4.000.000 × 19% − 378.000) ÷ 4.000.000 = 9,55%. ICMS pela 5ª faixa: (4.000.000 × 14,3% − 87.300) ÷ 4.000.000 = 12,1175%; × 33,5%.

- `it "aplica o teto do ISS com os pesos da própria faixa" do`: Anexo III, RBT12 de R$ 4.800.000,00. Federais: (4.800.000 × 33% − 648.000) ÷ 4.800.000 = 19,5%. ISS pela 5ª faixa: (4.800.000 × 21% − 125.640) ÷ 4.800.000 = 18,3825%; × 33,5% = 6,1581375%. Fica 5%, e os federais dividem 19,5% + 6,1581375% − 5% pelos percentuais da 6ª faixa.

## `test/segregacao_test.rb`

- `describe "segregação de receitas" do`: Segregação de receitas: LC 123/2006, art. 18, §§ 4º e 4º-A; Res. CGSN 140/2018, arts. 23 e 25. Valores fictícios. Os esperados foram conferidos com uma implementação independente em Python; as contas estão nos comentários (RBT12 de R$ 500.000,00 = 3ª faixa). Anexo I: (500.000 × 9,5% − 13.860) ÷ 500.000 = 6,728%. Anexo III: 9,972%.

- `it "calcula cada receita no seu anexo e soma" do`: 30.000 × 6,728% = 2.018,40; 10.000 × 9,972% = 997,20.

- `it "tira o ICMS da conta e explica o motivo" do`: ICMS do Anexo I, 3ª faixa: 33,5%. 6,728% × 66,5% = 4,47412%; 30.000 × 4,47412% = 1.342,24.

- `it "tira a Cofins e o PIS/Pasep" do`: Cofins 12,74% + PIS/Pasep 2,76% = 15,5%: 6,728% × 84,5% × 30.000 = 1.705,55.

- `it "tira os tributos dos dois" do`: Sem ICMS, Cofins e PIS/Pasep: 6,728% × (100% − 33,5% − 15,5%) × 30.000 = 1.029,38.

- `it "tira o ISS" do`: ISS do Anexo III, 3ª faixa: 32,5%. 9,972% × 67,5% × 10.000 = 673,11.

- `it "mantém nos federais a diferença do teto" do`: Anexo IV, 5ª faixa: (3.500.000 × 22% − 183.780) ÷ 3.500.000 = 16,7491%; ISS 40% = 6,6997%, acima de 5%: fica 5% e os federais ficam com 11,7491% (Res. CGSN 140/2018, art. 21, III, a). Retido o ISS, sobra 11,7491% × 100.000 = 11.749,14.

- `it "usa a RBT12 da exportação e tira os tributos da exportação" do`: A RBT12 da exportação (200.000) é separada (art. 23): Anexo III, 2ª faixa: (200.000 × 11,2% − 9.360) ÷ 200.000 = 6,52%. Sem Cofins 14,05%, PIS/Pasep 3,05% e ISS 32%: 6,52% × 50,9% × 10.000 = 331,87.

- `it "soma a exportação na RBT12 do Fator R" do`: Fator R = 140.000 ÷ (400.000 + 100.000) = 28% (art. 26, II: mercado interno e exportação) → Anexo III, 3ª faixa com a RBT12 interna: (400.000 × 13,5% − 17.640) ÷ 400.000 = 9,09%.

- `it "troca o ISS pelo ICMS do Anexo I" do`: Anexo III sem ISS (6,7311%) mais o ICMS do Anexo I na mesma faixa (6,728% × 33,5% = 2,25388%): 8,98498% × 10.000 = 898,50.

## `test/sublimite_test.rb`

- `describe SimplesNacional::Sublimite do`: Sublimite do ICMS e do ISS em 2026 (R$ 3.600.000,00 em todas as UFs, Portaria CGSN 54/2025; em 2025, Portaria CGSN 49/2024). Regras: LC 123/2006, arts. 3º, 13-A, 18, 19 e 20; Res. CGSN 140/2018, arts. 9º, 12, 21, 22 e 24. Valores fictícios, contas feitas à mão nos comentários.

- `subject { calcular(periodo: "2026-01", rbt12: 400_000_000, receita_mes: 40_000_000) }`: A receita do ano antes de janeiro é zero. Federais: (4.000.000 × 19% − 378.000) ÷ 4.000.000 = 9,55%; ICMS pela 5ª faixa: (4.000.000 × 14,3% − 87.300) ÷ 4.000.000 × 33,5% = 4,0593625%. 400.000 × 13,6093625% = 54.437,45.

- `subject do`: Outubro: 3.300.000 até setembro + 400.000 = 3.700.000, 100.000 acima de 3.600.000 → 1/4 da receita do mês usa o ICMS do art. 24, I: (3.600.000 × 14,3% − 87.300) ÷ 3.600.000 × 33,5% = 3,978125%. Os outros 3/4 seguem a 6ª faixa (RBT12 de 3.900.000): federais 363.000 ÷ 3.900.000 e ICMS 470.400 ÷ 3.900.000 × 33,5%.

- `subject do`: Cada imposto usa o percentual do art. 24 do seu anexo: ICMS do Anexo I 3,978125%; ISS do Anexo III 5,86585%, que fica limitado a 5%.

- `subject { calcular(periodo: "2026-10", rbt12: 420_000_000, receita_mes: 60_000_000, receit`: 3.800.000 até setembro + 600.000 = 4.400.000: acima de 4.320.000 (20% a mais), então o ICMS sai do DAS no mês seguinte. Neste mês, toda a receita usa o ICMS do art. 24: 3,978125%. Federais da 6ª faixa (RBT12 de 4.200.000): (798.000 − 378.000) ÷ 4.200.000 = 10%. 600.000 × 13,978125% = 83.868,75.

- `subject do`: Anexo III: (3.600.000 × 21% − 125.640) ÷ 3.600.000 × 33,5% = 5,86585%, acima do teto de 5%.

- `subject do`: 4.400.000 até setembro > 4.320.000: o ISS já saiu do DAS. Anexo III, 6ª faixa, só federais: (4.500.000 × 33% − 648.000) ÷ 4.500.000 = 18,6%; 100.000 × 18,6% = 18.600,00.

- `subject do`: Anexo I, 5ª faixa, ICMS fora do DAS: (3.000.000 × 14,3% − 87.300) ÷ 3.000.000 = 11,39%, sem os 33,5% do ICMS: 7,57435%. 100.000 × 7,57435% = 7.574,35.

- `let(:inicio) { { periodo: "2026-08", inicio: "2026-06" } }`: Início em junho de 2026: sublimite de 3.600.000 ÷ 12 × 7 = 2.100.000; limite de 4.800.000 ÷ 12 × 7 = 2.800.000. Junho e julho somaram a receita informada em rbt12, que é também a receita do ano.

- `resultado = calcular(**inicio, rbt12: 200_000_000, receita_mes: 20_000_000)`: 2.000.000 + 200.000 = 2.200.000: 100.000 acima de 2.100.000, metade da receita do mês.

- `resultado = calcular(**inicio, rbt12: 200_000_000, receita_mes: 60_000_000)`: 2.000.000 + 600.000 = 2.600.000 > 2.520.000. RBT12 anualizada: 2.000.000 ÷ 2 × 12 = 12.000.000 → última faixa, federais: (12.000.000 × 19% − 378.000) ÷ 12.000.000 = 15,85%; 600.000 × 15,85% = 95.100,00.

- `assert_match(/passa de R\$ 3\.360\.000,00 \(o limite proporcional do ano de início mais 20`: 3.000.000 + 400.000 = 3.400.000 > 2.800.000 × 1,2 = 3.360.000 (LC 123/2006, art. 3º, §§ 10 e 12).

- `resultado = calcular(**inicio, rbt12: 250_000_000, receita_mes: 40_000_000)`: 2.500.000 + 400.000 = 2.900.000: acima de 2.800.000, mas abaixo de 3.360.000.

- `let(:inicio) { { periodo: "2026-03", inicio: "2025-07", rbt12: 260_000_000, receita_mes: 3`: Início em julho de 2025: em 2025, sublimite de 1.800.000 e limite de 2.400.000 (6 meses).

- `assert_match(/A receita de 2025 não pode ser menor que a parte dela dentro da RBT12 \(R\$ `: Janeiro: a RBT12 é toda de 2025.

## `test/tabelas_test.rb`

- `let(:reparticao) { { "IRPJ" => "60.00", "ICMS" => "40.00" } }`: Um anexo válido no formato do YAML, para montar arquivos de teste.

- `{ "ate" => ate, "aliquota" => "4.00", "deduzir" => "0.00", "reparticao" => reparticao.dup `: dup: o mesmo Hash repetido vira um alias no YAML, que o safe_load recusa.

- `lista.last["reparticao"] = { "IRPJ" => "100.00" }`: Na 6ª faixa não entra ICMS nem ISS.

- `def ler(conteudo)`: Grava o conteúdo num YAML temporário e lê com a biblioteca.

- `def efetiva(faixa, rbt12) = ((rbt12 * faixa.aliquota) - faixa.deduzir) / rbt12`: Alíquota efetiva (art. 18, § 1º-A): (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12.

- `{`: 2026: LC 123/2006 na redação da LC 155/2016. 2027 e 2028: Anexos XVIII a XXII da LC 214/2025.

- `it "não deixa a alíquota efetiva saltar nas bordas entre as faixas 1 a 5" do`: Conferência da digitação que não depende de copiar a tabela de novo: nas bordas entre as faixas 1 a 5, a parcela a deduzir faz a alíquota efetiva ser a mesma dos dois lados. Da 5ª para a 6ª faixa a própria lei não segue essa regra.

- `assert_equal Rational(73, 1000), anexos[1].faixas[1].aliquota`: Anexo I, 2ª faixa: 7,30%.

- `assert_equal Rational(34, 100), anexos[1].faixas.first.reparticao["ICMS"]`: Anexo I, 1ª faixa: ICMS de 34,00%.

## `test/test_helper.rb`

- `require "simplecov"`: A cobertura precisa começar antes de carregar a biblioteca, senão o SimpleCov não vê as linhas que rodam no require.

- `minimum_coverage 100`: Toda linha de lib/ e api/ precisa ser executada por algum teste.

- `def carregar_api(nome)`: Cada arquivo de api/ define um Handler no topo (é o que o deploy/cloudrun/servidor.rb procura). Para dois deles conviverem nos testes, cada um é carregado dentro de um módulo próprio: API = carregar_api("calcular")  →  API::Handler, API::CalcularApi Cada arquivo é carregado uma vez só: carregar de novo zera a cobertura dele.

## `web/e2e/pagina.spec.ts`

- `const fixture = (nome) => JSON.parse(fs.readFileSync(new URL(`fixtures/${nome}`, import.me`: A API é simulada com respostas reais guardadas em e2e/fixtures/ (o teste test/fixtures_da_pagina_test.rb confere que elas continuam iguais às da API).

- `const CNPJ = fixture("cnpj.json");`: Empresa fictícia; test/api_cnpj_test.rb confere que é a resposta atual de api/cnpj.rb.

- `function respostaPara(parametros) {`: A resposta guardada que combina com o que a página pediu.

- `async function simularApi(page, resposta = { status: 200 }) {`: Guarda os parâmetros de cada chamada, para conferir o que a página mandou.

- `async function escolherMes(page, periodo) {`: O mês e o ano ficam em duas listas: "2026-03" escolhe março e 2026.

- `async function preencher(`: Uma receita só: o caso mais comum.

- `async function problemasGraves(page) {`: Verificação automática de acessibilidade com o axe (regras WCAG 2.1 A e AA). Falha só com problemas "serious" ou "critical" e lista cada um com o elemento afetado.

- `const tabela = page.getByRole("table", { name: "Divisão do DAS entre os tributos" });`: A divisão entre os tributos, numa tabela com cabeçalho de linha e de coluna.

- `await expect(page.getByRole("heading", { name: "DAS de cada receita" })).toHaveCount(0);`: Uma receita só: sem a tabela das receitas e sem o "fora do DAS".

- `expect(Object.fromEntries(chamadas[0])).toEqual({`: A página converte o que foi digitado para o formato da API.

- `await page.getByLabel("Tipo da receita 2").selectOption("servicos_3");`: Com duas receitas, cada campo ganha o número da linha, e aparece a soma do mês.

- `await page.getByRole("button", { name: "Remover a receita 2" }).click();`: Remover a 2ª volta para uma receita só, sem número nos campos.

- `await escolherMes(page, "2027-03");`: Em 2027 o monofásico muda de nome e aparece o IPI mantido.

- `await tipo.selectOption("locacao");`: A locação não tem situações especiais; a dica explica o tipo.

- `await escolherMes(page, "2026-12");`: Trocar o mês de apuração para um que deixa o início fora da lista volta para "12 meses ou mais".

- `await calcular(page);`: Um mês em branco: a página aponta o mês, sem chamar a API.

- `await expect(page.getByLabel("Salários dos empregados")).toHaveCount(0);`: Os campos da CPP só aparecem com uma receita do Anexo IV.

- `await expect(page.getByLabel("Receita bruta de 2026 até o mês anterior")).toBeVisible();`: A receita pode passar do sublimite: os campos opcionais abrem sozinhos.

- `await expect(campo).toBeFocused();`: O foco vai para o campo com problema, e o leitor de tela lê a mensagem.

- `await page.getByLabel("Valor no mês", { exact: true }).fill("41000");`: Só formatar ("41000" → "41.000,00") não conta como mudança; mudar o valor conta.

- `await page.route("**/api/calcular?*", async (route) => {`: A API demora; a pessoa muda a receita antes da resposta chegar.

- `await page.addInitScript(() => {`: window.print abriria a janela de impressão: aqui só conta as chamadas.

- `const memoria = page.locator(".memoria");`: Na tela a memória fica escondida; na impressão, só ela aparece.

- `const ano = page.getByLabel("Ano de apuração");`: Falta o ano: o foco vai para ele, com a mensagem; o mês escolhido não fica marcado.

- `await ano.selectOption("2026");`: Com os dois, o resto do formulário passa a seguir o mês escolhido.

- `await expect(page.getByLabel("Tipo da receita", { exact: true })).toHaveCount(0);`: O MEI paga valores fixos: sem receitas do mês, meses anteriores ou fora do DAS.

- `await page.emulateMedia({ media: "print" });`: A memória de cálculo também é a do MEI.

- `await page.locator("summary", { hasText: "Situações especiais 1" }).click();`: O percentual aparece embaixo da caixa marcada; a isenção desmarca a redução (e o contrário).

- `await page.getByText("Tributos pagos fora do DAS").click();`: Cada tributo de fora do DAS é um grupo, com nomes curtos nos campos.

- `await expect(page.getByLabel("ISS por mês")).toBeFocused();`: O valor fixo vem antes das receitas: o foco vai para ele primeiro.

- `await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");`: Escuro por padrão, como no portfólio.

- `await page.addInitScript((escolhido) => localStorage.setItem("theme", escolhido), tema);`: O tema é o do botão (salvo no localStorage), como no portfólio, e não o do sistema.

- `await calcular(page);`: Com os erros dos campos.

- `await preencher(page, { tipo: "revenda", valor: "30.000" });`: Com duas receitas, situações marcadas, mês a mês e os opcionais abertos.

- `await page.getByLabel("Somados", { exact: true }).check();`: Com o resultado (várias receitas) e o passo a passo abertos, e desatualizado.

- `await page.getByRole("button", { name: "Usar um exemplo" }).click();`: Com o "fora do DAS" no resultado.

- `await consultarCnpj(page, "11.222.333/0001-81");`: Com a consulta de CNPJ aberta e respondida.

- `await page.getByLabel("MEI", { exact: true }).check();`: E com o MEI: o formulário, o atraso aberto e o resultado.

- `await page.getByRole("button", { name: "Remover a receita 2" }).click();`: E com o "fora do DAS" (Anexo IV).

- `const problemas = await page.locator(".grupo-fora .grade").evaluateAll((grades) =>`: Em cada grupo, as caixas da mesma linha começam na mesma altura, e o "%" fica dentro da borda da caixa.

- `const texto = document.createRange();`: A posição do texto "%" (e não da caixa do span, que inclui o espaço interno).

## `web/e2e/visual.spec.ts`

- `const fixture = (nome) => JSON.parse(fs.readFileSync(new URL(`fixtures/${nome}`, import.me`: Testes visuais: comparam a página com as imagens em e2e/visual.spec.js-snapshots/. As imagens dependem do sistema e do navegador, então são geradas na CI (Linux) pelo workflow visual-update.yml. Mudou o visual de propósito? Rode o workflow no PR e confira as imagens.

- `async function abrir(page, tema, resposta) {`: Abre a página no tema pedido, com a data fixa (a memória de cálculo mostra o dia) e a fonte já carregada: com font-display: optional, a 1ª visita pode desenhar a fonte reserva.

- `async function foraDoDasAberto(page) {`: Os campos de fora do DAS abertos, com todos os grupos (2027, Anexo IV e regime regular).

## `web/eslint.config.js`

- `"no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]", argsIgnorePattern: "^[A-Z_]" }`: Componentes (nomes com maiúscula) usados só no JSX contam como usados, inclusive quando chegam como parâmetro, ex.: { as: Tag }.

## `web/playwright.config.ts`

- `export default defineConfig({`: Testes no navegador de verdade (Chromium), contra o build de produção da página. Rode "npm run build" antes: o servidor abaixo só serve a pasta dist.

- `reporter: process.env.CI ? [["github"], ["list"]] : "list",`: Na CI: falhas viram anotações no GitHub, com arquivo e linha.

## `web/index.html`

- As fontes começam a baixar junto com o HTML (`preload`). Com o `font-display: optional` do `estilo.css`, a página não troca de fonte depois de aparecer: a troca empurrava a calculadora para baixo (CLS de 0,103 no Lighthouse da CI).
- O tema salvo (claro ou escuro) é aplicado antes de pintar a página pelo `public/theme.js`.
- O `canonical` aponta para o endereço principal (o do Cloud Run), e as meta tags de Open Graph dão a prévia do link no WhatsApp, Slack e LinkedIn.
- No build, o marcador `<!--app-->` vira o HTML da página (`scripts/prerender.ts`).

## `web/public/theme.js`

- `(function () {`: Aplica o tema salvo antes de a página aparecer, para não "piscar" no tema errado. Mesmo padrão do portfólio: escuro por padrão, claro se a pessoa escolheu. Fica num arquivo, e não dentro do HTML, porque a Content-Security- Policy (deploy/cloudrun/cabecalhos.json) só deixa rodar scripts do próprio site.

- `}`: Navegação privada pode bloquear o localStorage; seguimos com o tema escuro.

## `web/scripts/lighthouse-summary.ts`

- `import fs from "node:fs";`: Mostra as notas do Lighthouse como anotações no GitHub (aparecem no PR). Lê o resumo gerado pelo `lhci autorun` em lighthouse-report/manifest.json e, do relatório completo da execução representativa, lista as auditorias que não tiraram nota máxima (é por elas que se chega aos 100).

- `const scoredModes = new Set(["binary", "numeric", "metricSavings"]);`: Auditorias informativas ("manual", "notApplicable"...) não contam para a nota.

- `const blocking = report.audits["render-blocking-resources"]?.details?.items ?? [];`: Detalhes que explicam o tempo de carregamento: o que bloqueia a primeira pintura, qual é o maior elemento da tela (LCP) e quanto pesa cada arquivo.

- `const shifts = report.audits["layout-shifts"]?.details?.items ?? [];`: O que se mexeu na tela durante o carregamento (CLS) e por quê (fonte, imagem sem tamanho, conteúdo inserido...). Sem isso, um CLS ruim na CI é difícil de reproduzir.

## `web/scripts/prerender.ts`

- `import fs from "node:fs";`: Último passo do "npm run build": troca o marcador <!--app--> do dist/index.html pelo HTML da página, gerado pelo React (src/prerender.tsx, compilado em dist-ssr/).

Por quê: sem isso, o formulário só aparece depois que o JavaScript carrega e empurra o resto da página para baixo (o Lighthouse mede isso como "layout shift"). Com o HTML pronto, a página aparece inteira de uma vez e o React só liga os eventos.

- `fs.rmSync(new URL("../dist-ssr", import.meta.url), { recursive: true, force: true });`: A versão para Node só serve para gerar o HTML: não vai para o site.

## `web/src/Anteriores.tsx`

- `export default function Anteriores(props) {`: Os meses antes do mês de apuração: as somas (RBT12, folha) ou o mês a mês, e os campos opcionais do sublimite.

- `function MesAMes({ valores, erros, aoMudar, resumo }) {`: Uma linha por mês, com a receita (e a exportação e a folha, quando fazem diferença). A soma aparece embaixo enquanto a pessoa digita.

## `web/src/App.tsx`

- `export default function App() {`: A página inteira, no mesmo padrão visual do portfólio: cabeçalho fixo com a marca e o botão de tema, abertura (hero), seções com título grande e rodapé com o lema. No build ela vira HTML pronto (scripts/prerender.ts), e o React só assume os eventos no navegador: o texto aparece antes do JavaScript e nada pula de lugar.

- `function Cabecalho() {`: Cabeçalho fixo, como o do portfólio: a marca leva ao portfólio, o menu leva às partes desta página (só no computador) e os botões ficam à direita.

- `function Secao({ id, titulo, descricao, children }) {`: Seção com título grande e descrição, como as do portfólio (Section.tsx).

- `function Aviso() {`: O que a calculadora faz e o que ela não faz. Ela faz a mesma apuração do PGDAS-D para os casos mais comuns, mas quem gera a guia é o PGDAS-D (ou o PGMEI), e os casos da lista de baixo pedem um contador.

## `web/src/Calculadora.tsx`

- `const EXEMPLO_DO_MEI = {`: Um MEI fictício de comércio, para o botão "Usar um exemplo" quando o MEI está escolhido.

- `const FECHADAS = { sublimite: false, fora: false, fixo: false, pagamento: false };`: As partes que abrem e fecham. Com erro num campo de dentro, a parte abre sozinha.

- `export default function Calculadora({ consulta }) {`: O formulário e, ao lado (abaixo, no celular), o resultado. Embaixo do formulário vai a consulta de CNPJ (consulta), e a conta passo a passo ocupa a largura toda. A memória de cálculo só aparece na impressão (e no PDF). A posição de cada parte fica no estilo.css.

- `const [desatualizado, setDesatualizado] = useState(false);`: O resultado na tela foi calculado com outros valores: a pessoa mudou um campo depois.

- `const [tentativasComErro, setTentativasComErro] = useState(0);`: Aumenta a cada tentativa com erro, para o efeito abaixo levar o foco ao primeiro campo.

- `const pedido = useRef(0);`: Número do último pedido à API: uma resposta atrasada de um pedido antigo é ignorada.

- `const mudancas = useRef(0);`: Quantas vezes os campos mudaram: se a pessoa mexer enquanto a API responde, o resultado que chega já foi calculado com os valores antigos e nasce desatualizado.

- `useEffect(() => {`: Leva o foco para o resultado: quem usa leitor de tela ouve o DAS logo depois de calcular, e no celular a página rola até ele.

- `useEffect(() => {`: Com erro, o foco vai para o primeiro campo com problema (o leitor de tela lê a mensagem).

- `function mudar(mudanca, como = {}) {`: mudanca: os campos novos. como.formatacao: só mudou o jeito de mostrar ("500000" virou "500.000,00"), então o resultado na tela continua valendo.

- `if ("mes_apuracao" in mudanca || "ano_apuracao" in mudanca)`: O mês e o ano ficam em dois campos; o período só existe com os dois escolhidos.

- `if (!mesesDeInicio(novos.periodo).includes(novos.inicio)) novos.inicio = "";`: Trocou o mês de apuração e o início escolhido ficou fora da lista: volta para "já tinha".

- `if (!podePassarDoSublimite(valores) && podePassarDoSublimite(novos)) abrir("sublimite");`: Os valores acabaram de passar do sublimite: abre os campos opcionais dele.

- `if (estePedido !== pedido.current) return;`: Enquanto esperava, a pessoa limpou o formulário ou pediu outro cálculo.

- `if (resultado?.fora_do_das?.some((estimativa) => estimativa.falta)) abrir("fora");`: Falta dado para estimar algo fora do DAS: abre a parte desses campos.

- `function ComoFunciona({ carregando, mei }) {`: A guia "em branco" antes do primeiro cálculo (e enquanto a API responde): diz onde o resultado vai aparecer e resume a conta.

## `web/src/CamposDoMei.tsx`

- `export default function CamposDoMei({ valores, erros, aoMudar }) {`: Os campos do MEI: a atividade (diz se paga ICMS, ISS ou os dois), o transportador de cargas, o início no próprio ano (o limite fica proporcional), a receita do ano (para conferir o limite) e o salário mínimo quando o decreto do ano ainda não está na calculadora.

## `web/src/CamposDeValorFixo.tsx` e `web/src/CampoDePagamento.tsx`

- `export function CamposDeValorFixo({ valores, erros, aoMudar, aberto, aoAlternar }) {`: ICMS ou ISS em valor fixo: o estado ou o município pode cobrar um valor por mês das ME com receita de até R$ 360.000,00 no ano anterior (LC 123/2006, art. 18, §§ 18 e 18-A; Res. CGSN 140/2018, art. 33). Com o valor informado, o imposto sai do percentual e o valor entra no DAS.

- `export function CampoDePagamento({ valores, erros, aoMudar, aberto, aoAlternar }) {`: A data do pagamento, para a multa e os juros do DAS pago depois do vencimento (Lei 9.430/1996, art. 61; Res. CGSN 140/2018, art. 40).

## `web/src/CamposForaDoDas.tsx`

- `const ROTULOS = {`: Os nomes que aparecem na tela. Cada grupo é um fieldset com o nome do tributo na legenda, então o campo pode ter um nome curto (o leitor de tela lê a legenda junto). Os nomes completos, para a memória de cálculo, ficam em ROTULOS_DE_FORA (formulario.js).

- `export default function CamposForaDoDas({ valores, erros, resumo, aoMudar, aberto, aoAlter`: Dados opcionais para estimar o que é pago fora do DAS. A calculadora só usa o que fizer sentido para o resultado (e diz no resultado quando falta algum).

- `function Grupo({ titulo, dica, children }) {`: Um tributo: legenda, explicação e os campos lado a lado quando cabem.

## `web/src/ConsultaCnpj.tsx`

- `export default function ConsultaCnpj() {`: Consulta opcional: mostra a empresa, o CNAE principal e a situação no Simples. Não muda a conta; serve para ajudar a escolher o anexo.

- `autoCapitalize="characters"`: O CNPJ novo pode ter letras (Receita Federal, desde julho de 2026), por isso o teclado é o de texto, em maiúsculas e sem corretor ortográfico.

## `web/src/MemoriaDeCalculo.tsx`

- `export default function MemoriaDeCalculo({ resultado, entradas }) {`: A memória de cálculo: só aparece na impressão (o navegador salva em PDF pelo mesmo botão). Junta o que a pessoa informou, o resultado e a conta inteira, com a base legal, para guardar junto com a guia ou levar ao contador. A tela usa os componentes do resultado; aqui tudo fica aberto e em ordem, sem botões.

- `function ValoresDoMei({ resultado }) {`: Os valores fixos do DAS do MEI.

- `function ReceitasInformadas({ atividades }) {`: As receitas do mês como foram informadas (o nome do tipo e as situações vêm da API).

- `function MesAMes({ entradas }) {`: O mês a mês informado, uma linha por mês (exportação e folha só quando fazem diferença).

## `web/src/Receitas.tsx`

- `export default function Receitas({ receitas, ano, erros, aoMudar }) {`: As receitas do mês, uma por atividade (a segregação do PGDAS-D). Quem tem uma atividade só preenche uma linha; "Adicionar outra receita" abre mais uma.

- `const [aberto, setAberto] = useState(marcadas.length > 0);`: A parte das situações abre sozinha quando já tem alguma marcada (o exemplo, por exemplo).

## `web/src/Resultado.tsx`, `Atraso.tsx`, `Tributos.tsx`, `ContaPassoAPasso.tsx` e `passos.ts`

- `export default function Resultado({ resultado, refTitulo, desatualizado }) {`: O resultado com cara de guia: o DAS em destaque, um "picote" e, embaixo, o resumo, as receitas, a divisão entre os tributos e o que fica fora do DAS. A conta passo a passo fica em ContaPassoAPasso, em largura total, para não esticar só esta coluna quando abre.

- `function Receitas({ atividades }) {`: Uma linha por receita: o nome e o DAS dela; embaixo, a receita, o anexo, a faixa e o percentual. Lista, e não tabela, para caber no celular. As situações especiais de cada uma ficam na conta passo a passo ("O que esta receita não paga no DAS").

- `export function Atraso({ atraso, das }) {`: O DAS pago depois do vencimento: multa, juros e o total a pagar (também no MEI).

- `export function Tributos({ tributos, rodape, legenda = "Divisão do DAS entre os tributos" `: A divisão do DAS: quanto vai para cada tributo. O percentual é sobre a receita do mês. rodape: [rótulo, percentual, valor] da última linha.

- `function ForaDoDas({ resultado }) {`: O que é pago à parte, com a estimativa (ou o dado que falta) e o total do mês.

- `export function ContaPassoAPasso({ resultado }) {`: A conta explicada, agrupada (receitas anteriores, cada receita do mês, sublimite, fora do DAS, total): título e base legal à esquerda, a conta à direita. Fecha por padrão.

- `export function agrupar(passos) {`: [[grupo, [passos]], ...] na ordem em que vieram.

- `function Item({ rotulo, valor, largo }) {`: Um par rótulo e valor do resumo. largo: ocupa a linha toda (textos longos).

- `function Barra({ parte, total }) {`: Barra com a parte do tributo no DAS. É um SVG (a largura vai num atributo) porque a CSP da página não deixa usar style inline. O leitor de tela pula: o valor está na tabela.

## `web/src/ResultadoDoMei.tsx`

- `export default function ResultadoDoMei({ resultado, refTitulo, desatualizado }) {`: O resultado do MEI, no mesmo formato de guia do Simples: o DAS fixo em destaque, os valores de cada tributo, o limite do ano (com a receita informada) e o atraso. A conta explicada fica em ContaPassoAPasso, como no Simples.

## `web/src/api.ts`

- `const TEMPO_LIMITE = 15_000;`: Sem resposta em 15 s (rede ruim, função travada), a página desiste e mostra a mensagem de erro, em vez de deixar o botão em "Calculando…" para sempre.

- `export async function calcular(parametros) {`: Chama a função da API (api/calcular.rb). Devolve { resultado } ou { erro }, já com a mensagem para mostrar. A regra toda fica no Ruby: aqui só se monta a URL.

- `return { erro: ERRO_CALCULO };`: Sem internet, tempo limite, função fora do ar ou resposta que não é JSON.

- `export async function consultarCnpj(cnpj) {`: Consulta opcional de CNPJ (api/cnpj.rb). Devolve { empresa } ou { erro }.

## `web/src/api.test.ts`

- `function semResposta(t) {`: Simula uma função que nunca responde: o fetch só termina quando o sinal de tempo limite dispara. O AbortSignal.timeout de verdade levaria 15 s; aqui ele já vem disparado, e o teste confere que a página pediu 15 s.

## `web/src/atividades.ts`

- `const DO_ESTADO = ["isencao_icms", "reducao_icms"];`: Os tipos de receita do formulário (a segregação do PGDAS-D) e as situações de cada um. Os códigos são os da API (lib/simples_nacional/atividades.rb); os textos resumem onde a lei põe cada atividade (LC 123/2006, art. 18, §§ 4º, 4º-A, 5º-B a 5º-M, 20 e 20-A; Res. CGSN 140/2018, arts. 25 e 35), conferidos no Planalto e no site da Receita em 03/11/2026. São exemplos, não a lista completa: quem decide o anexo é a atividade descrita na lei.

Os nomes ficam curtos para caber na lista do celular; a dica embaixo do campo explica.

- `const DO_ESTADO = ["isencao_icms", "reducao_icms"];`: Isenção ou redução dada pelo estado (ICMS) ou pelo município (ISS) às ME e EPP.

- `export const REDUCOES = { reducao_icms: "ICMS", reducao_iss: "ISS" };`: As reduções pedem o percentual (as outras situações são só marcar).

- `export const EXCLUSIVAS = {`: Isenção e redução do mesmo imposto não andam juntas: marcar uma desmarca a outra.

- `export function opcao(codigo, ano) {`: Nome e explicação de cada situação. O monofásico muda de nome em 2027 (CBS e IBS).

- `export function opcoesDoTipo(tipo, ano) {`: As situações que valem para o tipo no ano (o IPI mantido só existe a partir de 2027).

- `export function marcarOpcao(opcoes, codigo, marcada) {`: Marca ou desmarca uma situação; marcar a isenção desmarca a redução do mesmo imposto (e o contrário).

## `web/src/atividades.test.ts`

- `const RUBY = fs.readFileSync(`: Os códigos do formulário precisam ser os mesmos da API (lib/simples_nacional/atividades.rb).

- `assert.deepEqual(TIPOS.map((tipo) => tipo.valor).toSorted(), daApi.toSorted());`: A ordem pode mudar (no formulário, o Fator R vem perto do Anexo III).

- `assert.deepEqual(marcarOpcao(["isencao_icms"], "reducao_iss", true), [`: Imposto diferente: as duas ficam.

## `web/src/campos/` (um componente por arquivo)

- `export function Etapa({ titulo, children, dica }) {`: Peças do formulário. Cada campo liga a dica e a mensagem de erro ao próprio campo (aria-describedby), para o leitor de tela ler as duas junto com o rótulo.

- `export function Etapa({ titulo, children, dica }) {`: Um grupo de campos (fieldset), com o título na legenda.

- `export function CampoReais({ nome, rotulo, dica, valor, erro, aoMudar, rotuloOculto }) {`: Valor em reais. Ao sair do campo, "500000" vira "500.000,00".

- `maxLength={20}`: "R$ 9.999.999,99" tem 15 caracteres: sobra espaço, e um texto enorme colado não chega à conta.

- `export function CampoPercentual({ nome, rotulo, dica, valor, erro, aoMudar, sufixo = "%" }`: Percentual (alíquota): "3,5" quer dizer 3,5%. sufixo: "" para número sem "%" (o FAP).

- `export function CampoLista({ nome, rotulo, dica, vazio, opcoes, grupos, valor, erro, aoMud`: Lista de opções. vazio: o texto da primeira opção, que não pode ser escolhida de volta. grupos: [{ rotulo, opcoes }] para separar por ano; senão, opcoes.

- `export function CampoMesEAno({ mes, ano, anos, dica, erro, aoMudar }) {`: O mês de apuração em duas listas lado a lado (mês e ano), para escolher sem rolar uma lista de 36 meses. Os dois rótulos ficam só para o leitor de tela ("Mês de apuração", "Ano de apuração"); na tela, a legenda do grupo já diz o que é.

- `export function CampoData({ nome, rotulo, dica, valor, erro, aoMudar }) {`: Data (o campo de data do navegador entrega "AAAA-MM-DD", o formato da API).

- `export function Caixa({ nome, rotulo, dica, marcada, aoMudar, children }) {`: Caixa de marcar, com a explicação embaixo. children: o que aparece embaixo quando faz sentido (o percentual da redução, por exemplo).

- `export function Alternar({ nome, titulo, opcoes, valor, aoMudar }) {`: Duas (ou mais) escolhas com cara de chave: botões de rádio, um ao lado do outro. titulo: o texto que aparece em cima (e que o leitor de tela lê como nome do grupo).

- `export function Revelar({ titulo, dica, selo, aberto, aoAlternar, className, children }) {`: Parte que abre e fecha (details), no padrão visual da página.

## `web/src/estilo.css`

- `@font-face {`: Fontes Geist (licença OFL em public/fontes/OFL.txt), só os caracteres latinos, que cobrem o português e os símbolos da conta (§, º, ×, ÷, −). Os arquivos são os do pacote @fontsource-variable. font-display: optional + o preload do index.html: a fonte chega antes da primeira pintura e o texto não muda de tamanho depois (sem deslocamento).

- `:root,`: Visual no padrão do portfólio (frontend/src/styles/tokens.css): tema escuro por padrão, com o roxo do Dracula e um toque de rubi; o claro reaproveita os mesmos nomes. O tema vem do atributo data-theme do <html> (public/theme.js e o botão). Os pares de texto e fundo passam no contraste AA (o axe confere nos testes); as bordas de campo (--campo-borda) têm pelo menos 3:1 com o fundo.

- `--seta: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 `: Seta das listas de opções (SVG em data:, permitido pela CSP em img-src).

- `box-sizing: border-box;`: Base, igual ao global.css do portfólio

- `scroll-padding-top: calc(var(--header-height) + 1rem);`: O cabeçalho fixo não cobre o título ao ir para uma parte da página pelo menu.

- `body::before {`: Fundo: grade fina que some em direção às bordas e um brilho roxo/rosa no topo. Só gradientes (sem imagens nem blur), leve de desenhar.

- `p a,`: Link no meio de um texto: sublinhado sempre, para não depender só da cor (o axe cobra).

- `main:focus {`: O <main> recebe foco pelo link "Pular para o conteúdo"; não precisa de contorno.

- `.cabecalho {`: Cabeçalho fixo, com fundo translúcido e desfoque (como o do portfólio depois de rolar).

- `@media (max-width: 420px) {`: Em telas bem estreitas sobra só a marca "pp" (o nome continua para o leitor de tela).

- `.menu {`: Menu em pílula, centralizado; só no computador (no celular a página é uma coluna).

- `.secao {`: Seções, como as do portfólio

- `.botao {`: Botões em pílula (Button.module.css do portfólio)

- `.layout {`: Grade da calculadora. No celular, uma coluna na ordem do HTML: formulário, resultado, passo a passo e consulta de CNPJ. A partir de 64rem (1024 px), formulário à esquerda e resultado à direita; passo a passo e consulta embaixo, em largura total: abrir uma parte não estica só uma das colunas. minmax(0, 1fr): conteúdo largo quebra em vez de alargar a página.

- `align-self: stretch;`: Estica até a altura do formulário, para a guia vazia acompanhar a rolagem.

- `.cartao.como {`: .cartao.como: mais específico que o position: relative do .cartao, que vem depois.

- `.cnpj .revelar-corpo {`: Consulta aberta: o campo à esquerda e os dados da empresa à direita.

- `.cartao {`: Cartões, como os do portfólio: fundo translúcido, borda fina e a borda em degradê da marca quando algo dentro dele recebe foco.

- `.revelar {`: Partes que abrem e fecham (sublimite, consulta de CNPJ, passo a passo): o mesmo desenho em todas. O título ocupa a linha toda, que é clicável, com a seta à direita.

- `.selo {`: Etiqueta "opcional", como as tags do portfólio.

- `.etapa {`: min-width: 0 porque o fieldset, por padrão, não encolhe menos que o conteúdo. A linha fica na legenda: borda no fieldset passaria por cima dela.

- `.mes-e-ano {`: Mês e ano de apuração: duas listas lado a lado, o mês mais largo.

- `input.data {`: Data do pagamento: o mesmo tamanho dos outros campos (o calendário segue o tema).

- `.sem-quebra {`: Nomes que não podem quebrar no hífen, como "PGDAS-D".

- `.reais {`: Campo em reais: o "R$" fica dentro da caixa, e o contorno de foco vai na caixa inteira.

- `.reais.percentual input {`: No percentual o "%" vem depois do número: o espaço fica do lado de dentro da borda.

- `.opcional {`: Campos do sublimite: uma parte que abre dentro do formulário.

- `@media (max-width: 30rem) {`: No celular, o "Calcular" ocupa a linha toda.

- `.como {`: Guia vazia, antes do primeiro cálculo: contorno tracejado, como um papel em branco.

- `.guia {`: Resultado com cara de guia: o valor em cima, um picote (linha tracejada com dois recortes nas bordas) e, embaixo, o resumo e a divisão. overflow: hidden corta a metade dos recortes que ficaria para fora do cartão.

- `.guia::before {`: Faixa da marca no alto da guia.

- `.das-valor {`: O número grande em degradê, como os números do portfólio.

- `.desatualizado .das-valor {`: Campos mudaram depois do cálculo: o valor fica apagado e aparece a nota.

- `.resumo {`: Resumo em linhas de rótulo e valor, como numa guia (também na consulta de CNPJ).

- `font-variant-numeric: tabular-nums;`: Números com a mesma largura: os valores ficam alinhados na coluna.

- `.tabela td {`: Valores em reais não quebram entre o "R$" e o número.

- `.linha-do-tempo {`: Conta passo a passo: linha do tempo numerada (é uma sequência). No celular, número à esquerda e o texto embaixo do título; a partir de 56rem, título e base legal numa coluna e a conta em outra, com no máximo ~70 caracteres por linha.

- `.linha-do-tempo li::after {`: A linha que liga um número ao próximo.

- `overflow-wrap: anywhere;`: Contas longas (com valores em reais) quebram em vez de passar da tela.

- `.grupo-de-passos h3 {`: Cada parte da conta (meses anteriores, cada receita, sublimite, fora do DAS, total).

- `.cnpj form {`: Consulta de CNPJ (opcional)

- `.aviso {`: "Antes de usar"

- `.so-leitor {`: Apoio: texto só para o leitor de tela (o rótulo de cada mês na tabela, "a receita 2" no botão Remover).

- `.grade {`: Campos lado a lado quando cabem (alíquotas, créditos, RAT e FAP). Cada campo usa as linhas da grade (subgrid): o rótulo, a caixa e o erro ficam alinhados com os do vizinho, mesmo quando um rótulo quebra em duas linhas.

- `.grupo-fora {`: Um grupo de campos de fora do DAS (ISS e ICMS, ICMS-ST, DIFAL...), com a legenda em cima.

- `.grupo-fora + .grupo-fora {`: Um respiro maior separa um tributo do outro. Sem borda: a legenda do fieldset fica em cima da borda e cortaria a linha.

- `.botao-texto {`: Botão com cara de link (Remover), para não competir com o Calcular.

- `.caixa {`: Caixas de marcar (situações especiais, IBS e CBS fora do DAS): a caixa à esquerda, o texto e a dica à direita. O input global tem largura 100%: aqui volta ao tamanho normal.

- `.caixa-extra {`: O que aparece embaixo da caixa marcada (o percentual da redução).

- `.receitas {`: Receitas do mês: uma linha (cartão) por atividade. Com uma só, sem cartão.

- `.mini {`: Situações especiais: menor e com borda tracejada, para ler como detalhe da receita.

- `.alternar {`: "Simples Nacional" ou "MEI", "Somados" ou "Mês a mês": botões de rádio com cara de chave de dois lados. O rádio fica por cima do texto, invisível, e continua recebendo o clique e o teclado.

- `.alternar label {`: Cada lado cresce a partir do tamanho do texto, sem quebrar a linha: "Simples Nacional" cabe ao lado de "MEI" mesmo num celular de 320 px.

- `.meses {`: Mês a mês: o mês numa coluna estreita e um campo por coluna (receita, exportação, folha). As classes colunas-N dizem quantas colunas (a CSP não deixa usar style inline).

- `@media (max-width: 30rem) {`: No celular, com mais de uma coluna, o mês vai para uma linha só dele.

- `.colunas-2 .reais span,`: O cabeçalho já diz que são valores: sem o "R$", o número cabe na coluna estreita.

- `.detalhe {`: Resultado: as receitas (com o detalhe embaixo do nome) e o que fica fora do DAS.

- `.receitas-resultado li {`: O nome à esquerda e o valor à direita; o detalhe na linha de baixo, na largura toda.

- `.atraso {`: Pagamento em atraso: o DAS, a multa, os juros e o total.

- `.memoria {`: A memória de cálculo só existe na impressão (e no PDF que o navegador salva).

- `.rodape {`: Rodapé, como o do portfólio: linha em cima, lema à esquerda e créditos à direita.

- `.rodape-meta a {`: Sublinhado: no meio do texto, o link não pode depender só da cor.

- `@media (prefers-reduced-motion: reduce) {`: Respeita quem pediu ao sistema para reduzir animações.

## `web/src/formulario.ts`

- `import { opcoesDoTipo, REDUCOES } from "./atividades.js";`: O estado do formulário e a conferência antes de chamar a API (funções puras, testadas com node --test). A regra fica na API: aqui só se confere o formato e se monta a URL.

- `export const ROTULOS_DE_FORA = {`: Os nomes dos campos de fora do DAS, na memória de cálculo (e para o leitor de tela). Na tela, cada grupo tem um título ("ICMS", "CPP do Anexo IV"...) e o campo, um nome curto.

- `const PERCENTUAIS_DE_FORA = new Set([`: Os campos de fora do DAS que são percentuais (o resto é valor em reais, o RAT e o FAP).

- `export function novaReceita(id, tipo = "", valor = "") {`: id: só para o React saber qual linha é qual quando uma é removida. reducoes: o percentual de cada redução marcada ({ reducao_iss: "40" }).

- `export const MEI_VAZIO = {`: O MEI tem campos próprios (ver mei.js); ficam aqui para o formulário começar com tudo.

- `regime: "simples",`: "simples" (ME e EPP) ou "mei".

- `mes_apuracao: "",`: O mês ("01" a "12") e o ano ficam em dois campos; periodo ("2026-03") só existe com os dois.

- `modo: "totais",`: "totais" (RBT12 e folha somadas) ou "meses" (mês a mês).

- `meses: {},`: { "2025-03": { receita: "", exportacao: "", folha: "" } }

- `pagamento: "",`: Data do pagamento, "AAAA-MM-DD" (o campo de data do navegador já entrega assim).

- `export const EXEMPLO = {`: Números fictícios (uma prestadora de serviços do Anexo III), para ver a calculadora funcionando antes de juntar os números da empresa.

- `export function periodoDe(mes, ano) {`: "03" e "2026" → "2026-03"; vazio enquanto faltar um dos dois.

- `export function resumoDasReceitas(receitas) {`: O que muda os campos: há exportação, Fator R ou Anexo IV entre as receitas?

- `export function conferir(valores) {`: Confere o formulário do Simples. Devolve os parâmetros da URL e os erros por campo (vazio quando está tudo certo). Os nomes dos erros seguem o formulário: "rbt12", "receitas.0.valor", "receitas.0.reducao_iss", "meses.2025-03.receita", "fora.aliquota_iss".

- `export function conferirMes(valores) {`: O mês e o ano de apuração (o erro fica em "periodo", embaixo dos dois campos).

- `export function conferirPagamento(valores, parametros, erros) {`: A data do pagamento é opcional: com ela, a API calcula a multa e os juros.

- `function reducao(receita, codigo, indice, erros) {`: "reducao_iss=40": o percentual da redução vai depois do "=". Mais que 0% e menos que 100% (100% é a isenção, que tem caixa própria), com até 4 casas.

- `function totais(valores, resumo, erros) {`: Os totais à mão: só os campos que aparecem na tela.

- `function meses(valores, resumo, erros) {`: O mês a mês: um parâmetro por mês, "receita:exportação:folha" (exportação e folha em branco valem zero).

- `export function obrigatorio(valores, nome, parametros, erros, chave = nome) {`: nome: o nome do campo em valores e na API. chave: o nome do erro, quando é outro (no MEI, "mei.receita_ano" vai para a API como receita_ano).

- `export function opcional(valores, nome, parametros, erros, chave = nome) {`: Em branco, não vai para a API.

- `function foraDoDas(fora, erros) {`: Tudo opcional: só vai o que foi preenchido.

- `export function linhasDaMemoria(valores) {`: Os dados que a pessoa informou, para a memória de cálculo: [[rótulo, valor], ...]. As receitas do mês e o mês a mês ficam de fora (a memória mostra os dois em tabelas).

- `const se = (mostra, rotulo, nome) => {`: Só os campos que aparecem na tela e foram preenchidos.

- `function valorDeFora(nome, texto) {`: "3,5" → "3,5%" (alíquotas e RAT), "1,5" → "1,5" (FAP), "8000" → "R$ 8.000,00" (o resto).

## `web/src/formulario.test.ts`

- `function formulario(mudancas = {}) {`: Um formulário preenchido, com o que cada teste mudar por cima.

- `const receitas = [`: Trocou o tipo depois de marcar; o IPI mantido só existe a partir de 2027.

- `assert.equal(conferir(formulario({ ibs_cbs_fora: true })).parametros.ibs_cbs_fora, undefin`: Em 2026 a opção não existe, mesmo marcada.

- `assert.equal(`: Em janeiro a receita do ano não vai, mesmo preenchida.

- `assert.deepEqual(conferir(valores).erros, {`: A folha não aparece sem Fator R: não confere.

- `const semExportacao = conferir(formulario({ periodo: "2026-10", receita_ano_exportacao: "1`: Sem exportação, o campo não aparece e não vai.

## `web/src/Icone.tsx`

- `function Icone({ children, tamanho = 16 }) {`: Ícones em SVG, os mesmos do portfólio (src/components/Icon.tsx), sem biblioteca. São decorativos (aria-hidden): o texto ou o aria-label ao lado é que descreve a ação.

## `web/src/main.tsx`

- `import "./estilo.css";`: As fontes (Geist) ficam em public/fontes/ e são declaradas no estilo.css.

- `if (raiz.firstElementChild) {`: No site publicado, o HTML da página já vem pronto (pré-renderizado no build): o React só "hidrata", ligando os eventos sem redesenhar nada. Em "npm run dev" não há pré-renderização, e o React desenha a página do zero.

## `web/src/mei.ts`

- `import { conferirMes, conferirPagamento, opcional } from "./formulario.js";`: O formulário do MEI (funções puras, testadas com node --test). O DAS do MEI tem valor fixo por mês: a API (lib/simples_nacional/mei.rb) faz a conta; aqui só a conferência e a URL.

- `export const ATIVIDADES_DO_MEI = [`: Os códigos são os da API (Mei::ATIVIDADES). O imposto local depende da atividade: ICMS para quem vende mercadoria, ISS para quem presta serviço (LC 123/2006, art. 18-A, § 3º, V).

- `export function iniciosDoMei(periodo) {`: Os meses de início possíveis no ano de apuração, do mais novo ao mais antigo (janeiro é o último). Só o início no próprio ano muda alguma coisa: o limite fica proporcional.

- `export function conferirMei(valores) {`: Confere o formulário do MEI e monta os parâmetros (regime=mei).

- `export function linhasDaMemoriaDoMei(valores) {`: Os dados informados, para a memória de cálculo do MEI.

## `web/src/mei.test.ts`

- `function formulario(mei = {}, mudancas = {}) {`: Um MEI preenchido, com o que cada teste mudar por cima.

## `web/src/periodos.ts`

- `import { nomeDoMes, paraApi } from "./valores.js";`: Os meses do formulário e o que muda de um ano para o outro. A regra fica na API (lib/simples_nacional/regras.rb); aqui só os textos e quais campos mostrar.

- `export const ANOS = [2026, 2027, 2028];`: A calculadora aceita meses de 2026 a 2028 (em 2029 as tabelas mudam: LC 214/2025).

- `export const SUBLIMITE = 3_600_000;`: Sublimite do ICMS, do ISS e (a partir de 2027) do IBS, igual ao data/sublimite.yml (um teste confere). Aqui ele só serve para abrir os campos opcionais na hora certa.

- `export function podePassarDoSublimite(valores) {`: A RBT12 (mais o mês anterior, a partir de 2027) e as receitas do mês são o máximo que a receita do ano pode ter: acima do sublimite, a API pede a receita do ano. No mês a mês a receita do ano sai da tabela, então não há o que abrir.

- `const contar = (mes) => {`: "2026-03" → 2026 × 12 + 3, para contar meses com uma subtração.

- `export function mesAntes(mes, quantos) {`: O mês "quantos" meses antes de "mes": mesAntes("2026-03", 2) → "2026-01".

- `export function regrasDoAno(periodo) {`: A partir de 2027 a RBT12 pula o mês anterior, o início de atividade usa a 1ª faixa nos dois primeiros meses e o IBS e a CBS podem ficar fora do DAS (Res. CGSN 190/2026).

- `export function mesesDeInicio(periodo) {`: Meses possíveis de início para quem ainda está no início de atividade: do mês de apuração para trás (11 meses antes em 2026, 12 a partir de 2027).

- `export function mesesDeAtividade(periodo, inicio) {`: Meses de atividade antes do mês de apuração (0 = começou no próprio mês), ou null quando a empresa já tem a RBT12 normal.

- `export function mesesDoHistorico(periodo, inicio) {`: Os meses da tabela do mês a mês: a janela da RBT12 e os meses do ano, do mais antigo ao mais novo, sem os anteriores ao início.

- `const meses = Array.from({ length: mesesDaJanela }, (_, posicao) =>`: Do mais antigo (mesesDaJanela meses antes) até o mês anterior (1 mês antes).

- `export function textosDosCampos(periodo, inicio) {`: Rótulos e quais campos mostrar, conforme o mês e o início de atividade. receita: null quando a RBT12 não é pedida (1º mês em 2026; 1º e 2º mês a partir de 2027). mesAnterior: rótulo da receita do mês anterior (só a partir de 2027), ou null. receitaAno e receitaAnoAnterior: null quando o campo do sublimite não faz sentido.

- `function textoDoMesAnterior(periodo, inicio) {`: A partir de 2027 a RBT12 não tem o mês anterior: ele é pedido à parte (para a receita do ano e o sublimite), menos em janeiro e no 1º mês de atividade.

## `web/src/periodos.test.ts`

- `const novos = mesesDoHistorico("2027-03");`: A partir de 2027: os 12 da RBT12 e o mês anterior.

- `assert.deepEqual(mesesDoHistorico("2026-03", "2026-01"), ["2026-01", "2026-02"]);`: Sem os meses antes do início.

- `assert.equal(textosDosCampos("2026-01", "").receitaAno, null);`: Janeiro: não há meses antes no ano.

- `const noAno = textosDosCampos("2026-08", "2026-06");`: Começou no próprio ano: não há receita do ano anterior.

- `assert.equal(`: A partir de 2027 o mês anterior também conta.

- `assert.equal(podePassarDoSublimite({ ...base, periodo: "2026-01", rbt12: "9.000.000" }), f`: Janeiro, início no ano e mês a mês não têm o campo da receita do ano.

## `web/src/prerender.tsx`

- `export function render() {`: Usado só no build (scripts/prerender.ts): gera o HTML da página para ir dentro do index.html. Precisa ser igual ao que o main.tsx desenha, para o React só hidratar.

## `web/src/tema.ts`

- `const ouvintes = new Set();`: Tema claro ou escuro, como no portfólio. O public/theme.js já aplicou o tema salvo no <html> antes de a página aparecer; aqui o botão só lê e troca.

useSyncExternalStore porque o HTML vem pré-renderizado sem saber o tema (no build não há navegador): o React desenha primeiro como "escuro", igual ao HTML, e logo depois usa o tema de verdade, sem erro de hidratação.

- `}`: Sem localStorage (ex.: navegação privada) o tema vale só para esta visita.

## `web/src/valores.ts`

- `export function paraApi(texto) {`: Funções puras de texto e número (sem React), testadas com node --test.

- `export function paraApi(texto) {`: Converte o valor digitado para o formato que a API espera ("500000.00"). Aceita "R$ 500.000,00", "500000,5", "500.000" e "1234.56". Devolve null quando o texto não é um valor em reais.

- `if (!/^(\d{1,3}(\.\d{3})+|\d+),\d{1,2}$/.test(limpo)) return null;`: Jeito brasileiro: ponto separa os milhares e vírgula separa os centavos.

- `limpo = limpo.replace(/\./g, "");`: "500.000": pontos só como separador de milhar.

- `export function formatarReais(texto) {`: Ao sair do campo: "500000" → "500.000,00". Texto que não é valor em reais volta como está, para a conferência apontar o erro. Os pontos de milhar vão num laço, e não numa expressão regular, para não travar com um texto muito longo.

- `export function reais(centavos) {`: Centavos (número) → "R$ 1.234,56", para os totais que a página soma sozinha. O espaço depois do "R$" não quebra (\u00a0), como em semQuebra.

- `export function paraPercentual(texto) {`: Percentual digitado ("3,5", "3.5%", "18") → "3.5", como a API espera. null se não for um percentual com até 3 dígitos e 4 casas.

- `export function nomeDoMes(mes) {`: "2026-03" → "março de 2026".

- `export function mesCurto(mes) {`: "2026-03" → "mar/2026", para as linhas da tabela do mês a mês.

- `export function semQuebra(texto) {`: Troca o espaço depois de "R$", "§" e "nº" por um espaço que não quebra: no celular, o texto da conta não fica com "R$" no fim de uma linha e o número na outra.

- `export function dataBrasileira(iso) {`: "2018-01-01" → "01/01/2018".

- `export function textoSimples({ optante, desde, excluida_em }) {`: Frase sobre o Simples na consulta de CNPJ, a partir do que a API devolveu.

## `web/src/valores.test.ts`

- `assert.equal(formatarReais("abc"), "abc");`: O que não é valor fica como está, para a conferência apontar.

## `web/vite.config.ts`

- `export default defineConfig({`: A página é estática: o build vai para web/dist, que o Dockerfile do Cloud Run copia para dentro do container.

- `proxy: {`: Em "npm run dev", as chamadas a /api vão para a API publicada (só leitura e com cache). Para testar uma mudança no Ruby junto com a página, monte o container: docker build -f deploy/cloudrun/Dockerfile -t simples . e docker run -p 8080:8080 simples.

