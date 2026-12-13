# frozen_string_literal: true

module SimplesNacional
  module InicioDeAtividade
    def self.meses(meses, regras)
      limite = regras.rbt12_sem_o_mes_anterior ? 13 : 12
      meses < limite ? meses : nil
    end

    def self.primeira_faixa?(meses, regras) = !meses.nil? && meses < regras.meses_na_primeira_faixa

    def self.divisor(meses, regras) = regras.rbt12_sem_o_mes_anterior ? meses - 1 : meses

    def self.anualizar(valor, meses, regras)
      divisor = divisor(meses, regras)
      divisor.zero? ? valor * 12 : Rational(valor * 12, divisor)
    end

    def self.nome_da_receita(meses, periodo, regras)
      return "a receita bruta dos 12 meses anteriores (RBT12)" if meses.nil? && !regras.rbt12_sem_o_mes_anterior
      return "a receita bruta dos 12 meses antes do mês anterior (RBT12)" if meses.nil?

      "a receita bruta desde o início das atividades (#{antes(meses, periodo, regras)})"
    end

    def self.nome_da_folha(meses, periodo, regras)
      return "a folha de salários dos 12 meses da RBT12" if meses.nil?
      return "a folha de salários do mês" if divisor(meses, regras).zero?

      "a folha de salários desde o início das atividades (#{antes(meses, periodo, regras)})"
    end

    def self.antes(meses, periodo, regras)
      divisor = divisor(meses, regras)
      quantos = divisor == 1 ? "o mês" : "os #{divisor} meses"
      return "#{quantos} antes de #{Formato.mes(periodo)}" unless regras.rbt12_sem_o_mes_anterior

      "#{quantos} antes de #{Formato.mes(periodo.prev_month)}"
    end

    private_class_method :antes
  end
end
