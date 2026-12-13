# frozen_string_literal: true

require "yaml"

module SimplesNacional
  module Sublimite
    ARQUIVO = File.expand_path("../../data/sublimite.yml", __dir__)

    VALOR = 360_000_000

    TOLERANCIA = Rational(6, 5)

    Situacao = Data.define(:local, :fracao_sublimite, :fracao_limite, :sublimite, :limite, :receita_ano, :motivo,
                           :exclusao)

    NO_DAS = Situacao.new(local: :no_das, fracao_sublimite: 0, fracao_limite: 0, sublimite: VALOR,
                          limite: Entrada::LIMITE, receita_ano: nil, motivo: :abaixo, exclusao: nil)

    def self.situacao(dados)
      base = do_ano(dados)
      receita_ano = ReceitaDoAno.calcular(dados, base)
      return base if receita_ano.nil?

      ReceitaDoAno.conferir_ano_anterior(dados, receita_ano)
      base = Limite.aplicar(dados, base.with(receita_ano:))
      base.motivo == :ano_anterior ? base : no_ano(dados, base)
    end

    def self.do_ano(dados)
      ano = dados.periodo.year
      base = NO_DAS.with(sublimite: proporcional(valor(ano), ano, dados.inicio),
                         limite: proporcional(Entrada::LIMITE, ano, dados.inicio))
      passou_no_ano_anterior?(dados, ano - 1) ? base.with(local: :fora, motivo: :ano_anterior) : base
    end

    def self.no_ano(dados, base)
      total = base.receita_ano + dados.interno.do_mes
      motivo = motivo_fora(dados, base, total)
      return base.with(local: :fora, motivo:) if motivo
      return base if total <= base.sublimite

      acima(dados, base.with(motivo: total > base.sublimite * TOLERANCIA ? :muito_acima : :pouco_acima), total)
    end

    def self.acima(dados, base, total)
      mes = dados.interno.do_mes
      return base unless dados.regras.majora_excesso && mes.positive?

      parte = [total, base.limite].min - [base.receita_ano, base.sublimite].max
      base.with(fracao_sublimite: Rational([parte, 0].max, mes))
    end

    def self.motivo_fora(dados, base, total)
      tolerancia = base.sublimite * TOLERANCIA
      return :inicio if inicio_no_ano?(dados) && total > tolerancia

      :excesso if base.receita_ano > tolerancia
    end

    def self.proporcional(valor, ano, inicio)
      return valor unless inicio&.year == ano

      valor * (13 - inicio.month) / 12
    end

    def self.inicio_no_ano?(dados) = dados.inicio&.year == dados.periodo.year

    def self.passou_no_ano_anterior?(dados, ano)
      receita = dados.receita_ano_anterior
      return false if receita.nil? || dados.inicio&.year.to_i > ano

      Limite.conferir_ano_anterior(receita, ano, dados.inicio)
      receita > proporcional(valor(ano), ano, dados.inicio)
    end

    def self.anos = @anos ||= ler(ARQUIVO)

    def self.ler(arquivo)
      YAML.safe_load_file(arquivo)["anos"].transform_values do |ano|
        valor = (Rational(ano["valor"]) * 100).to_i
        raise "#{File.basename(arquivo)}: só o sublimite de R$ 3.600.000,00 tem a fórmula" unless valor == VALOR

        { valor:, ato: ano["ato"], fonte: ano["fonte"] }
      end
    end

    def self.valor(ano) = anos.fetch(ano)[:valor]

    private_class_method :do_ano, :no_ano, :acima, :motivo_fora, :passou_no_ano_anterior?
  end
end
