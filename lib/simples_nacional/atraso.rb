# frozen_string_literal: true

require "date"
require "json"
require "yaml"

module SimplesNacional
  module Atraso
    ARQUIVO = File.expand_path("../../data/selic.yml", __dir__)
    FONTE = "LC 123/2006, art. 35; Res. CGSN 140/2018, art. 40, §§ 2º e 3º; Lei 9.430/1996, arts. 5º, § 3º, e 61"

    MULTA_POR_DIA = Rational(33, 10_000)
    MULTA_MAXIMA = Rational(20, 100)
    JUROS_DO_MES_DO_PAGAMENTO = Rational(1, 100)

    FERIADOS = [[1, 1], [4, 21], [5, 1], [9, 7], [10, 12], [11, 2], [11, 15], [11, 20], [12, 25]].freeze

    Resultado = Data.define(:vencimento, :pagamento, :dias, :multa_percentual, :multa, :selic, :juros_percentual,
                            :juros, :total, :meses_de_juros, :sem_selic)

    def self.conferir(texto, periodo)
      return if texto.nil?

      data = data(texto)
      raise Entrada::EntradaInvalida, "Informe a data do pagamento no formato AAAA-MM-DD, como 2026-12-21." unless data
      unless data > fim_do_mes(periodo) && data.year <= periodo.year + 10
        raise Entrada::EntradaInvalida, "A data do pagamento precisa ser depois do mês de apuração " \
                                        "(#{Formato.mes(periodo)}) e no máximo 10 anos depois."
      end

      data
    end

    def self.data(texto)
      ano, mes, dia = /\A(\d{4})-(\d{2})-(\d{2})\z/.match(texto.to_s.scrub)&.captures&.map(&:to_i)
      Date.new(ano, mes, dia) if ano && Date.valid_date?(ano, mes, dia)
    end

    def self.fim_do_mes(periodo) = periodo.next_month - 1

    def self.vencimento(periodo)
      dia = periodo.next_month + 19
      dia += 1 until util?(dia)
      dia
    end

    def self.util?(data) = !data.saturday? && !data.sunday? && !FERIADOS.include?([data.month, data.day])

    def self.calcular(valor, periodo, pagamento)
      return if pagamento.nil?

      vencimento = vencimento(periodo)
      percentuais = percentuais(vencimento, pagamento)
      multa, juros = percentuais.values_at(:multa_percentual, :juros_percentual).map do |percentual|
        (valor * percentual).round(half: :up)
      end
      Resultado.new(vencimento:, pagamento:, multa:, juros:, total: valor + multa + juros, **percentuais)
    end

    def self.percentuais(vencimento, pagamento)
      dias = [(pagamento - vencimento).to_i, 0].max
      meses = meses_de_juros(vencimento, pagamento)
      selic = meses.sum { |mes| taxas.fetch(mes, 0) }
      { dias:, multa_percentual: [MULTA_POR_DIA * dias, MULTA_MAXIMA].min, meses_de_juros: meses, selic:,
        juros_percentual: selic + juros_do_mes_do_pagamento(vencimento, pagamento),
        sem_selic: meses.reject { |mes| taxas.key?(mes) } }
    end

    def self.juros_do_mes_do_pagamento(vencimento, pagamento)
      pagamento.strftime("%Y-%m") > vencimento.strftime("%Y-%m") ? JUROS_DO_MES_DO_PAGAMENTO : 0
    end

    def self.meses_de_juros(vencimento, pagamento)
      mes = Date.new(vencimento.year, vencimento.month, 1).next_month
      ultimo = Date.new(pagamento.year, pagamento.month, 1).prev_month
      meses = []
      while mes <= ultimo
        meses << mes.strftime("%Y-%m")
        mes = mes.next_month
      end
      meses
    end

    def self.taxas = @taxas ||= ler(ARQUIVO)

    def self.ler(arquivo)
      YAML.safe_load_file(arquivo)["meses"].to_h { |mes, taxa| [mes, Rational(taxa) / 100] }
    end

    def self.yaml_da_serie(json, conferido_em)
      meses = meses_fechados(JSON.parse(json), conferido_em[0, 7])
      linhas = meses.sort.map { |mes, taxa| %(  "#{mes}": "#{taxa}") }
      "fonte: https://api.bcb.gov.br/dados/serie/bcdata.sgs.4390/dados?formato=json\n" \
        "conferido_em: \"#{conferido_em}\"\nmeses:\n#{linhas.join("\n")}\n"
    end

    def self.meses_fechados(serie, mes_aberto)
      meses = serie.to_h do |linha|
        dia, mes, ano = linha.fetch("data").split("/")
        raise ArgumentError, "data inesperada: #{linha}" unless dia == "01" && /\A\d+\.\d+\z/.match?(linha["valor"])

        ["#{ano}-#{mes}", linha["valor"]]
      end
      meses.reject { |mes, _taxa| mes >= mes_aberto }
    end

    private_class_method :data, :fim_do_mes, :percentuais, :juros_do_mes_do_pagamento, :meses_de_juros, :ler,
                         :meses_fechados
  end
end
