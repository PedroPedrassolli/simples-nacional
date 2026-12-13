# frozen_string_literal: true

module SimplesNacional
  module FatorR
    LIMITE = Rational(28, 100)

    Resultado = Data.define(:anexo, :fator, :folha, :rbt12, :inicial)

    def self.anexo(rbt12, folha12)
      fator = Rational(folha12) / rbt12
      [fator >= LIMITE ? 3 : 5, fator]
    end

    def self.calcular(dados)
      return unless dados.atividades.any? { |atividade| atividade.tipo.anexo == :fator_r }
      return Resultado.new(anexo: 3, fator: LIMITE, folha: nil, rbt12: nil, inicial: true) if dados.primeira_faixa

      rbt12 = rbt12(dados)
      folha = dados.folha.anualizada
      numero, fator = anexo(rbt12, folha)
      Resultado.new(anexo: numero, fator:, folha:, rbt12:, inicial: false)
    end

    def self.rbt12(dados)
      rbt12 = dados.interno.anualizada + dados.exportacao.anualizada
      return rbt12 if rbt12.positive?

      raise Entrada::EntradaInvalida, "Sem receita antes deste mês, não dá para calcular o Fator R (folha ÷ " \
                                      "receita): escolha os serviços do Anexo III ou do V."
    end

    private_class_method :rbt12
  end
end
