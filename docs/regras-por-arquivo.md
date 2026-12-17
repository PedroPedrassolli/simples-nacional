# Regras por arquivo

O porquê de cada regra fiscal, com a base legal, o link da fonte oficial e a data da conferência, arquivo por arquivo. Era o que estava nos comentários do código e dos YAML até o SIMP-38 ([ADR 0001](adr/0001-sem-comentarios.md)). Mudou uma regra, uma tabela ou uma fonte? Atualize aqui no mesmo PR.

## `api/calcular.rb`

- `module CalcularApi`: Função que a página chama. Toda a regra fica na biblioteca (lib/); aqui só se lê a URL, confere o formato dos números e monta o JSON.

Uma receita só (o jeito de antes, que continua valendo): GET /api/calcular?periodo=2026-03&rbt12=500000.00&receita_mes=40000.00&anexo=3 GET /api/calcular?periodo=2026-03&rbt12=500000.00&receita_mes=40000.00&anexo=fator_r&folha12=150000.00 GET /api/calcular?periodo=2026-03&inicio=2025-11&rbt12=100000.00&receita_mes=30000.00&anexo=1 GET /api/calcular?periodo=2026-10&rbt12=3900000.00&receita_mes=400000.00&anexo=1&receita_ano=3300000.00

Várias receitas (segregação), com os qualificadores depois do valor, separados por "+": GET /api/calcular?periodo=2026-03&rbt12=500000.00&atividades=revenda:30000.00:st_icms;servicos_3:10000.00

Mês a mês, no lugar de rbt12, folha12 e receita_ano: um parâmetro por mês, com a receita, a exportação e a folha (as duas últimas podem faltar): GET /api/calcular?periodo=2026-03&anexo=3&receita_mes=40000.00&mes_2026-02=42000.00&mes_2026-01=38000:0:9000...

Isenção ou redução de ICMS e ISS vai como qualificador, com o % depois do "=": atividades=servicos_3:10000.00:reducao_iss=40

Pagamento em atraso (multa e juros): pagamento=2026-06-10. MEI: regime=mei, com mei_atividade (comercio, industria, servicos ou comercio_servicos) e, se quiser, receita_ano.

Os valores vão em reais, com ponto e até duas casas ("500000.00"); a página converte o que a pessoa digitou ("500.000,00") antes de chamar. Percentuais em % ("3.5" = 3,5%). Os demais parâmetros estão no README.

- `VALOR = /\A(\d{1,7})(?:\.(\d{1,2}))?\z/`: Até R$ 9.999.999,99: cobre o limite do Simples e recusa textos enormes logo de cara.

- `class ParametroInvalido < StandardError; end`: Parâmetro com problema: vira resposta 400 com a mensagem.

- `def self.responder(parametros)`: Devolve [status HTTP, corpo da resposta].

- `def self.valores_fixos(parametros)`: icms_fixo=108.00&iss_fixo=162.75 → { "ICMS" => 10_800, "ISS" => 16_275 } (só os informados).

- `def self.receitas_do_mes(parametros)`: atividades=... (várias receitas) ou anexo + receita_mes (uma só).

- `def self.atividades(texto)`: "revenda:30000.00:st_icms+monofasico;servicos_3:10000.00" → lista de hashes.

- `def self.acumulados(parametros)`: Totais (rbt12, folha12...) ou mês a mês (mes_AAAA-MM). A folha só vale no Fator R.

- `def self.historico(parametros)`: { "2026-02" => { receita:, exportacao:, folha: } } a partir de mes_2026-02=42000.00:0:9000.00

- `def self.mes_do_historico(valor, mes)`: "42000.00:0:9000.00" → { receita:, exportacao:, folha: } (as duas últimas valem 0 se faltarem). O scrub vem antes do split: com bytes inválidos (ex.: %FF na URL) o split levantava ArgumentError e a resposta virava erro 500 em vez de 400.

- `def self.texto(parametros, nome)`: Parâmetro de texto (os meses "AAAA-MM"); vazio vira nil. A biblioteca confere o formato.

- `def self.opcional(parametros, nome) = texto(parametros, nome) && centavos(parametros, nome`: Valor que pode faltar (a biblioteca diz quando ele é necessário): vazio vira nil.

- `def self.centavos(parametros, nome, mes = nil)`: "500000.5" → 50_000_050 centavos. mes: para a mensagem do mês a mês.

- `reais, decimais = VALOR.match(parametros[nome].to_s.scrub)&.captures`: scrub troca bytes que não são UTF-8 válido por "�". Sem ele, um texto quebrado (ex.: %FF na URL) levanta ArgumentError no match e vira erro 500 em vez de 400.

- `module ForaDoDas`: O que fica fora do DAS: alíquotas em % ("3.5"), valores em reais, o RAT (1, 2 ou 3) e o FAP.

- `def self.percentual(parametros, nome)`: "3.5" → 3,5% (Rational(35, 1000)). Vazio vira nil.

- `module Mei`: O MEI (regime=mei): o mês, a atividade e, se quiser, o início, a receita do ano, o salário mínimo (obrigatório em 2027 e 2028, ainda sem decreto) e a data do pagamento.

- `def self.valores(resultado)`: O DAS, os valores fixos (a CBS e o IBS de 2027 têm milésimos), o limite e o atraso.

- `module Corpo`: O JSON da resposta: percentuais e dinheiro já no formato brasileiro, para a página só mostrar. Os campos do topo (anexo, faixa, rbt12...) são da primeira receita, como antes da segregação; das_centavos vai junto para quem quiser o número (testes, monitor de disponibilidade).

- `def self.atraso(atraso)`: Multa e juros do pagamento em atraso, ou nil (também no MEI).

- `def self.cabecalho(resultado)`: O mês e a primeira receita (os campos de antes da segregação).

- `def self.nome_da_opcao(codigo, atividade, regras)`: "Redução do ISS dada pelo município (40,00%)": a redução vai com o percentual.

- `def self.tributos(lista)`: A divisão do DAS: percentual sobre a receita e valor de cada tributo.

- `Handler = proc do |request, response|`: Um Proc chamado Handler: o `deploy/cloudrun/servidor.rb` liga cada um na rota `/api/NOME_DO_ARQUIVO`.

- `parametros = request.query.to_h { |nome, valor| [nome, valor.to_s.dup.force_encoding(Encod`: O WEBrick entrega os parâmetros como bytes, sem encoding.

- `response["Cache-Control"] = "public, max-age=0, s-maxage=86400" if status == 200`: A resposta só depende da URL: o navegador e qualquer cache no caminho podem guardar por um dia e responder sem rodar a função de novo (economiza execuções no plano gratuito).

## `api/cnpj.rb`

- `module CnpjApi`: Consulta opcional de CNPJ: mostra quem é a empresa, o CNAE principal e se ela consta como optante pelo Simples Nacional. Não muda a conta: o anexo continua sendo escolhido por quem usa a calculadora (o CNAE sozinho não decide o anexo).

GET /api/cnpj?cnpj=11.222.333/0001-81

Usa a gem br_validators: valida o CNPJ antes (CNPJ inválido nem chega à internet) e consulta a BrasilAPI, que publica os dados abertos da Receita Federal. Só devolve dados da empresa: o quadro de sócios (nomes de pessoas) fica de fora.

- `def self.responder(cnpj)`: Devolve [status HTTP, corpo da resposta].

- `def self.cnae(codigo)`: 6422100 → "6422-1/00", o jeito como o código da CNAE costuma ser escrito.

- `def self.simples(dados)`: "optante" só é true quando a BrasilAPI diz que a empresa é optante hoje; a data de opção e a de exclusão vão juntas, porque uma empresa pode ter entrado e saído.

- `def self.data(texto)`: "2007-07-01" → "01/07/2007"; vazio ou outro formato → nil.

- `Handler = proc do |request, response|`: Um Proc chamado Handler: o `deploy/cloudrun/servidor.rb` liga cada um na rota `/api/NOME_DO_ARQUIVO`.

- `response["Cache-Control"] = "public, max-age=0, s-maxage=86400" if status == 200`: Dados de cadastro mudam pouco: um dia de cache poupa a BrasilAPI e execuções.

## `data/anexos/2026/anexo-1.yml`

- `anexo: 1`: Anexo I da Lei Complementar nº 123/2006. Título na lei: Alíquotas e Partilha do Simples Nacional – Comércio.

Copiado do texto compilado no Planalto (link em "fonte"). No texto, o anexo tem a nota "Vide Lei Complementar nº 214, de 2025"; as alíquotas e as parcelas a deduzir continuam as da redação da Lei Complementar nº 155/2016. A LC 214/2025 (art. 519) troca esta tabela a partir de 1º/1/2027.

Os valores ficam como texto e o Ruby converte para Rational (sem erro de arredondamento de Float). Cada faixa vai até "ate", inclusive. aliquota: alíquota nominal, em % deduzir:  parcela a deduzir, em R$ reparticao: percentual de cada tributo na alíquota efetiva (tabela "Percentual de Repartição dos Tributos", logo abaixo das alíquotas no anexo). Soma 100%. A 6ª faixa não tem ICMS nem ISS: eles são calculados com a 5ª faixa (Resolução CGSN nº 140/2018, art. 21, III, b).

## `data/anexos/2026/anexo-2.yml`

- `anexo: 2`: Anexo II da Lei Complementar nº 123/2006. Título na lei: Alíquotas e Partilha do Simples Nacional – Indústria.

Copiado do texto compilado no Planalto (link em "fonte"). No texto, o anexo tem a nota "Vide Lei Complementar nº 214, de 2025"; as alíquotas e as parcelas a deduzir continuam as da redação da Lei Complementar nº 155/2016. A LC 214/2025 (art. 519) troca esta tabela a partir de 1º/1/2027.

Os valores ficam como texto e o Ruby converte para Rational (sem erro de arredondamento de Float). Cada faixa vai até "ate", inclusive. aliquota: alíquota nominal, em % deduzir:  parcela a deduzir, em R$ reparticao: percentual de cada tributo na alíquota efetiva (tabela "Percentual de Repartição dos Tributos", logo abaixo das alíquotas no anexo). Soma 100%. A 6ª faixa não tem ICMS nem ISS: eles são calculados com a 5ª faixa (Resolução CGSN nº 140/2018, art. 21, III, b).

## `data/anexos/2026/anexo-3.yml`

- `anexo: 3`: Anexo III da Lei Complementar nº 123/2006. Título na lei: Receitas de locação de bens móveis e de prestação de serviços não relacionados no § 5º-C do art. 18.

Copiado do texto compilado no Planalto (link em "fonte"). No texto, o anexo tem a nota "Vide Lei Complementar nº 214, de 2025"; as alíquotas e as parcelas a deduzir continuam as da redação da Lei Complementar nº 155/2016. A LC 214/2025 (art. 519) troca esta tabela a partir de 1º/1/2027.

Os valores ficam como texto e o Ruby converte para Rational (sem erro de arredondamento de Float). Cada faixa vai até "ate", inclusive. aliquota: alíquota nominal, em % deduzir:  parcela a deduzir, em R$ reparticao: percentual de cada tributo na alíquota efetiva (tabela "Percentual de Repartição dos Tributos", logo abaixo das alíquotas no anexo). Soma 100%. A 6ª faixa não tem ICMS nem ISS: eles são calculados com a 5ª faixa (Resolução CGSN nº 140/2018, art. 21, III, b). teto_iss:   nota (*) do anexo: "O percentual efetivo máximo devido ao ISS será de 5%, transferindo-se a diferença, de forma proporcional, aos tributos federais". Na 5ª faixa, com alíquota efetiva acima de 14,92537%, cada tributo federal fica com (alíquota efetiva − 5%) × este percentual, e o ISS com 5%.

## `data/anexos/2026/anexo-4.yml`

- `anexo: 4`: Anexo IV da Lei Complementar nº 123/2006. Título na lei: Receitas decorrentes da prestação de serviços relacionados no § 5º-C do art. 18.

Copiado do texto compilado no Planalto (link em "fonte"). No texto, o anexo tem a nota "Vide Lei Complementar nº 214, de 2025"; as alíquotas e as parcelas a deduzir continuam as da redação da Lei Complementar nº 155/2016. A LC 214/2025 (art. 519) troca esta tabela a partir de 1º/1/2027.

Os valores ficam como texto e o Ruby converte para Rational (sem erro de arredondamento de Float). Cada faixa vai até "ate", inclusive. aliquota: alíquota nominal, em % deduzir:  parcela a deduzir, em R$ reparticao: percentual de cada tributo na alíquota efetiva (tabela "Percentual de Repartição dos Tributos", logo abaixo das alíquotas no anexo). Soma 100%. A 6ª faixa não tem ICMS nem ISS: eles são calculados com a 5ª faixa (Resolução CGSN nº 140/2018, art. 21, III, b). teto_iss:   nota (*) do anexo: "O percentual efetivo máximo devido ao ISS será de 5%, transferindo-se a diferença, de forma proporcional, aos tributos federais". Na 5ª faixa, com alíquota efetiva acima de 12,5%, cada tributo federal fica com (alíquota efetiva − 5%) × este percentual, e o ISS com 5%.

## `data/anexos/2026/anexo-5.yml`

- `anexo: 5`: Anexo V da Lei Complementar nº 123/2006. Título na lei: Receitas decorrentes da prestação de serviços relacionados no § 5º-I do art. 18.

Copiado do texto compilado no Planalto (link em "fonte"). No texto, o anexo tem a nota "Vide Lei Complementar nº 214, de 2025"; as alíquotas e as parcelas a deduzir continuam as da redação da Lei Complementar nº 155/2016. A LC 214/2025 (art. 519) troca esta tabela a partir de 1º/1/2027.

Os valores ficam como texto e o Ruby converte para Rational (sem erro de arredondamento de Float). Cada faixa vai até "ate", inclusive. aliquota: alíquota nominal, em % deduzir:  parcela a deduzir, em R$ reparticao: percentual de cada tributo na alíquota efetiva (tabela "Percentual de Repartição dos Tributos", logo abaixo das alíquotas no anexo). Soma 100%. A 6ª faixa não tem ICMS nem ISS: eles são calculados com a 5ª faixa (Resolução CGSN nº 140/2018, art. 21, III, b).

## `data/anexos/2027-2028/anexo-1.yml`

- `anexo: 1`: Anexo I da Lei Complementar nº 123/2006, para os anos-calendário 2027 e 2028. Título na lei: Alíquotas e Partilha do Simples Nacional - Comércio.

Redação do Anexo XVIII da LC 214/2025, que o art. 519 dela põe no lugar do Anexo I da LC 123/2006 a partir de 1º/1/2027 (tabela "Para os anos-calendário 2027 e 2028"). Copiado do texto compilado no Planalto (link em "fonte"), sem os trechos riscados. Em 2029 vem outra tabela (a calculadora ainda não aceita 2029).

Mudanças em relação a 2026: a CBS entra no lugar da Cofins e do PIS/Pasep, entra o IBS, e a alíquota nominal da 6ª faixa é um pouco menor. O formato é o mesmo dos arquivos de 2026 (ver data/anexos/2026). Na 6ª faixa não há ICMS, ISS nem IBS: eles são calculados com a 5ª faixa (Res. CGSN 140/2018, art. 21, IV, na redação da Res. CGSN 190/2026).

## `data/anexos/2027-2028/anexo-2.yml`

- `anexo: 2`: Anexo II da Lei Complementar nº 123/2006, para os anos-calendário 2027 e 2028. Título na lei: Alíquotas e Partilha do Simples Nacional - Indústria.

Redação do Anexo XIX da LC 214/2025, que o art. 519 dela põe no lugar do Anexo II da LC 123/2006 a partir de 1º/1/2027 (tabela "Para os anos-calendário 2027 e 2028"). Copiado do texto compilado no Planalto (link em "fonte"), sem os trechos riscados. Em 2029 vem outra tabela (a calculadora ainda não aceita 2029).

Mudanças em relação a 2026: a CBS entra no lugar da Cofins e do PIS/Pasep, entra o IBS, e a alíquota nominal da 6ª faixa é um pouco menor. O formato é o mesmo dos arquivos de 2026 (ver data/anexos/2026). Na 6ª faixa não há ICMS, ISS nem IBS: eles são calculados com a 5ª faixa (Res. CGSN 140/2018, art. 21, IV, na redação da Res. CGSN 190/2026).

## `data/anexos/2027-2028/anexo-3.yml`

- `anexo: 3`: Anexo III da Lei Complementar nº 123/2006, para os anos-calendário 2027 e 2028. Título na lei: Receitas de locação de bens móveis e de prestação de serviços não relacionados no § 5º-C do art. 18.

Redação do Anexo XX da LC 214/2025, que o art. 519 dela põe no lugar do Anexo III da LC 123/2006 a partir de 1º/1/2027 (tabela "Para os anos-calendário 2027 e 2028"). Copiado do texto compilado no Planalto (link em "fonte"), sem os trechos riscados. Em 2029 vem outra tabela (a calculadora ainda não aceita 2029).

Mudanças em relação a 2026: a CBS entra no lugar da Cofins e do PIS/Pasep, entra o IBS, e a alíquota nominal da 6ª faixa é um pouco menor. O formato é o mesmo dos arquivos de 2026 (ver data/anexos/2026). Na 6ª faixa não há ICMS, ISS nem IBS: eles são calculados com a 5ª faixa (Res. CGSN 140/2018, art. 21, IV, na redação da Res. CGSN 190/2026).

A LC 227/2026 corrigiu a CBS da 3ª e da 4ª faixa (de 16,42% para 16,41%: com 16,42% a repartição somava 100,01%). Vale a redação dela. teto_iss: nota (*) do anexo. Na 5ª faixa, com alíquota efetiva acima de 14,92537%, cada tributo (inclusive o IBS) fica com (alíquota efetiva − 5%) × este percentual, e o ISS com 5%.

## `data/anexos/2027-2028/anexo-4.yml`

- `anexo: 4`: Anexo IV da Lei Complementar nº 123/2006, para os anos-calendário 2027 e 2028. Título na lei: Receitas decorrentes da prestação de serviços relacionados no § 5º-C do art. 18.

Redação do Anexo XXI da LC 214/2025, que o art. 519 dela põe no lugar do Anexo IV da LC 123/2006 a partir de 1º/1/2027 (tabela "Para os anos-calendário 2027 e 2028"). Copiado do texto compilado no Planalto (link em "fonte"), sem os trechos riscados. Em 2029 vem outra tabela (a calculadora ainda não aceita 2029).

Mudanças em relação a 2026: a CBS entra no lugar da Cofins e do PIS/Pasep, entra o IBS, e a alíquota nominal da 6ª faixa é um pouco menor. O formato é o mesmo dos arquivos de 2026 (ver data/anexos/2026). Na 6ª faixa não há ICMS, ISS nem IBS: eles são calculados com a 5ª faixa (Res. CGSN 140/2018, art. 21, IV, na redação da Res. CGSN 190/2026).

teto_iss: nota (*) do anexo. Na 5ª faixa, com alíquota efetiva acima de 12,5%, cada tributo (inclusive o IBS) fica com (alíquota efetiva − 5%) × este percentual, e o ISS com 5%. A CPP continua fora do DAS no Anexo IV (LC 123/2006, art. 18, § 5º-C).

## `data/anexos/2027-2028/anexo-5.yml`

- `anexo: 5`: Anexo V da Lei Complementar nº 123/2006, para os anos-calendário 2027 e 2028. Título na lei: Receitas decorrentes da prestação de serviços relacionados no § 5º-I do art. 18.

Redação do Anexo XXII da LC 214/2025, que o art. 519 dela põe no lugar do Anexo V da LC 123/2006 a partir de 1º/1/2027 (tabela "Para os anos-calendário 2027 e 2028"). Copiado do texto compilado no Planalto (link em "fonte"), sem os trechos riscados. Em 2029 vem outra tabela (a calculadora ainda não aceita 2029).

Mudanças em relação a 2026: a CBS entra no lugar da Cofins e do PIS/Pasep, entra o IBS, e a alíquota nominal da 6ª faixa é um pouco menor. O formato é o mesmo dos arquivos de 2026 (ver data/anexos/2026). Na 6ª faixa não há ICMS, ISS nem IBS: eles são calculados com a 5ª faixa (Res. CGSN 140/2018, art. 21, IV, na redação da Res. CGSN 190/2026).

## `data/mei.yml`

- `conferido_em: "2026-11-03"`: MEI (Simei): valores fixos mensais do DAS, de 2026 a 2028.

INSS: 5% do salário mínimo (12% para o transportador autônomo de cargas), na forma do § 2º do art. 21 da Lei 8.212/1991 (LC 123/2006, art. 18-A, § 3º, IV e V, a; Res. CGSN 140/2018, art. 101, I). O salário mínimo de cada ano sai num decreto de dezembro: ano sem decreto fica fora daqui, e a calculadora pede o valor.

2026: R$ 1,00 de ICMS e R$ 5,00 de ISS (LC 123/2006, art. 18-A, § 3º, V, b e c). 2027 e 2028: ICMS, ISS, CBS e IBS do Anexo VII da LC 123/2006, incluído pela LC 214/2025 (art. 520 e Anexo XXIII; art. 18-A, § 3º, IV, b, e V, d e e). O ICMS só para quem é contribuinte do ICMS e o ISS só para quem é contribuinte do ISS (art. 18-A, § 3º, V, b e c).

Limite: R$ 81.000,00 no ano, ou R$ 6.750,00 por mês no ano de início; transportador autônomo de cargas: R$ 251.600,00, ou R$ 20.966,67 por mês (Res. CGSN 140/2018, art. 100, caput e §§ 1º e 1º-A).

## `data/selic.yml`

- `fonte: https://api.bcb.gov.br/dados/serie/bcdata.sgs.4390/dados?formato=json`: Taxa Selic acumulada no mês, em %, para os juros de mora do DAS pago em atraso (Lei 9.430/1996, arts. 5º, § 3º, e 61, § 3º; LC 123/2006, art. 35; Res. CGSN 140/2018, art. 40, § 2º).

Série 4390 do Banco Central ("Taxa de juros - Selic acumulada no mês"). O workflow .github/workflows/selic.yml busca a série todo mês, regrava este arquivo (SimplesNacional::Atraso.yaml_da_serie), roda os testes e faz o commit na main.

## `data/sublimite.yml`

- `conferido_em: "2026-11-02"`: Sublimite de receita bruta para recolher o ICMS e o ISS no Simples Nacional.

A regra é da LC 123/2006 (art. 13-A e art. 19, § 4º): R$ 3.600.000,00, salvo nos estados com até 1% do PIB que optarem por R$ 1.800.000,00 (art. 19, caput). O Comitê Gestor divulga todo ano quais estados optaram. Em 2025 e em 2026, nenhum: o sublimite é R$ 3.600.000,00 em todos os estados e no Distrito Federal. Por isso a calculadora não pergunta a UF.

2025 entra porque a receita do ano anterior também conta: quem passou do sublimite em 2025 não recolhe o ICMS nem o ISS pelo Simples em 2026 (LC 123/2006, art. 20, §§ 1º e 1º-A).

valor: em R$, como texto com duas casas (o Ruby converte para centavos).

- `2027:`: A partir de 2027 o sublimite está na própria Resolução (art. 9º na redação da Res. CGSN 190/2026): R$ 3.600.000,00 no mercado interno, mais igual valor para a exportação, e vale também para o IBS. Não depende mais da portaria anual.

## `lib/simples_nacional.rb`

- `module SimplesNacional`: Apuração do Simples Nacional (Lei Complementar nº 123/2006), em Ruby puro e sem dependências: a mesma conta do PGDAS-D, receita por receita, para conferir e preencher a declaração. As tabelas dos Anexos I a V ficam em data/anexos/<ano>/, cada uma com o link da fonte oficial e a data de vigência.

É uma estimativa: a guia oficial continua saindo do PGDAS-D.

- `def self.calcular(...) = Calculo.calcular(...)`: Atalho para o cálculo completo (ver SimplesNacional::Calculo).

- `def self.calcular_mei(...) = Mei.calcular(...)`: O DAS do MEI (ver SimplesNacional::Mei).

## `lib/simples_nacional/acumulados.rb`

- `module Acumulados`: As receitas e a folha dos meses anteriores, como a conta usa: a RBT12 de cada mercado (interno e exportação, que é separada: Res. CGSN 140/2018, art. 23) e a folha do Fator R, já anualizadas no início de atividade (ver InicioDeAtividade).

- `def self.todos(valores, lista, contexto)`: { interno:, exportacao:, folha: } para Entrada::Dados.

- `def self.mercado(valor, atividades, contexto, exportacao: false)`: contexto: [meses de atividade, primeira_faixa, periodo, regras]. No 1º e no 2º mês (2027 em diante) vale a 1ª faixa; no 1º mês em 2026, a receita do mês × 12; nos outros casos, o valor informado. A exportação sem receita no mês pode faltar.

- `def self.sem_informar(do_mes, contexto)`: A RBT12 que não depende do que a pessoa informou, ou nil.

- `def self.folha(valor, atividades, contexto)`: Folha de salários do Fator R, pela mesma regra da receita (Res. CGSN 140/2018, art. 26, § 4º). Sem atividade do Fator R ou no 1º e 2º mês de 2027 (Fator R de 28%), não é pedida.

## `lib/simples_nacional/apuracao_da_atividade.rb`

- `module ApuracaoDaAtividade`: A conta de uma receita do mês (uma atividade da segregação): 1. o anexo vem do tipo de atividade (e do Fator R); 2. a faixa e a alíquota efetiva vêm da RBT12 do mercado (interno ou exportação, que é considerada separada: Res. CGSN 140/2018, art. 23); 3. a alíquota efetiva é dividida entre os tributos (Reparticao), com o sublimite e o limite do mercado interno; 4. saem os tributos que a atividade não paga no DAS (Atividades.tira), o ICMS ou o ISS pago em valor fixo (ver ValoresFixos) e, com a opção do regime regular, a CBS e o IBS (Res. CGSN 140/2018, art. 22-A, redação da Res. 190/2026); 5. a redução de ICMS ou de ISS dada pelo estado ou pelo município diminui o percentual desse imposto na mesma proporção (Res. CGSN 140/2018, art. 35, II); 6. valor = receita × soma dos percentuais que sobraram, arredondado para o centavo.

- `Apurada = Data.define(:numero, :atividade, :tabela, :faixa, :rbt12, :efetiva, :reparticao,`: numero: 1, 2... (ordem informada). rbt12: a do mercado, como a conta usou (0 vira R$ 1,00 só para a alíquota). reparticao: a divisão antes de tirar o que a atividade não paga no DAS; percentuais: os que entram no DAS. tirados: os que o tipo e os qualificadores tiram. total: a soma dos percentuais. valor: em centavos.

- `def self.tirados(dados, atividade) = (Atividades.tira(atividade, dados.regras) + dados.val`: O que a receita não paga no DAS: pelo tipo e pelos qualificadores, e o imposto pago em valor fixo.

- `def self.no_das(dados, atividade, percentuais)`: Sem a CBS e o IBS do regime regular e com a redução do estado ou do município: { "ISS" => 2/5 } tira 40% do percentual do ISS.

- `def self.reparticao(dados, atividade, conta, mercado)`: A divisão da alíquota efetiva antes de tirar o que a atividade não paga. A exportação tem o limite dela (ver LimiteDaExportacao) e já não tem ICMS nem ISS.

- `def self.de_outro_anexo(dados, mercado, situacao, tributo, numero)`: O imposto da mesma faixa em outro anexo: o ICMS do Anexo I no transporte e na comunicação (Res. CGSN 140/2018, art. 25, § 1º, IX) e o ISS do Anexo III na atividade com IPI e ISS (LC 123/2006, art. 18, § 4º, VI).

## `lib/simples_nacional/atividades.rb`

- `module Atividades`: Segregação de receitas: como no PGDAS-D, cada receita do mês é informada separada, com o tipo de atividade (que diz o anexo) e o que já foi pago fora do Simples (que tira tributos da conta).

LC 123/2006, art. 18, §§ 4º, 4º-A, 12 a 14, 20 e 20-A; Res. CGSN 140/2018, arts. 25 e 35. https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm (conferido em 03/11/2026) https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (conferido em 03/11/2026)

- `Tipo = Data.define(:codigo, :nome, :anexo, :tira, :motivo, :de_outro_anexo, :opcoes, :font`: anexo: 1 a 5, :fator_r (III ou V) ou :industria (depende do ano, ver Regras). tira: tributos que a atividade nunca paga no DAS; motivo: por que (para o passo a passo). de_outro_anexo: tributo que vem de outro anexo, na mesma faixa ({ "ICMS" => 1 }). opcoes: os qualificadores que fazem sentido para a atividade.

- `DO_ESTADO = %w[isencao_icms reducao_icms].freeze`: Isenção ou redução que o estado (ICMS) ou o município (ISS) dá às ME e EPP (LC 123/2006, art. 18, §§ 20 e 20-A; Res. CGSN 140/2018, art. 35).

- `tipo("locacao", "Locação de bens móveis", 3, [], "LC 123/2006, art. 18, § 4º, V",`: Anexo III "deduzida a parcela correspondente ao ISS" (art. 18, § 4º, V).

- `tipo("transporte", "Transporte intermunicipal ou interestadual, ou comunicação", 3, ["st_i`: Anexo III sem o ISS e com o ICMS do Anexo I (Res. CGSN 140/2018, art. 25, § 1º, IX).

- `tipo("industria_iss", "Industrialização com IPI e ISS ao mesmo tempo", 2, SERVICOS,`: Anexo II "deduzida a parcela correspondente ao ICMS e acrescida a parcela correspondente ao ISS prevista no Anexo III" (art. 18, § 4º, VI; Res. CGSN 140/2018, art. 25, § 1º, VII).

- `Atividade = Data.define(:tipo, :receita, :opcoes, :reducoes) do`: O que a pessoa informou, já conferido: tipo (Tipo), receita em centavos, os códigos dos qualificadores e as reduções de ICMS e ISS ({ "ISS" => 2/5 } tira 40% do ISS).

- `Opcao = Data.define(:nome, :motivo, :fonte)`: nome: para o formulário; motivo: curto, para o passo a passo.

- `OPCOES = {`: [nome, motivo, base legal] de cada qualificador; %<res>s é a Resolução do ano (ver Regras).

- `REDUCOES = { "reducao_icms" => "ICMS", "reducao_iss" => "ISS" }.freeze`: Qual imposto cada redução diminui.

- `def self.opcao(codigo, regras)`: Nome, motivo e base legal de um qualificador. O nome do monofásico muda em 2027.

- `def self.tira(atividade, regras)`: Tributos que saem da conta da atividade: os do tipo e os dos qualificadores.

- `def self.anexo(atividade, regras, fator_r)`: O número do anexo da atividade. fator_r: o anexo que o Fator R deu (3 ou 5).

## `lib/simples_nacional/atividades_informadas.rb`

- `module AtividadesInformadas`: Confere as receitas que a pessoa informou (tipo, valor e qualificadores) e devolve a lista de Atividades::Atividade. Os tipos e os qualificadores estão em Atividades.

- `def self.conferir(lista, regras)`: Recebe [{ tipo: "revenda", receita: 1_000_000, opcoes: ["st_icms", "reducao_icms=40"] }, ...] e devolve a lista de Atividade, ou levanta EntradaInvalida com a mensagem para a página. A redução vai em %, depois do "=", com até 4 casas (de 0,0001% a 99,9999%; 100% é a isenção).

- `MAXIMO = 10`: Mais que isso não é um caso real e só deixaria a URL enorme.

- `def self.separar(textos, numero)`: ["st_icms", "reducao_iss=40"] → [["st_icms", "reducao_iss"], { "ISS" => 2/5 }]

- `def self.conferir_isencao_e_reducao(opcoes, numero)`: A isenção e a redução do mesmo imposto não andam juntas (a isenção já tira tudo).

## `lib/simples_nacional/atraso.rb`

- `module Atraso`: DAS pago depois do vencimento: multa e juros de mora, como no imposto de renda (LC 123/2006, art. 35; Res. CGSN 140/2018, art. 40, § 2º; Lei 9.430/1996, arts. 5º, § 3º, e 61).

- Vencimento: dia 20 do mês seguinte ao de apuração; sem expediente bancário nesse dia, o dia útil seguinte (Res. CGSN 140/2018, art. 40, caput e § 3º). - Multa de mora: 0,33% por dia, do dia seguinte ao vencimento até o dia do pagamento, limitada a 20% (Lei 9.430/1996, art. 61, caput e §§ 1º e 2º). - Juros de mora: a Selic acumulada de cada mês, do mês seguinte ao do vencimento até o mês anterior ao do pagamento, mais 1% no mês do pagamento (art. 61, § 3º). Pago no mesmo mês do vencimento, não há juros. https://www.planalto.gov.br/ccivil_03/leis/l9430.htm (conferido em 03/11/2026) https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (conferido em 03/11/2026)

- `FERIADOS = [[1, 1], [4, 21], [5, 1], [9, 7], [10, 12], [11, 2], [11, 15], [11, 20], [12, 2`: Feriados nacionais de data fixa: 1º/1, 21/4, 1º/5, 7/9, 2/11, 15/11 e 25/12 (Lei 662/1949, art. 1º, na redação da Lei 10.607/2002), 12/10 (Lei 6.802/1980) e 20/11 (Lei 14.759/2023). Os dias sem expediente bancário que mudam de data (carnaval, Sexta-Feira Santa e Corpus Christi) não caem no dia 20 nem no dia útil seguinte de 2026 a 2029 (um teste confere).

- `Resultado = Data.define(:vencimento, :pagamento, :dias, :multa_percentual, :multa, :selic,`: Datas: Date. dias: dias de atraso. selic: soma das taxas dos meses de juros (Rational). Dinheiro em centavos. sem_selic: meses de juros cuja Selic ainda não foi publicada.

- `def self.conferir(texto, periodo)`: "2026-12-21" → Date; nil se vazio. Levanta EntradaInvalida se não for uma data.

- `def self.vencimento(periodo)`: Vencimento do DAS do mês de apuração.

- `def self.calcular(valor, periodo, pagamento)`: nil sem data de pagamento. valor: o DAS em centavos.

- `def self.percentuais(vencimento, pagamento)`: Os dias de atraso, os percentuais de multa e de juros e os meses de Selic (não dependem do valor).

- `def self.juros_do_mes_do_pagamento(vencimento, pagamento)`: O 1% só entra quando o pagamento é num mês depois do vencimento (pago no mesmo mês, não há juros).

- `def self.meses_de_juros(vencimento, pagamento)`: Do mês seguinte ao do vencimento até o mês anterior ao do pagamento, como "AAAA-MM".

- `def self.taxas = @taxas ||= ler(ARQUIVO)`: { "2026-03" => Rational(121, 10_000) } do data/selic.yml, lido uma vez só.

- `def self.yaml_da_serie(json, conferido_em)`: O data/selic.yml a partir da resposta da API do Banco Central ([{"data":"01/01/2026","valor":"1.16"}, ...]). Usado pelo workflow mensal.

## `lib/simples_nacional/avisos.rb`

- `module PassosDoHistorico`: O texto do passo "Mês a mês": o que a calculadora somou.

- `module Avisos`: Frases curtas para o topo do resultado, quando algo não segue a conta normal.

- `def self.limites(dados)`: Passou do limite do mercado interno ou do limite extra da exportação (nil quando não passou).

- `def self.atraso(atraso)`: A Selic de algum mês de juros ainda não saiu: os juros ficam sem esses meses.

- `def self.impedimento?(dados)`: A partir de 2027 não há percentual maior: só o aviso de quando o impedimento começa.

## `lib/simples_nacional/calculo.rb`

- `module Calculo`: O cálculo do DAS (LC 123/2006, art. 18), receita por receita, como o PGDAS-D: 1. a faixa vem da receita bruta dos 12 meses anteriores (RBT12); 2. alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12 (§ 1º-A); 3. a alíquota efetiva é dividida entre os tributos (ver Reparticao); 4. cada receita do mês paga a soma dos percentuais dos tributos que ela deve no DAS (ver ApuracaoDaAtividade); o DAS é a soma das receitas (§ 3º), mais o ICMS ou o ISS em valor fixo, quando há (ver ValoresFixos). O que fica fora do DAS é estimado à parte (ver ForaDoDas), e a multa e os juros do DAS pago em atraso também (ver Atraso).

Dinheiro entra e sai em centavos (Integer) e percentual é fração exata (Rational): nenhuma conta passa por Float.

SimplesNacional.calcular(periodo: "2026-03", rbt12: 50_000_000, receita_mes: 4_000_000, anexo: 3).das # => 398880 (R$ 3.988,80)

SimplesNacional.calcular(periodo: "2026-03", rbt12: 50_000_000, atividades: [{ tipo: "revenda", receita: 3_000_000, opcoes: ["st_icms"] }, { tipo: "servicos_3", receita: 1_000_000 }])

- `TETO = Entrada::TETO`: Os nomes antigos continuam valendo: a conferência das entradas fica em Entrada.

- `Resultado = Data.define(:dados, :fator, :atividades, :das, :tributos, :fora_do_das, :atras`: dados: as entradas conferidas (Entrada::Dados). fator: o Fator R (FatorR::Resultado) ou nil. atividades: a conta de cada receita (ApuracaoDaAtividade::Apurada). tributos: a soma dos tributos de todas as receitas. fora_do_das: as estimativas (ForaDoDas::Estimativa). atraso: a multa e os juros (Atraso::Resultado), ou nil sem data de pagamento.

- `def anexo = atividades.first.tabela`: A primeira receita, para quem usa uma atividade só (o jeito antigo).

- `def aliquota_efetiva`: Percentual médio do DAS sobre a receita do mês (com uma receita só, a soma dos percentuais dela), com o valor fixo de ICMS ou ISS, quando há.

- `def total_estimado = das + fora_do_das.sum { |estimativa| estimativa.valor.to_i }`: DAS mais o que a calculadora conseguiu estimar fora dele.

- `Tributo = Data.define(:nome, :percentual, :valor)`: percentual: parte da receita (Rational); valor: em centavos, arredondado.

- `def self.calcular(**)`: Aceita o jeito antigo (anexo e receita_mes) ou a lista de atividades; ver Entrada.conferir.

- `def self.das(apuradas, dados) = apuradas.sum(&:valor) + dados.valores_fixos.values.sum`: A soma das receitas mais o ICMS ou o ISS em valor fixo, que não depende da receita.

- `def self.tributos(receita, percentuais)`: Cada tributo de cada receita, arredondado sozinho. Por isso a soma deles pode diferir do valor da receita em alguns centavos.

- `def self.somar(apuradas, dados)`: Os tributos de todas as receitas juntos: valor somado e percentual sobre a receita total. O valor fixo de ICMS ou ISS entra no fim, com o nome "ISS (valor fixo)".

- `def self.faixa_e_aliquota(tabela, rbt12)`: [RBT12 da alíquota, faixa, alíquota efetiva]. RBT12 zero vira R$ 1,00, só para achar a alíquota (Res. CGSN 140/2018, art. 21, parágrafo único): sem isso a conta dividiria por zero.

- `def self.faixa_da(tabela, rbt12) = tabela.faixas.find { |item| rbt12 <= centavos(item.ate)`: A faixa da RBT12. Acima do limite (o que acontece com a RBT12 anualizada no início de atividade ou de 12 meses que não são o ano), vale a última faixa (Res. CGSN 140/2018, art. 22, § 5º).

- `def self.aliquota_efetiva(faixa, rbt12) = ((rbt12 * faixa.aliquota) - centavos(faixa.deduz`: (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12, com a RBT12 em centavos.

- `def self.tabelas = Regras.tabelas(Regras::DE_2026)`: As tabelas de 2026 (para quem usava antes de existir mais de um ano). Ver Regras.tabelas.

- `def self.centavos(reais) = (reais * 100).round`: Reais (Rational, como vêm das tabelas) → centavos (Integer).

## `lib/simples_nacional/entrada.rb`

- `module Entrada`: Confere o que a pessoa informou e prepara os números da conta. As mensagens de erro são para quem usa a página.

Dinheiro em centavos (Integer). Meses como texto "AAAA-MM".

- `LIMITE = 480_000_000`: Limite da empresa de pequeno porte: receita bruta de até R$ 4.800.000,00 no ano (LC 123/2006, art. 3º, II). Acima dele a empresa sai do Simples (ver Limite). https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm (conferido em 02/11/2026)

- `TETO = LIMITE`: nome antigo, mantido para quem já usava

- `class EntradaInvalida < ArgumentError; end`: Entrada que a calculadora não aceita.

- `Mercado = Data.define(:informada, :anualizada, :do_mes)`: As receitas de um mercado. A exportação tem RBT12 própria (Res. CGSN 140/2018, art. 23). informada: o que a pessoa digitou (nil quando não foi pedido). anualizada: o que a conta usa (no início de atividade, a média × 12). do_mes: as receitas do mês nesse mercado.

- `Folha = Data.define(:informada, :anualizada)`: Folha de salários do Fator R: a informada e a de 12 meses.

- `Dados = Data.define(:periodo, :regras, :inicio, :meses, :primeira_faixa, :atividades, :int`: periodo e inicio: o 1º dia do mês (Date); inicio é nil sem início de atividade. meses: meses de atividade antes do mês de apuração, ou nil quando já vale a regra normal. primeira_faixa: 2027 em diante, no 1º e no 2º mês de atividade (sem RBT12). historico: a janela da RBT12 quando a pessoa usou o mês a mês (lista de Date), ou nil. situacao: o ICMS/ISS, o sublimite e o limite (ver Sublimite); situacao_exportacao: o limite extra da exportação (ver LimiteDaExportacao). valores_fixos: { "ISS" => centavos } (ver ValoresFixos). pagamento: a data do pagamento em atraso (Date) ou nil (ver Atraso).

- `ANEXOS = { 1 => "revenda", 2 => "industria", 3 => "servicos_3", 4 => "servicos_4", 5 => "s`: O jeito antigo de chamar (um anexo e a receita do mês) vira uma atividade só.

- `def self.extras(fora_do_das, valores_fixos, pagamento, periodo)`: O que não entra na RBT12: o que se paga fora do DAS, os valores fixos e a data do pagamento.

- `def self.com_limites(dados)`: O sublimite e os limites (do mercado interno e da exportação) dependem de tudo o que veio antes.

- `def self.montar(base, lista, valores)`: base: periodo, regras, inicio e meses.

- `def self.inicio_de_atividade(texto, periodo, regras)`: [início (Date), meses de atividade antes do mês de apuração ou nil], ou [nil, nil].

- `def self.do_anexo(anexo, receita_mes, regras)`: anexo 2 a partir de 2027 continua sendo o Anexo II (com IPI mantido), como antes.

- `def self.opcional(valor, nome)`: Valor que pode faltar: nil continua nil.

- `def self.mes(texto)`: "2026-03" → 1º/3/2026; nil se o texto não for um mês. O scrub evita o ArgumentError da expressão regular com bytes que não são UTF-8 válido.

- `def self.conferir_valor(valor, nome, positivo: false)`: Dinheiro sempre em centavos inteiros e nunca negativo. positivo: precisa ser maior que zero.

## `lib/simples_nacional/fator_r.rb`

- `module FatorR`: Fator R: decide entre o Anexo III e o Anexo V para as atividades que dependem da folha de salários (LC 123/2006, art. 18, §§ 5º-J, 5º-K e 5º-M).

Fator R = folha de salários dos 12 meses ÷ receita bruta dos 12 meses (mercado interno mais exportação; Res. CGSN 140/2018, art. 26, II)

Com 28% ou mais, a atividade vai para o Anexo III (§ 5º-J); abaixo de 28%, para o Anexo V (§ 5º-M). A partir de 2027, no 1º e no 2º mês de atividade o Fator R é 28% (art. 26, § 6º, na redação da Res. CGSN 190/2026).

A folha de salários inclui os encargos: remunerações pagas a pessoas físicas pelo trabalho, retiradas de pró-labore, contribuição patronal previdenciária e FGTS efetivamente recolhidos (§ 24). Aluguéis e distribuição de lucros não entram (§ 26). https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm (conferido em 02/11/2026)

- `Resultado = Data.define(:anexo, :fator, :folha, :rbt12, :inicial)`: anexo: 3 ou 5. folha e rbt12: as da conta (nil no início de 2027). inicial: o Fator R fixo de 28% do 1º e 2º mês.

- `def self.anexo(rbt12, folha12)`: Devolve o número do anexo (3 ou 5) e o Fator R (Rational). Valores em centavos.

- `def self.calcular(dados)`: nil quando nenhuma atividade usa o Fator R.

- `def self.rbt12(dados)`: Mercado interno mais exportação. Sem receita antes do mês não há Fator R.

## `lib/simples_nacional/fora_do_das.rb`

- `module ForaDoDas`: Tributos que ficam fora do DAS e que a calculadora estima com dados que a pessoa informa. É uma estimativa: a guia de cada um sai do estado, do município ou da Receita Federal.

- ISS e ICMS acima do sublimite: pagos pelas regras normais (LC 123/2006, art. 20, §§ 1º e 1º-A). ISS de 2% a 5% da receita (LC 116/2003, arts. 8º, II, e 8º-A); ICMS pela alíquota do estado, menos os créditos do mês. - IBS acima do sublimite (2027 em diante) e IBS e CBS de quem optou pelo regime regular (Res. CGSN 140/2018, arts. 12, 22-A e 40-C, na redação da Res. CGSN 190/2026): alíquota menos créditos. - CPP do Anexo IV (LC 123/2006, art. 18, § 5º-C): 20% da folha dos empregados mais o RAT (1%, 2% ou 3%) ajustado pelo FAP (0,5 a 2), e 20% do pró-labore e dos autônomos (Lei 8.212/1991, art. 22, I a III; Lei 10.666/2003, art. 10). - ICMS por substituição tributária (a empresa é a substituta) e diferencial de alíquota nas compras de outros estados: pagos fora do DAS (LC 123/2006, art. 13, § 1º, XIII, a, g e h); ver ForaDoDas::Substituicao e ForaDoDas::Difal. https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm (conferido em 02/11/2026) https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm (conferido em 02/11/2026) https://www.planalto.gov.br/ccivil_03/leis/2003/l10.666.htm (conferido em 02/11/2026)

- `Informado = Data.define(:aliquota_iss, :aliquota_icms, :creditos_icms, :aliquota_ibs, :cre`: Alíquotas como fração (Rational); dinheiro em centavos; rat: 1, 2 ou 3 (%); fap: Rational. st_*: a operação com substituição tributária (valor, IPI e encargos, MVA, alíquota interna do destino e alíquota da operação própria). difal_*: as compras de outros estados.

- `NOMES = { aliquota_iss: "A alíquota do ISS", aliquota_icms: "A alíquota do ICMS", aliquota`: Nomes para as mensagens de erro.

- `Estimativa = Data.define(:tributo, :base, :valor, :texto, :falta, :fonte)`: valor: em centavos, ou nil quando falta dado (falta diz qual).

- `def self.estimar(dados, apuradas)`: As estimativas que fazem sentido para o mês, na ordem em que a página mostra. apuradas: as atividades já calculadas (ver ApuracaoDaAtividade), com a tabela de cada uma.

- `def self.base(apuradas, tributo)`: Soma das receitas das atividades que pagariam o tributo no DAS (antes do sublimite e da opção): o anexo tem o tributo e nenhum qualificador o tirou.

## `lib/simples_nacional/fora_do_das_do_icms.rb`

- `module DoIcms`: O ICMS que a empresa do Simples paga fora do DAS como qualquer outra: o da substituição tributária (quando ela é a substituta) e o diferencial de alíquota das compras de outros estados (LC 123/2006, art. 13, § 1º, XIII, e § 5º).

- `def self.falta(tributo, informado, base, campos, inicio)`: A estimativa sem valor, dizendo o primeiro campo que falta; nil quando não falta nenhum.

- `module Substituicao`: ICMS por substituição tributária de quem vende como substituto: o imposto pela alíquota interna do destino sobre a base com a MVA, menos o ICMS da operação própria. Para o remetente do Simples, vale a MVA das operações internas (a original, sem ajuste) e o ICMS próprio deduzido é o da alíquota interestadual (Convênio ICMS 142/2018, cláusula décima primeira, § 1º, e cláusula décima terceira, § 1º; LC 123/2006, art. 13, § 1º, XIII, a, e § 5º). Na operação interna, a própria é a alíquota interna do estado. https://www.confaz.fazenda.gov.br/legislacao/convenios/2018/CV142_18 (conferido em 03/11/2026)

- `def self.conta(informado)`: A base com a MVA, o ICMS próprio e o imposto (nunca negativo).

- `module Difal`: Diferencial de alíquota nas compras de outros estados (para uso, consumo, ativo ou com antecipação sem encerramento): valor × (alíquota interna − interestadual), com as alíquotas das empresas fora do Simples e sem agregar valor (LC 123/2006, art. 13, § 1º, XIII, g, 2, e h, e § 5º).

## `lib/simples_nacional/fora_do_das_estimativas.rb`

- `module Locais`: ISS, ICMS, IBS e CBS fora do DAS: base × alíquota, menos os créditos (o ISS não tem crédito).

- `module Cpp`: CPP do Anexo IV, paga na guia da Receita Federal (DCTFWeb), não no DAS.

- `def self.misturada(apuradas, anexo_iv)`: Com atividades de outros anexos, a conta acima usa a folha inteira.

## `lib/simples_nacional/formato.rb`

- `module Formato`: Números no jeito brasileiro, para os passos da conta: "R$ 1.234,56" e "9,9720%".

- `def self.reais(centavos)`: Centavos → "R$ 1.234,56". Fração de centavo (a RBT12 anualizada pode ter) é arredondada só no texto; a conta usa o valor exato.

- `milhares = inteiro.to_s.reverse.scan(/\d{1,3}/).join(".").reverse`: Separa os milhares com ponto: 1234567 → "1.234.567".

- `def self.reais_exatos(centavos)`: Como reais, mas com milésimos quando o valor tem fração de centavo: a CBS e o IBS do MEI em 2027 são R$ 0,994 e R$ 0,006 (LC 123/2006, Anexo VII).

- `def self.data(dia) = dia.strftime("%d/%m/%Y")`: 20/12/2026 (Date) → "20/12/2026".

- `def self.mes(data) = "#{MESES[data.month - 1]} de #{data.year}"`: 1º/3/2026 (Date) → "março de 2026".

- `def self.percentual(fracao, casas = 2)`: Fração (Rational) → percentual com vírgula, como "9,9720%".

Corta as casas a mais em vez de arredondar: assim um Fator R de 27,999% aparece como "27,99%", e não como "28,00%", que daria a impressão de outro anexo.

- `def self.decimal(fracao, casas = 4) = percentual(fracao / 100, casas).delete_suffix("%")`: Fração sem o "%": Rational(1, 2) → "0,5000" (o FAP tem quatro casas).

- `FEMININOS = %w[CBS Cofins CPP CSLL].freeze`: Tributos de nome feminino ("a CBS", "da Cofins").

- `def self.lista(nomes, artigo = "o")`: Nomes com artigo, para os textos: ["ICMS"] → "o ICMS"; ["ICMS", "CBS"] → "o ICMS e a CBS"; com artigo "do": "do ICMS, do ISS e do IBS".

- `def self.frase(texto) = texto.sub(/\A./, &:upcase)`: Primeira letra maiúscula, para começar frase: "o ICMS" → "O ICMS".

- `def self.juntar(partes)`: ["a"] → "a"; ["a", "b", "c"] → "a, b e c".

## `lib/simples_nacional/historico.rb`

- `module Historico`: Receitas e folhas mês a mês. Em vez de somar a RBT12 na mão, a pessoa digita cada mês anterior e a calculadora soma a janela certa, como o PGDAS-D faz com as declarações já entregues: - RBT12: os 12 meses antes do mês de apuração (2026) ou os 12 meses antes do mês anterior (2027 e 2028), contando só desde o início das atividades; - receita do ano: de janeiro (ou do início) até o mês anterior, para o sublimite e o limite (a de exportação também, para o limite extra dela); - folha: a mesma janela da RBT12, para o Fator R. LC 123/2006, art. 18, § 1º; Res. CGSN 140/2018, arts. 21, II, a, e 26 (e a redação da Res. CGSN 190/2026).

- `Mes = Data.define(:receita, :exportacao, :folha)`: Um mês do histórico, em centavos. exportacao e folha podem ser zero.

- `Totais = Data.define(:rbt12, :rbt12_exportacao, :folha12, :receita_ano, :receita_mes_anter`: Somas para a conta, nos mesmos campos que a pessoa informaria à mão. meses: a janela da RBT12 (lista de Date), para o passo a passo.

- `def self.de_entrada(historico, valores, periodo, regras, inicio)`: O mês a mês substitui os totais: informar os dois deixaria a dúvida de qual vale. Devolve [os totais no formato dos campos à mão, a janela da RBT12].

- `def self.totais(historico, periodo, regras, inicio)`: historico: { Date (1º dia do mês) => Mes }. Levanta EntradaInvalida se faltar um mês.

- `def self.meses(historico, periodo)`: { "2025-03" => { receita: 1_000, exportacao: 0, folha: 500 } } → { Date => Mes }

- `def self.janela(periodo, regras, inicio)`: Os meses da RBT12, do mais antigo ao mais novo, sem os anteriores ao início.

- `def self.do_ano(periodo, inicio)`: De janeiro (ou do início) até o mês anterior ao de apuração.

- `def self.meses_entre(primeiro, ultimo)`: Lista de meses (Date) do primeiro ao último, inclusive; vazia se o primeiro vem depois.

## `lib/simples_nacional/inicio_de_atividade.rb`

- `module InicioDeAtividade`: Empresa em início de atividade. A lei manda proporcionalizar a receita (LC 123/2006, art. 18, § 2º), e a Resolução CGSN 140/2018 diz como (art. 22, §§ 2º a 4º).

Em 2026: - no 1º mês de atividade, RBT12 = receita do próprio mês × 12; - do 2º ao 12º mês, RBT12 = média da receita dos meses anteriores × 12; - a partir do 13º mês, a RBT12 normal (12 meses anteriores). Em 2027 e 2028 (redação da Res. CGSN 190/2026): - no 1º e no 2º mês, as alíquotas da 1ª faixa; - do 3º ao 13º mês, média dos meses antes do mês anterior × 12; - a partir do 14º mês, a RBT12 normal. A folha de salários do Fator R segue a mesma regra (art. 26, § 4º). https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (conferido em 02/11/2026)

- `def self.meses(meses, regras)`: Meses de atividade antes do mês de apuração (0 = começou no próprio mês), ou nil quando já vale a regra normal (12 meses em 2026, 13 em 2027).

- `def self.primeira_faixa?(meses, regras) = !meses.nil? && meses < regras.meses_na_primeira_`: 2027 em diante: o 1º e o 2º mês usam a 1ª faixa, sem RBT12.

- `def self.divisor(meses, regras) = regras.rbt12_sem_o_mes_anterior ? meses - 1 : meses`: Quantos meses entram na média (0 = a conta usa o próprio mês × 12).

- `def self.anualizar(valor, meses, regras)`: Valor informado → valor de 12 meses. Rational: a média pode ter fração de centavo, e a conta usa o valor exato.

- `def self.nome_da_receita(meses, periodo, regras)`: Como pedir a receita anterior, conforme o caso (o texto vai nas mensagens de erro).

- `def self.antes(meses, periodo, regras)`: "o mês antes de março de 2026" ou "os 4 meses antes de março de 2026"; em 2027, os meses antes do mês anterior.

## `lib/simples_nacional/limite.rb`

- `module Limite`: Limite de receita do Simples: R$ 4.800.000,00 no ano (LC 123/2006, art. 3º, II), ou R$ 400.000,00 por mês do início até dezembro no ano de início (§ 2º).

- Passou do limite: a empresa é excluída a partir do mês seguinte, ou só no ano seguinte se o excesso for de até 20% (art. 3º, §§ 9º e 9º-A). No ano de início, com mais de 20%, a exclusão volta ao início das atividades (§§ 10 e 12). - Até a exclusão, em 2026, a parte da receita do mês acima do limite paga os tributos federais pela alíquota efetiva da 6ª faixa calculada com R$ 4.800.000,00 (Res. CGSN 140/2018, art. 24, II, e §§ 4º e 7º; LC 123/2006, art. 18, §§ 16 e 16-A). A partir de 2027, ela é tributada junto com o resto (art. 24 na redação da Res. CGSN 190/2026). - A calculadora recusa só quando a empresa já está fora do Simples no mês de apuração. https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm (conferido em 02/11/2026)

- `def self.fracao(dados, base, total)`: Parte da receita interna do mês acima do limite (só a de 2026 tem percentual próprio).

- `def self.conferir_no_ano(dados, base, total)`: Recusa quando a empresa já está fora do Simples no mês de apuração.

- `def self.conferir_ano_anterior(receita, ano, inicio)`: Acima do limite no ano anterior, a empresa já está fora do Simples neste ano.

- `module ReceitaDoAno`: A receita do ano antes do mês de apuração, que decide o sublimite e o limite.

- `def self.calcular(dados, base)`: nil quando não precisa saber: o máximo possível não chega ao sublimite (ou ao limite, se o ICMS/ISS já está fora pelo ano anterior). Levanta EntradaInvalida se precisar e faltar.

- `def self.conferir_ano_anterior(dados, receita_ano)`: A parte do ano passado dentro da RBT12 não pode ser maior que a receita do ano passado inteiro.

- `def self.parte_do_ano_anterior(dados, receita_ano)`: RBT12 menos os meses deste ano que estão nela. De 2027 em diante, a RBT12 não tem o mês anterior; em janeiro ela ainda pega um mês de dois anos atrás (então não dá para conferir).

- `def self.no_inicio(dados)`: No ano de início, a receita do ano é a desde o início. Em 2026 é a informada; de 2027 em diante, a informada vai até o mês retrasado, então soma o mês anterior. (Em 2027, sem a receita do mês anterior, serve a receita do ano informada.)

- `def self.teto(base) = base.local == :fora ? base.limite : base.sublimite`: O que importa saber: o sublimite, ou o limite se o ICMS/ISS já está fora pelo ano anterior.

- `def self.maximo(dados)`: O máximo que a receita do ano pode ter. Em 2026 a RBT12 inclui todos os meses do ano antes do mês de apuração; de 2027 em diante, falta somar o mês anterior (nil se não veio).

## `lib/simples_nacional/limite_da_exportacao.rb`

- `module LimiteDaExportacao`: O limite extra da exportação: além dos R$ 4.800.000,00 do mercado interno, a empresa pode ter até R$ 4.800.000,00 de receita de exportação no ano (LC 123/2006, art. 3º, § 14; Res. CGSN 140/2018, art. 2º, § 1º). As duas receitas contam separadas para a alíquota e para o percentual maior acima do limite (art. 3º, § 15; Res. CGSN 140/2018, art. 24, § 8º).

Acima do limite da exportação, valem as mesmas regras do mercado interno (ver Limite): em 2026 a parte acima paga os tributos federais pela 6ª faixa com R$ 4.800.000,00, e a exclusão vale no mês seguinte (excesso de mais de 20%) ou no ano seguinte. A exportação não paga ICMS, ISS nem IBS, então o sublimite não muda a conta dela. https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm (conferido em 03/11/2026)

- `def self.limite(dados) = Sublimite.proporcional(Entrada::LIMITE, dados.periodo.year, dados`: R$ 4.800.000,00, ou proporcional aos meses no ano de início.

- `def self.acima(dados, base, receita_ano, total)`: Passou do limite no mês: a exclusão e, em 2026, a parte do mês que paga o percentual maior.

- `def self.receita_ano(dados)`: A receita de exportação do ano antes do mês: a informada (ou a do mês a mês); no ano de início em 2026, a desde o início (é a RBT12 informada); em janeiro, zero; senão nil.

- `def self.conferir(dados, base, receita_ano, total)`: Já fora do Simples no mês: a receita de exportação passou do limite mais 20% antes dele.

- `def self.aviso(dados)`: Aviso quando a receita de exportação do ano não veio e pode passar do limite.

## `lib/simples_nacional/mei.rb`

- `module Mei`: O DAS do Microempreendedor Individual (Simei): valores fixos por mês, que não dependem da receita (LC 123/2006, art. 18-A; Res. CGSN 140/2018, arts. 100 a 101). Os valores, o salário mínimo e os limites estão em data/mei.yml, com a fonte de cada um.

Com a receita do ano, a calculadora confere o limite. Acima dele (art. 18-A, § 7º, III, e § 10; Res. CGSN 140/2018, art. 115, §§ 8º e 9º): - até 20%: o MEI vira ME no ano seguinte e paga, junto com o DAS de janeiro, a diferença sobre o excesso pelas alíquotas dos Anexos (aqui, a 1ª faixa do anexo da atividade); - mais de 20%: o desenquadramento volta a janeiro (ou ao início) e as receitas do ano são apuradas como ME no PGDAS-D, com multa e juros.

- `Atividade = Data.define(:codigo, :nome, :anexo, :locais)`: anexos: o anexo da diferença sobre o excesso (indústria: o da indústria no ano, ver Regras). tributos: o imposto local que o MEI paga (ICMS se é contribuinte do ICMS, ISS se do ISS).

- `Tributo = Data.define(:nome, :valor)`: valor: em centavos (Rational: a CBS e o IBS de 2027 têm milésimos de real).

- `Limite = Data.define(:limite, :receita_ano, :excesso, :diferenca, :situacao)`: limite e receita_ano em centavos; excesso: o que passou (0 se não passou); diferenca: a estimativa do que pagar sobre o excesso (nil se não deu para calcular); situacao: texto.

- `def self.completar(resultado, pagamento)`: O atraso (depende do DAS) e os passos (dependem de tudo).

- `def self.do_mes(periodo, atividade, transportador, minimo)`: Os tributos do mês e o DAS (sem o limite, o atraso e os passos, que vêm depois).

- `def self.salario_minimo(ano, informado)`: O do decreto do ano ou, sem decreto ainda, o informado (em centavos).

- `def self.limite(regras, atividade, transportador:, inicio:, ano:, receita_ano:)`: O limite do ano (proporcional no ano de início) e o que fazer acima dele.

- `def self.diferenca(regras, atividade, excesso)`: Excesso × alíquota da 1ª faixa do anexo da atividade. Com comércio e serviços, depende da receita de cada um: nil (a DASN-Simei pede as duas).

## `lib/simples_nacional/passo_da_divisao.rb`

- `module PassoDaDivisao`: O passo "Divisão entre os tributos": como a alíquota efetiva vira o percentual de cada tributo (ver Reparticao), com as exceções da 6ª faixa, do teto do ISS e da CPP no Anexo IV.

- `def self.iss_acima_do_teto(apurada, rbt12)`: O ISS antes do teto de 5%, quando passa dele e está no DAS; senão nil. (O ISS que vem do Anexo III na atividade com IPI e ISS é explicado no passo dos ajustes.)

- `def self.texto_reparticao(tabela, faixa, efetiva, exemplo:)`: "IRPJ 4,00%, CSLL 3,50% e ISS 32,50%", com um exemplo da conta no primeiro tributo (sem exemplo quando o teto do ISS muda a conta: o exemplo vem no texto do teto).

- `def self.texto_sexta_faixa(apurada, rbt12)`: Na 6ª faixa, o ICMS, o ISS e o IBS vêm da alíquota efetiva da 5ª faixa, com a mesma RBT12 (quando estão no DAS: acima do sublimite, ver o passo do sublimite).

- `def self.partes_da_quinta(quinta, locais)`: "33,50% do ICMS" ou "33,50% do ISS e 0,17% do IBS".

- `def self.conta_da_quinta(quinta, rbt12)`: "(R$ 4.000.000,00 × 14,30% − R$ 87.300,00) ÷ R$ 4.000.000,00 = 12,1175%"

- `def self.texto_teto_do_iss(iss, percentuais)`: O ISS fica em 5% e os outros tributos dividem o resto do total, cada um com o seu peso.

## `lib/simples_nacional/passo_da_faixa.rb`

- `module PassoDaFaixa`: Os passos "Faixa" e "Alíquota efetiva" de uma receita do mês.

- `def self.texto_da_rbt12(rbt12, exportacao, regras)`: O começo do passo da faixa, com as duas exceções da RBT12.

- `def self.limites(tabela, faixa)`: "até R$ 180.000,00" na 1ª faixa; "de R$ 180.000,01 a R$ 360.000,00" nas outras.

## `lib/simples_nacional/passo_do_limite.rb`

- `module PassoDoMajorado`: Textos do mês que passou do sublimite (2026: percentual maior na parte acima dele; a partir de 2027: tudo pela alíquota normal até o impedimento).

- `def self.percentuais(resultado, locais)`: "do ICMS: 3,9781%", ou, com mais de um anexo, "de cada um: ICMS 3,9781% (Anexo I), ...".

- `def self.pares(resultado, locais)`: [[imposto, número do anexo, percentual majorado], ...] das receitas do mercado interno.

- `def self.percentual((nome, _anexo, valor))`: "3,9781%", ou "5,8658% (o ISS fica limitado a 5%)".

- `module PassoDoLimite`: O passo "Limite do Simples" (receita do ano acima de R$ 4.800.000,00) e o aviso da exportação.

- `def self.parte(dados, do_mes, fracao, nome = "receita")`: do_mes: a receita do mês no mercado (interno ou exportação); fracao: a parte acima do limite.

- `def self.texto_da_exportacao(dados)`: Limite extra da exportação: dentro, acima ou sem a receita do ano para conferir.

- `def self.conferencia_da_exportacao(dados, situacao)`: Com a receita de exportação do ano: dentro ou acima do limite.

## `lib/simples_nacional/passo_do_sublimite.rb`

- `module PassoDoSublimite`: O passo "Sublimite do ICMS" (ou do ISS, ou dos dois, e do IBS a partir de 2027). A regra está em Sublimite; aqui só o texto. O limite do Simples e a exportação ficam em PassoDoLimite.

- `def self.montar(resultado)`: Todos os passos do grupo "Sublimite e limite".

- `def self.locais(resultado)`: Os impostos locais que as receitas do mercado interno pagariam no DAS.

- `def self.conforme(locais, singular, plural) = locais.size == 1 ? singular : plural`: singular ou plural, conforme a quantidade de impostos.

- `def self.pode_ter_passado?(dados) = dados.interno.anualizada > dados.situacao.sublimite`: Só vale avisar quando a RBT12 passa do sublimite (senão o ano anterior também não passou).

- `def self.texto_do_sublimite(dados)`: "Em 2026, o sublimite é de R$ 3.600.000,00 em todos os estados e no DF, conforme a (...)", e o proporcional no ano de início.

## `lib/simples_nacional/passo_dos_ajustes.rb`

- `module PassoDosAjustes`: O passo "O que esta receita não paga no DAS": os tributos que o tipo de atividade e os qualificadores tiram da conta (segregação), o ICMS ou o ISS pago em valor fixo, a CBS e o IBS de quem optou pelo regime regular, o imposto que vem de outro anexo (transporte e atividade com IPI e ISS) e as reduções dadas pelo estado ou pelo município.

- `def self.montar(apurada, dados)`: [] quando a receita paga a divisão inteira.

- `def self.de_outro_anexo(apurada)`: [texto, fonte] do imposto que vem de outro anexo, na mesma faixa, ou nil.

- `def self.reducoes(apurada, dados)`: [[texto, fonte], ...] das reduções de ICMS e de ISS que ficaram na conta.

- `def self.motivos(apurada, dados)`: [[tributos, motivo, fonte], ...] só com os tributos que estavam na divisão.

## `lib/simples_nacional/passos.rb`

- `module Passos`: Monta a explicação da conta (a memória de cálculo), um passo por etapa, com a base legal de cada uma. A página só mostra estes textos: a regra fica toda aqui no Ruby.

grupo: a parte da memória de cálculo ("Receitas dos meses anteriores", "Receita 1: ...", "Sublimite e limite", "Fora do DAS", "Total do mês").

- `def self.inicio(dados)`: Empresa em início de atividade: como a RBT12 (e a folha, no Fator R) foi anualizada.

- `def self.conta_anualizada(nome, do_mes, valores, dados)`: "A RBT12 é a receita do mês × 12: R$ 20.000,00 × 12 = R$ 240.000,00." ou, depois, "A RBT12 é a média dos meses anteriores × 12: R$ 100.000,00 ÷ 4 × 12 = ...".

- `def self.historico(dados)`: Mês a mês: o que a calculadora somou.

## `lib/simples_nacional/passos_da_atividade.rb`

- `module PassosDaAtividade`: Os passos de uma receita do mês: anexo, faixa, alíquota efetiva, divisão entre os tributos, o que a atividade não paga no DAS e o valor.

- `def self.grupo(apurada, resultado)`: [nome do grupo, passos]

- `def self.fonte_do_anexo(fonte, anexo)`: "LC 123/2006, art. 18, § 4º, I, e Anexo I" (sem repetir a lei) ou, quando a base é a Resolução, "Res. CGSN ...; LC 123/2006, Anexo III".

- `def self.das_de_uma(resultado)`: O passo final quando há uma receita só (o mesmo texto de antes da segregação).

## `lib/simples_nacional/passos_do_atraso.rb`

- `module PassosDoAtraso`: O passo "Multa e juros" (ver Atraso), no Simples e no MEI.

- `def self.passo(atraso)`: nil sem data de pagamento.

## `lib/simples_nacional/passos_do_fim.rb`

- `module PassosDoFim`: Os últimos passos da memória de cálculo: o que fica fora do DAS e o DAS do mês.

- `def self.das(resultado)`: O DAS do mês: a soma das receitas e do ICMS ou do ISS em valor fixo.

## `lib/simples_nacional/passos_do_mei.rb`

- `module PassosDoMei`: A conta do DAS do MEI explicada, com a base legal (ver Mei).

- `def self.fixos(resultado)`: ICMS e ISS (e, de 2027 em diante, CBS e IBS) em valores fixos.

## `lib/simples_nacional/regras.rb`

- `module Regras`: O que muda de um ano para o outro. A calculadora aceita meses de 2026 a 2028.

2026: Anexos I a V na redação da LC 155/2016 e a Resolução CGSN 140/2018.

2027 e 2028: Anexos da LC 214/2025 (art. 519; tabela "para os anos-calendário 2027 e 2028") e a Res. CGSN 140/2018 na redação da Res. CGSN 190/2026, que vale a partir de 1º/1/2027. As mudanças que entram na conta: - a RBT12 passa a ser dos 12 meses antes do mês anterior (art. 21, II, a); - no 1º e no 2º mês de atividade vale a 1ª faixa, e o Fator R é 28% (arts. 22, § 2º, e 26, § 6º); - acima do sublimite ou do limite, a receita é tributada junto com o resto, sem percentual maior (art. 24); o IBS sai do DAS junto com o ICMS e o ISS (art. 12); - a venda de produto industrializado vai para o Anexo I, menos a com IPI mantido, que fica no Anexo II (art. 25, § 1º, I e II); - a exportação e a tributação concentrada tiram a CBS e o IBS (art. 25, §§ 3º e 6º); - a empresa pode pagar o IBS e a CBS fora do DAS, no regime regular (arts. 22-A e 40-C). Em 2029 as tabelas mudam de novo (a calculadora ainda não aceita).

https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (Res. 140, conferido em 02/11/2026) https://normasinternet2.receita.fazenda.gov.br/#/consulta/externa/152832 (Res. 190, conferido em 02/11/2026) https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm (LC 214, conferido em 02/11/2026)

- `Ano = Data.define(:ano, :pasta, :res, :rbt12_sem_o_mes_anterior, :majora_excesso, :meses_n`: pasta: onde ficam as tabelas do ano (data/anexos/<pasta>). res: como citar a resolução.

- `def self.do_ano(ano) = ANOS[ano]`: As regras do ano, ou nil se a calculadora não cobre o ano.

- `def self.tabelas(regras)`: As tabelas do ano: { 1 => Anexo, ... }. Lidas uma vez só por pasta.

## `lib/simples_nacional/reparticao.rb`

- `module Reparticao`: Divide a alíquota efetiva entre os tributos que o DAS junta num pagamento só.

percentual efetivo de cada tributo = alíquota efetiva × percentual de repartição da faixa (Resolução CGSN nº 140/2018, art. 21, III; tabelas "Percentual de Repartição dos Tributos" dos Anexos I a V da LC 123/2006)

Ajustes da mesma regra: - ISS de no máximo 5%; o que passar vai para os outros tributos (federais e, a partir de 2027, IBS), na proporção de cada um (art. 21, III, a, e as notas dos Anexos III e IV); - na 6ª faixa, a alíquota da tabela cobre só os tributos federais. O ICMS, o ISS e o IBS usam a alíquota efetiva da 5ª faixa calculada com a RBT12 (art. 21, III, b; IV em 2027); - sublimite (ver Sublimite): fora do DAS, o ICMS, o ISS e o IBS saem da conta; em 2026, na parte da receita acima do sublimite, eles usam a alíquota efetiva da 5ª faixa com R$ 3.600.000,00 (art. 24, I, b, 2). O teto de 5% do ISS vale também aí; - limite (ver Limite): em 2026, na parte da receita acima de R$ 4.800.000,00, os federais usam a alíquota efetiva da 6ª faixa com R$ 4.800.000,00 (art. 24, II).

https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (conferido em 02/11/2026)

- `def self.percentuais(anexo, faixa, rbt12, efetiva, situacao = Sublimite::NO_DAS)`: Percentual efetivo de cada tributo, na ordem do anexo: { "IRPJ" => Rational, ... }. A soma é o percentual que o DAS aplica sobre a receita.

- `def self.normais(anexo, faixa, rbt12, efetiva, local)`: Na 6ª faixa fora do sublimite não há ICMS/ISS/IBS calculado (art. 21, III, b, só vale sem excesso), então também não há teto a redistribuir.

- `def self.misturar(partes)`: Partes da receita, cada uma com os seus percentuais: { tributo => soma de parte × percentual }.

- `def self.ordenar(percentuais, anexo)`: Os tributos na ordem da tabela do anexo (a mistura e o teto do ISS mudam a ordem).

- `def self.locais_do(anexo) = anexo.faixas.first.reparticao.keys & Tabelas::LOCAIS`: ICMS, ISS e IBS do anexo (os que existem na 1ª faixa).

- `def self.locais(anexo, faixa, rbt12, efetiva)`: Percentual dos impostos locais antes do teto de 5%.

- `def self.locais_majorados(anexo)`: Impostos locais na parte da receita acima do sublimite (art. 24, I, b, 2).

- `def self.com_teto_do_iss(percentuais, faixa)`: Com ISS acima de 5%, ele fica em 5% e o resto do total é dividido entre os outros tributos. Na 5ª faixa dos Anexos III e IV a lei traz os pesos prontos (teto_iss); nas outras faixas, o peso é a parte de cada tributo (menos ICMS e ISS) na própria faixa. O que não está entre os pesos (o IBS da 6ª faixa, que vem da 5ª) fica como está. O total não muda.

- `def self.pesos_da_faixa(faixa)`: Parte de cada tributo que recebe a diferença do ISS no total deles na faixa (soma 1).

## `lib/simples_nacional/sublimite.rb`

- `module Sublimite`: Sublimite do ICMS e do ISS (e do IBS, a partir de 2027): acima dele, esses impostos deixam de ser pagos no DAS. O limite de R$ 4.800.000,00 fica em Limite.

- Passou do sublimite no ano anterior: o ICMS/ISS do ano todo fica fora do DAS (LC 123/2006, art. 20, §§ 1º e 1º-A; Res. CGSN 140/2018, art. 12, §§ 1º e 5º). - Passou no ano: os efeitos do impedimento começam no mês seguinte (excesso de mais de 20%) ou no ano seguinte (até 20%) (art. 12, § 1º). Até lá, em 2026, a parte da receita acima do sublimite paga o ICMS/ISS pela alíquota efetiva da 5ª faixa no valor do sublimite (Res. CGSN 140/2018, art. 24, I; LC 123/2006, art. 18, §§ 17 e 17-A); a partir de 2027, ela é tributada junto com o resto, pela alíquota normal (art. 24 na redação da Res. CGSN 190/2026). - No ano de início de atividade, o sublimite é proporcional: R$ 300.000,00 por mês, do início até dezembro; com excesso de mais de 20%, o impedimento volta ao início (art. 12, §§ 2º a 4º). https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (conferido em 02/11/2026)

- `VALOR = 360_000_000`: A fórmula do percentual maior usa a 5ª faixa com R$ 3.600.000,00 (art. 24, I, b, 2). Com sublimite de R$ 1.800.000,00 seria a 4ª faixa (b, 1), mas nenhum estado o adotou de 2025 a 2026, e a partir de 2027 ele é R$ 3.600.000,00 em todo o país (art. 9º na redação da Res. CGSN 190/2026): o arquivo com outro valor é recusado.

- `TOLERANCIA = Rational(6, 5)`: Excesso de mais de 20% antecipa os efeitos (art. 12, § 1º, I, e § 4º, I; LC 123/2006, art. 3º, § 9º-A).

- `Situacao = Data.define(:local, :fracao_sublimite, :fracao_limite, :sublimite, :limite, :re`: local: :no_das ou :fora (o ICMS, o ISS e o IBS do mês fora do DAS). fracao_sublimite: parte da receita interna do mês entre o sublimite e o limite, com o percentual maior (só em 2026). fracao_limite: parte acima do limite (ver Limite). sublimite e limite: os do ano (proporcionais no ano de início). receita_ano: a receita do ano antes do mês, ou nil quando não foi preciso saber. motivo: o caso, para o passo (:abaixo, :ano_anterior, :excesso, :inicio, e, quando o mês passa do sublimite, :pouco_acima, com excesso de até 20%, e :muito_acima, com mais de 20%). exclusao: nil, :mes_seguinte ou :ano_seguinte, quando a receita passa do limite.

- `NO_DAS = Situacao.new(local: :no_das, fracao_sublimite: 0, fracao_limite: 0, sublimite: VA`: Quando não há sublimite a conferir (o caso comum).

- `def self.do_ano(dados)`: O sublimite e o limite do ano, e o ICMS/ISS fora do DAS pelo ano anterior.

- `def self.no_ano(dados, base)`: Com a receita do ano conhecida: dentro do sublimite, acima dele ou já fora do DAS.

- `def self.acima(dados, base, total)`: O mês passou do sublimite. Em 2026, a parte entre o sublimite e o limite usa o percentual maior.

- `def self.motivo_fora(dados, base, total)`: Excesso de mais de 20%: no ano de início, conta a receita com este mês e o impedimento volta ao início (art. 12, § 4º, I); nos outros anos, o ICMS/ISS sai a partir do mês seguinte ao excesso, então conta a receita até o mês anterior (art. 12, § 1º, I).

- `def self.proporcional(valor, ano, inicio)`: Sublimite ou limite no ano de início: valor ÷ 12 × meses do início até dezembro, contando o mês do início inteiro (art. 12, § 2º; art. 24, § 1º; LC 123/2006, art. 3º, § 2º).

- `def self.passou_no_ano_anterior?(dados, ano)`: Ano anterior: acima do limite, a empresa saiu do Simples; acima do sublimite, o ICMS/ISS do ano fica fora do DAS. Sem a receita informada, considera que não passou.

- `def self.anos = @anos ||= ler(ARQUIVO)`: { 2025 => { valor:, ato:, fonte: } } do data/sublimite.yml, lido uma vez só.

## `lib/simples_nacional/tabelas.rb`

- `module Tabelas`: Lê as tabelas dos Anexos I a V da Lei Complementar nº 123/2006. Cada ano tem a sua pasta (data/anexos/2026, data/anexos/2027-2028), e Regras diz qual pasta vale para cada ano.

Cada arquivo precisa dizer de onde veio (fonte oficial) e desde quando vale (vigência). Arquivo sem isso é recusado: número sem fonte não entra na conta.

SimplesNacional::Tabelas.todas("data/anexos/2026")[1].faixas.first # => #<data SimplesNacional::Tabelas::Faixa numero=1, ate=(180000/1), aliquota=(1/25), deduzir=(0/1)>

Os valores viram Rational (frações exatas), nunca Float: 7,30% é 73/1000, e não 0.07299999... A alíquota e os percentuais de repartição já vêm divididos por 100.

reparticao: { "IRPJ" => 11/200, "CSLL" => 7/200, ... }, na ordem do anexo. teto_iss: a repartição da nota do ISS (só na 5ª faixa dos Anexos III e IV), ou nil.

- `QUANTIDADE_DE_FAIXAS = 6`: Toda tabela do Simples tem 6 faixas de receita bruta em 12 meses.

- `NUMERO = /\A\d+\.\d{2}\z/`: Dinheiro e percentual sempre como texto, com ponto e duas casas: "5940.00", "7.30".

- `LOCAIS = %w[ICMS ISS IBS].freeze`: Impostos de estados e municípios (o IBS existe a partir de 2027): na 6ª faixa eles saem da 5ª, e acima do sublimite ficam fora do DAS.

- `class TabelaInvalida < StandardError; end`: Arquivo de tabela mal preenchido. A mensagem diz o arquivo e o problema.

- `def self.todas(pasta)`: Todas as tabelas da pasta, pelo número do anexo: { 1 => Anexo, 2 => Anexo, ... }

- `Dir[File.join(pasta, "*.yml")].to_h do |arquivo|`: O Dir[] já devolve os arquivos em ordem alfabética (anexo-1, anexo-2...).

- `raise TabelaInvalida, "#{File.basename(arquivo)}: escreva as datas entre aspas, como \"201`: Data sem aspas no YAML vira um objeto Date, que o safe_load não aceita.

- `def self.conferir_campos(dados)`: Cada conferência devolve a mensagem do problema, ou nil se estiver tudo certo.

- `def self.conferir_reparticoes(faixas)`: Erro de digitação num percentual quase sempre faz a soma sair de 100%.

- `"a 6ª faixa não pode ter ICMS, ISS nem IBS na reparticao" if faixas.last["reparticao"].key`: Na 6ª faixa o ICMS, o ISS e o IBS saem da 5ª (Res. CGSN 140/2018, art. 21, III, b, e IV).

- `def self.percentuais(textos) = textos.transform_values { |texto| Rational(texto) / 100 }`: { "IRPJ" => "5.50" } → { "IRPJ" => 11/200 }

## `lib/simples_nacional/valores_fixos.rb`

- `module ValoresFixos`: ICMS e ISS em valor fixo mensal: o estado ou o município pode cobrar um valor fixo da ME que teve até R$ 360.000,00 de receita no ano anterior, e o escritório de serviços contábeis paga o ISS em valor fixo pela lei do município. O valor fixo entra no DAS no lugar do percentual do imposto (LC 123/2006, art. 18, §§ 18, 18-A, 20 e 22-A; Res. CGSN 140/2018, arts. 33 e 34).

A calculadora usa o valor que a pessoa informa (é o da lei do estado ou do município) e só avisa quando ele parece fora das regras do art. 33: empresa acima do limite, no ano de início ou valor acima do máximo da faixa. https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm (conferido em 03/11/2026) https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278 (conferido em 03/11/2026)

- `LIMITE = 36_000_000`: Receita do ano anterior até a qual a ME pode ter valor fixo, e a da 1ª faixa (art. 33).

- `MAXIMOS = { "ICMS" => [10_800, 29_550], "ISS" => [16_275, 42_750] }.freeze`: Máximo do valor fixo em cada faixa, em centavos (art. 33, § 2º, I e II).

- `def self.conferir(valores)`: valores: { "ICMS" => centavos, "ISS" => centavos } (vazio quando não há valor fixo).

- `def self.avisos(dados)`: Avisos para conferir (não mudam a conta): o art. 33 não vale para o escritório de contabilidade (art. 34), e a calculadora não sabe se é o caso.

- `def self.maximos(dados)`: O máximo da faixa: o menor se a receita do ano anterior foi até R$ 180.000,00; sem ela, o maior.

