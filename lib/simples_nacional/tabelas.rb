# frozen_string_literal: true

require "date"
require "yaml"

module SimplesNacional
  module Tabelas
    PASTA = File.expand_path("../../data/anexos", __dir__)

    CAMPOS = %w[anexo nome fonte redacao vigencia conferido_em faixas].freeze

    QUANTIDADE_DE_FAIXAS = 6

    NUMERO = /\A\d+\.\d{2}\z/

    LOCAIS = %w[ICMS ISS IBS].freeze

    class TabelaInvalida < StandardError; end

    Faixa = Data.define(:numero, :ate, :aliquota, :deduzir, :reparticao, :teto_iss)
    Anexo = Data.define(:numero, :nome, :fonte, :redacao, :vigencia, :conferido_em, :faixas)

    def self.todas(pasta)
      Dir[File.join(pasta, "*.yml")].to_h do |arquivo|
        anexo = ler(arquivo)
        [anexo.numero, anexo]
      end
    end

    def self.ler(arquivo)
      dados = YAML.safe_load_file(arquivo)
      problema = dados.is_a?(Hash) ? conferir_campos(dados) || conferir_faixas(dados["faixas"]) : "não é um mapa"
      raise TabelaInvalida, "#{File.basename(arquivo)}: #{problema}" if problema

      montar_anexo(dados)
    rescue Psych::DisallowedClass
      raise TabelaInvalida, "#{File.basename(arquivo)}: escreva as datas entre aspas, como \"2018-01-01\""
    end

    def self.conferir_campos(dados)
      faltando = CAMPOS.select { |campo| dados[campo].to_s.strip.empty? }
      return "falta #{faltando.join(', ')}" if faltando.any?
      return "anexo precisa ser um número de 1 a 5" unless [1, 2, 3, 4, 5].include?(dados["anexo"])
      return "a fonte precisa ser um link https" unless dados["fonte"].to_s.start_with?("https://")

      "vigencia e conferido_em precisam ser datas (AAAA-MM-DD)" unless datas?(dados["vigencia"], dados["conferido_em"])
    end

    def self.datas?(*textos)
      textos.each { |texto| Date.iso8601(texto.to_s) }
      true
    rescue Date::Error
      false
    end

    def self.conferir_faixas(faixas)
      return "faixas precisa ser uma lista com #{QUANTIDADE_DE_FAIXAS} faixas" unless lista_de_faixas?(faixas)
      return "use números como \"5940.00\", entre aspas" unless numeros_validos?(faixas)
      return "as faixas precisam estar em ordem crescente" unless em_ordem_crescente?(faixas)

      conferir_reparticoes(faixas)
    end

    def self.conferir_reparticoes(faixas)
      return "a reparticao de cada faixa precisa somar 100.00" unless faixas.all? { |faixa| soma_cem?(faixa) }

      "a 6ª faixa não pode ter ICMS, ISS nem IBS na reparticao" if faixas.last["reparticao"].keys.intersect?(LOCAIS)
    end

    def self.soma_cem?(faixa)
      [faixa["reparticao"], faixa["teto_iss"]].compact.all? do |percentuais|
        percentuais.values.sum { |valor| Rational(valor) } == 100
      end
    end

    def self.lista_de_faixas?(faixas)
      faixas.is_a?(Array) && faixas.size == QUANTIDADE_DE_FAIXAS &&
        faixas.all? { |faixa| faixa.is_a?(Hash) && faixa["reparticao"].is_a?(Hash) }
    end

    def self.numeros_validos?(faixas)
      valores = faixas.flat_map do |faixa|
        faixa.values_at("ate", "aliquota", "deduzir") + faixa["reparticao"].values + faixa["teto_iss"].to_h.values
      end
      valores.all? { |valor| NUMERO.match?(valor.to_s) }
    end

    def self.em_ordem_crescente?(faixas)
      limites = faixas.map { |faixa| Rational(faixa["ate"]) }
      limites.each_cons(2).all? { |menor, maior| menor < maior }
    end

    def self.montar_anexo(dados)
      Anexo.new(numero: dados["anexo"], nome: dados["nome"], fonte: dados["fonte"], redacao: dados["redacao"],
                vigencia: Date.iso8601(dados["vigencia"]), conferido_em: Date.iso8601(dados["conferido_em"]),
                faixas: montar_faixas(dados["faixas"]))
    end

    def self.montar_faixas(faixas)
      faixas.each_with_index.map do |faixa, indice|
        teto_iss = faixa["teto_iss"] && percentuais(faixa["teto_iss"])
        Faixa.new(numero: indice + 1, ate: Rational(faixa["ate"]),
                  aliquota: Rational(faixa["aliquota"]) / 100, deduzir: Rational(faixa["deduzir"]),
                  reparticao: percentuais(faixa["reparticao"]), teto_iss: teto_iss)
      end
    end

    def self.percentuais(textos) = textos.transform_values { |texto| Rational(texto) / 100 }

    private_class_method :conferir_campos, :datas?, :conferir_faixas, :conferir_reparticoes, :soma_cem?,
                         :lista_de_faixas?, :numeros_validos?, :em_ordem_crescente?, :montar_anexo, :montar_faixas,
                         :percentuais
  end
end
