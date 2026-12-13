# frozen_string_literal: true

module SimplesNacional
  module Historico
    Mes = Data.define(:receita, :exportacao, :folha)

    Totais = Data.define(:rbt12, :rbt12_exportacao, :folha12, :receita_ano, :receita_mes_anterior,
                         :receita_ano_exportacao, :meses)

    def self.de_entrada(historico, valores, periodo, regras, inicio)
      if valores.values.any?
        raise Entrada::EntradaInvalida, "Use o mês a mês ou os totais (RBT12, folha, receita do ano), não os dois."
      end

      totais = totais(meses(historico, periodo), periodo, regras, inicio)
      [totais.to_h.except(:meses), totais.meses]
    end

    def self.totais(historico, periodo, regras, inicio)
      janela = janela(periodo, regras, inicio)
      do_ano = do_ano(periodo, inicio)
      conferir_meses(historico, janela + do_ano)
      rbt12, exportacao, folha = %i[receita exportacao folha].map { |campo| soma(historico, janela, campo) }
      Totais.new(rbt12:, rbt12_exportacao: exportacao, folha12: folha, receita_ano: soma(historico, do_ano, :receita),
                 receita_mes_anterior: historico[periodo.prev_month]&.receita,
                 receita_ano_exportacao: soma(historico, do_ano, :exportacao), meses: janela)
    end

    def self.meses(historico, periodo)
      raise Entrada::EntradaInvalida, "O mês a mês precisa ser uma lista de meses." unless historico.is_a?(Hash)
      raise Entrada::EntradaInvalida, "Informe no máximo 24 meses no mês a mês." if historico.size > 24

      historico.to_h do |texto, valores|
        data = Entrada.mes(texto)
        unless data && data < periodo
          raise Entrada::EntradaInvalida, "No mês a mês, \"#{texto}\" não é um mês anterior ao de apuração."
        end

        [data, mes(valores.to_h, Formato.mes(data))]
      end
    end

    def self.mes(valores, nome)
      campos = { receita: valores[:receita], exportacao: valores[:exportacao] || 0, folha: valores[:folha] || 0 }
      campos.each { |campo, valor| Entrada.conferir_valor(valor, "No mês a mês, #{campo} de #{nome}") }
      Mes.new(**campos)
    end

    def self.janela(periodo, regras, inicio)
      ultimo = periodo.prev_month(regras.rbt12_sem_o_mes_anterior ? 2 : 1)
      meses_entre([ultimo.prev_month(11), inicio].compact.max, ultimo)
    end

    def self.do_ano(periodo, inicio)
      meses_entre([periodo.prev_month(periodo.month - 1), inicio].compact.max,
                  periodo.prev_month)
    end

    def self.meses_entre(primeiro, ultimo)
      meses = []
      while primeiro <= ultimo
        meses << primeiro
        primeiro = primeiro.next_month
      end
      meses
    end

    def self.conferir_meses(historico, meses)
      falta = meses.find { |mes| !historico.key?(mes) }
      return unless falta

      raise Entrada::EntradaInvalida, "No mês a mês, falta #{Formato.mes(falta)} (use 0 se não houve receita)."
    end

    def self.soma(historico, meses, campo) = meses.sum { |mes| historico.fetch(mes).public_send(campo) }

    private_class_method :totais, :meses, :mes, :do_ano, :meses_entre, :conferir_meses, :soma
  end
end
