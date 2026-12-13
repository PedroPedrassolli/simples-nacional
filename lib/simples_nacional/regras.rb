# frozen_string_literal: true

module SimplesNacional
  module Regras
    Ano = Data.define(:ano, :pasta, :res, :rbt12_sem_o_mes_anterior, :majora_excesso, :meses_na_primeira_faixa,
                      :tira_na_exportacao, :tira_no_monofasico, :anexo_da_industria, :ibs_cbs_por_fora)

    DE_2026 = Ano.new(
      ano: 2026, pasta: "2026", res: "Res. CGSN 140/2018",
      rbt12_sem_o_mes_anterior: false, majora_excesso: true, meses_na_primeira_faixa: 0,
      tira_na_exportacao: %w[Cofins PIS/Pasep IPI ICMS ISS], tira_no_monofasico: %w[Cofins PIS/Pasep],
      anexo_da_industria: 2, ibs_cbs_por_fora: false
    )

    DE_2027 = Ano.new(
      ano: 2027, pasta: "2027-2028", res: "Res. CGSN 140/2018 (redação da Res. CGSN 190/2026)",
      rbt12_sem_o_mes_anterior: true, majora_excesso: false, meses_na_primeira_faixa: 2,
      tira_na_exportacao: %w[CBS IBS IPI ICMS ISS], tira_no_monofasico: %w[CBS IBS],
      anexo_da_industria: 1, ibs_cbs_por_fora: true
    )

    ANOS = { 2026 => DE_2026, 2027 => DE_2027, 2028 => DE_2027.with(ano: 2028) }.freeze

    def self.do_ano(ano) = ANOS[ano]

    def self.tabelas(regras)
      @tabelas ||= {}
      @tabelas[regras.pasta] ||= Tabelas.todas(File.join(Tabelas::PASTA, regras.pasta))
    end
  end
end
