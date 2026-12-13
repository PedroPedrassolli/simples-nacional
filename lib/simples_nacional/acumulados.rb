# frozen_string_literal: true

module SimplesNacional
  module Acumulados
    def self.todos(valores, lista, contexto)
      { interno: mercado(valores[:rbt12], lista.reject(&:exportacao?), contexto),
        exportacao: mercado(valores[:rbt12_exportacao], lista.select(&:exportacao?), contexto, exportacao: true),
        folha: folha(valores[:folha12], lista, contexto) }
    end

    def self.mercado(valor, atividades, contexto, exportacao: false)
      do_mes = atividades.sum(&:receita)
      sem_informar = sem_informar(do_mes, contexto)
      return Entrada::Mercado.new(informada: nil, anualizada: sem_informar, do_mes:) if sem_informar
      return Entrada::Mercado.new(informada: nil, anualizada: 0, do_mes:) if valor.nil? && exportacao && do_mes.zero?

      valor = informado(valor, nome_do_mercado(contexto, exportacao))
      Entrada::Mercado.new(informada: valor, anualizada: anualizar(valor, contexto), do_mes:)
    end

    def self.sem_informar(do_mes, contexto)
      meses, primeira, = contexto
      return 0 if primeira

      do_mes * 12 if meses&.zero?
    end

    def self.nome_do_mercado(contexto, exportacao)
      meses, _primeira, periodo, regras = contexto
      nome = InicioDeAtividade.nome_da_receita(meses, periodo, regras)
      exportacao ? nome.sub("a receita bruta", "a receita de exportação") : nome
    end

    def self.folha(valor, atividades, contexto)
      meses, primeira, periodo, regras = contexto
      return if primeira || atividades.none? { |atividade| atividade.tipo.anexo == :fator_r }

      valor = informado(valor, InicioDeAtividade.nome_da_folha(meses, periodo, regras), "Para usar o Fator R, informe")
      Entrada::Folha.new(informada: valor, anualizada: anualizar(valor, contexto))
    end

    def self.informado(valor, nome, pedido = "Informe")
      raise Entrada::EntradaInvalida, "#{pedido} #{nome}." if valor.nil?

      Entrada.conferir_valor(valor, nome.sub(/\A./, &:upcase))
      valor
    end

    def self.anualizar(valor, contexto)
      meses, _primeira, _periodo, regras = contexto
      meses ? InicioDeAtividade.anualizar(valor, meses, regras) : valor
    end

    private_class_method :sem_informar, :nome_do_mercado, :informado, :anualizar
  end
end
