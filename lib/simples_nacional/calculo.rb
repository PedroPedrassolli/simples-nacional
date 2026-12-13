# frozen_string_literal: true

module SimplesNacional
  module Calculo
    TETO = Entrada::TETO
    EntradaInvalida = Entrada::EntradaInvalida

    Resultado = Data.define(:dados, :fator, :atividades, :das, :tributos, :fora_do_das, :atraso, :passos) do
      def periodo = dados.periodo
      def situacao = dados.situacao
      def anexo = atividades.first.tabela
      def faixa = atividades.first.faixa
      def rbt12 = atividades.first.rbt12
      def fator_r = fator&.fator
      def receita = atividades.sum { |apurada| apurada.atividade.receita }

      def aliquota_efetiva
        exatos = atividades.sum { |apurada| apurada.atividade.receita * apurada.total }
        Rational(exatos + dados.valores_fixos.values.sum, receita)
      end

      def total_estimado = das + fora_do_das.sum { |estimativa| estimativa.valor.to_i }
    end

    Tributo = Data.define(:nome, :percentual, :valor)

    def self.calcular(**)
      dados = Entrada.conferir(**)
      fator = FatorR.calcular(dados)
      apuradas = apurar(dados, fator)
      das = das(apuradas, dados)
      resultado = Resultado.new(dados:, fator:, atividades: apuradas, das:, tributos: somar(apuradas, dados),
                                fora_do_das: ForaDoDas.estimar(dados, apuradas),
                                atraso: Atraso.calcular(das, dados.periodo, dados.pagamento), passos: [])
      resultado.with(passos: Passos.montar(resultado))
    end

    def self.apurar(dados, fator)
      dados.atividades.each_with_index.map do |atividade, indice|
        ApuracaoDaAtividade.calcular(dados, atividade, indice + 1, fator)
      end
    end

    def self.das(apuradas, dados) = apuradas.sum(&:valor) + dados.valores_fixos.values.sum

    def self.tributos(receita, percentuais)
      percentuais.map do |nome, percentual|
        Tributo.new(nome:, percentual:, valor: (receita * percentual).round(half: :up))
      end
    end

    def self.somar(apuradas, dados)
      receita = apuradas.sum { |apurada| apurada.atividade.receita }
      nomes = apuradas.flat_map { |apurada| apurada.percentuais.keys }.uniq
      fixos = dados.valores_fixos.map do |nome, valor|
        Tributo.new(nome: "#{nome} (valor fixo)", percentual: Rational(valor, receita), valor:)
      end
      nomes.map { |nome| somar_um(nome, apuradas, receita) } + fixos
    end

    def self.somar_um(nome, apuradas, receita)
      valor = apuradas.sum { |apurada| apurada.tributos.find { |tributo| tributo.nome == nome }&.valor.to_i }
      ponderado = apuradas.sum { |apurada| apurada.atividade.receita * apurada.percentuais.fetch(nome, 0) }
      Tributo.new(nome:, percentual: Rational(ponderado, receita), valor:)
    end

    def self.faixa_e_aliquota(tabela, rbt12)
      rbt12 = 100 if rbt12.zero?
      faixa = faixa_da(tabela, rbt12)
      [rbt12, faixa, aliquota_efetiva(faixa, rbt12)]
    end

    def self.faixa_da(tabela, rbt12) = tabela.faixas.find { |item| rbt12 <= centavos(item.ate) } || tabela.faixas.last

    def self.aliquota_efetiva(faixa, rbt12) = ((rbt12 * faixa.aliquota) - centavos(faixa.deduzir)) / rbt12

    def self.tabelas = Regras.tabelas(Regras::DE_2026)

    def self.centavos(reais) = (reais * 100).round

    private_class_method :apurar, :das, :somar, :somar_um
  end
end
