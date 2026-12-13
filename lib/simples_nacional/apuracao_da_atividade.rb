# frozen_string_literal: true

module SimplesNacional
  module ApuracaoDaAtividade
    Apurada = Data.define(:numero, :atividade, :tabela, :faixa, :rbt12, :efetiva, :reparticao, :percentuais,
                          :tirados, :total, :valor, :tributos)

    def self.calcular(dados, atividade, numero, fator_r)
      tabela = tabela(dados, atividade, fator_r)
      mercado = atividade.exportacao? ? dados.exportacao : dados.interno
      rbt12, faixa, efetiva = Calculo.faixa_e_aliquota(tabela, mercado.anualizada)
      reparticao = reparticao(dados, atividade, [tabela, faixa, rbt12, efetiva], mercado)
      tirados = tirados(dados, atividade)
      conta = { numero:, atividade:, tabela:, faixa:, rbt12: mercado.anualizada, efetiva:, reparticao:, tirados: }
      com_valor(conta, no_das(dados, atividade, reparticao.except(*tirados)))
    end

    def self.tirados(dados, atividade) = (Atividades.tira(atividade, dados.regras) + dados.valores_fixos.keys).uniq

    def self.no_das(dados, atividade, percentuais)
      percentuais = percentuais.except("CBS", "IBS") if dados.ibs_cbs_fora
      percentuais.to_h { |nome, percentual| [nome, percentual * (1 - atividade.reducoes.fetch(nome, 0))] }
    end

    def self.tabela(dados, atividade, fator_r)
      Regras.tabelas(dados.regras).fetch(Atividades.anexo(atividade, dados.regras, fator_r&.anexo))
    end

    def self.com_valor(conta, percentuais)
      receita = conta[:atividade].receita
      total = percentuais.values.sum
      Apurada.new(**conta, percentuais:, total:, valor: (receita * total).round(half: :up),
                           tributos: Calculo.tributos(receita, percentuais))
    end

    def self.reparticao(dados, atividade, conta, mercado)
      situacao = atividade.exportacao? ? dados.situacao_exportacao : dados.situacao
      percentuais = Reparticao.percentuais(*conta, situacao)
      atividade.tipo.de_outro_anexo.reduce(percentuais) do |soma, (tributo, numero)|
        soma.merge(de_outro_anexo(dados, mercado, situacao, tributo, numero))
      end
    end

    def self.de_outro_anexo(dados, mercado, situacao, tributo, numero)
      outro = Regras.tabelas(dados.regras).fetch(numero)
      rbt12, faixa, efetiva = Calculo.faixa_e_aliquota(outro, mercado.anualizada)
      Reparticao.percentuais(outro, faixa, rbt12, efetiva, situacao).slice(tributo)
    end

    private_class_method :tabela, :tirados, :no_das, :com_valor, :reparticao, :de_outro_anexo
  end
end
