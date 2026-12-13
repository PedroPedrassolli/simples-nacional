# frozen_string_literal: true

module SimplesNacional
  module Formato
    MESES = %w[janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro].freeze

    def self.reais(centavos)
      inteiro, resto = centavos.round(half: :up).divmod(100)
      milhares = inteiro.to_s.reverse.scan(/\d{1,3}/).join(".").reverse
      "R$ #{milhares},#{resto.to_s.rjust(2, '0')}"
    end

    def self.reais_exatos(centavos)
      return reais(centavos) if (centavos % 1).zero?

      inteiro, resto = (centavos * 10).round(half: :up).divmod(1000)
      "#{reais(inteiro * 100).delete_suffix(',00')},#{resto.to_s.rjust(3, '0')}"
    end

    def self.data(dia) = dia.strftime("%d/%m/%Y")

    def self.mes(data) = "#{MESES[data.month - 1]} de #{data.year}"

    def self.percentual(fracao, casas = 2)
      escala = 10**casas
      inteiro, decimais = (fracao * 100 * escala).floor.divmod(escala)
      "#{inteiro},#{decimais.to_s.rjust(casas, '0')}%"
    end

    def self.decimal(fracao, casas = 4) = percentual(fracao / 100, casas).delete_suffix("%")

    FEMININOS = %w[CBS Cofins CPP CSLL].freeze

    def self.lista(nomes, artigo = "o")
      juntar(nomes.map do |nome|
        feminino = { "o" => "a", "do" => "da" }.fetch(artigo)
        "#{FEMININOS.include?(nome) ? feminino : artigo} #{nome}"
      end)
    end

    def self.frase(texto) = texto.sub(/\A./, &:upcase)

    def self.juntar(partes)
      return partes.first if partes.size == 1

      "#{partes[0..-2].join(', ')} e #{partes.last}"
    end
  end
end
