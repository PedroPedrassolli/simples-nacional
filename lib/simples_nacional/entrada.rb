# frozen_string_literal: true

require "date"

module SimplesNacional
  module Entrada
    LIMITE = 480_000_000
    TETO = LIMITE

    MES = /\A(\d{4})-(\d{2})\z/

    class EntradaInvalida < ArgumentError; end

    Mercado = Data.define(:informada, :anualizada, :do_mes)

    Folha = Data.define(:informada, :anualizada)

    Dados = Data.define(:periodo, :regras, :inicio, :meses, :primeira_faixa, :atividades, :interno, :exportacao,
                        :folha, :receita_ano, :receita_ano_anterior, :receita_mes_anterior, :receita_ano_exportacao,
                        :historico, :ibs_cbs_fora, :fora_do_das, :valores_fixos, :pagamento, :situacao,
                        :situacao_exportacao)

    ANEXOS = { 1 => "revenda", 2 => "industria", 3 => "servicos_3", 4 => "servicos_4", 5 => "servicos_5",
               fator_r: "fator_r" }.freeze

    def self.conferir(periodo:, atividades: nil, anexo: nil, receita_mes: nil, rbt12: nil, rbt12_exportacao: nil,
                      folha12: nil, inicio: nil, receita_ano: nil, receita_ano_anterior: nil, receita_mes_anterior: nil,
                      receita_ano_exportacao: nil, historico: nil, ibs_cbs_fora: false, fora_do_das: {},
                      valores_fixos: {}, pagamento: nil)
      periodo, regras = mes_de_apuracao(periodo)
      inicio, meses = inicio_de_atividade(inicio, periodo, regras)
      lista = AtividadesInformadas.conferir(atividades || do_anexo(anexo, receita_mes, regras), regras)
      valores = { rbt12:, rbt12_exportacao:, folha12:, receita_ano:, receita_mes_anterior:, receita_ano_exportacao: }
      valores, janela = Historico.de_entrada(historico, valores, periodo, regras, inicio) if historico
      dados = montar({ periodo:, regras:, inicio:, meses: }, lista, valores)
      dados = dados.with(receita_ano_anterior: opcional(receita_ano_anterior, "A receita do ano anterior"),
                         historico: janela, ibs_cbs_fora: conferir_ibs_cbs(ibs_cbs_fora, regras),
                         **extras(fora_do_das, valores_fixos, pagamento, periodo))
      com_limites(dados)
    end

    def self.extras(fora_do_das, valores_fixos, pagamento, periodo)
      { fora_do_das: ForaDoDas.conferir(fora_do_das), valores_fixos: ValoresFixos.conferir(valores_fixos),
        pagamento: Atraso.conferir(pagamento, periodo) }
    end

    def self.com_limites(dados)
      dados = dados.with(situacao: Sublimite.situacao(dados))
      dados.with(situacao_exportacao: LimiteDaExportacao.situacao(dados))
    end

    def self.montar(base, lista, valores)
      primeira = InicioDeAtividade.primeira_faixa?(base[:meses], base[:regras])
      contexto = [base[:meses], primeira, base[:periodo], base[:regras]]
      campos = { primeira_faixa: primeira, atividades: lista, receita_ano_anterior: nil, historico: nil,
                 receita_ano: opcional(valores[:receita_ano], "A receita do ano até o mês anterior"),
                 receita_mes_anterior: opcional(valores[:receita_mes_anterior], "A receita do mês anterior"),
                 receita_ano_exportacao: opcional(valores[:receita_ano_exportacao],
                                                  "A receita de exportação do ano até o mês anterior"),
                 ibs_cbs_fora: false, fora_do_das: nil, valores_fixos: {}, pagamento: nil, situacao: nil,
                 situacao_exportacao: nil }
      Dados.new(**base, **Acumulados.todos(valores, lista, contexto), **campos)
    end

    def self.mes_de_apuracao(texto)
      periodo = mes(texto) || raise(EntradaInvalida, "Informe o mês de apuração no formato AAAA-MM, como 2026-03.")
      regras = Regras.do_ano(periodo.year)
      return [periodo, regras] if regras

      raise EntradaInvalida, "A calculadora usa as regras de 2026 a 2028: escolha um mês desses anos. Em 2029 " \
                             "as tabelas mudam de novo (LC 214/2025, art. 519)."
    end

    def self.inicio_de_atividade(texto, periodo, regras)
      return [nil, nil] if texto.nil?

      inicio = mes(texto) || raise(EntradaInvalida, "Informe o início das atividades no formato AAAA-MM, como 2025-11.")
      meses = ((periodo.year * 12) + periodo.month) - ((inicio.year * 12) + inicio.month)
      raise EntradaInvalida, "O início das atividades não pode ser depois do mês de apuração." if meses.negative?

      [inicio, InicioDeAtividade.meses(meses, regras)]
    end

    def self.do_anexo(anexo, receita_mes, regras)
      tipo = ANEXOS[anexo] || raise(EntradaInvalida, "O anexo precisa ser 1, 2, 3, 4, 5 ou :fator_r.")
      opcoes = anexo == 2 && regras.anexo_da_industria != 2 ? ["ipi_mantido"] : []
      [{ tipo:, receita: receita_mes, opcoes: }]
    end

    def self.conferir_ibs_cbs(valor, regras)
      return false unless valor
      return true if regras.ibs_cbs_por_fora

      raise EntradaInvalida, "A opção de pagar o IBS e a CBS fora do DAS só existe a partir de 2027 " \
                             "(Res. CGSN 140/2018, art. 40-C, na redação da Res. CGSN 190/2026)."
    end

    def self.opcional(valor, nome)
      conferir_valor(valor, nome) unless valor.nil?
      valor
    end

    def self.mes(texto)
      ano, numero = MES.match(texto.to_s.scrub)&.captures&.map(&:to_i)
      Date.new(ano, numero, 1) if ano && (1..12).cover?(numero)
    end

    def self.conferir_valor(valor, nome, positivo: false)
      raise EntradaInvalida, "#{nome} precisa ser um número inteiro de centavos." unless valor.is_a?(Integer)
      raise EntradaInvalida, "#{nome} precisa ser maior que zero." if positivo && valor < 1
      raise EntradaInvalida, "#{nome} não pode ser negativa." if valor.negative?
    end

    private_class_method :montar, :extras, :com_limites, :mes_de_apuracao, :inicio_de_atividade, :do_anexo,
                         :conferir_ibs_cbs, :opcional
  end
end
