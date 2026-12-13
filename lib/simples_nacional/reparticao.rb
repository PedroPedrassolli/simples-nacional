# frozen_string_literal: true

module SimplesNacional
  module Reparticao
    TETO_ISS = Rational(5, 100)

    def self.percentuais(anexo, faixa, rbt12, efetiva, situacao = Sublimite::NO_DAS)
      sub = situacao.fracao_sublimite
      lim = situacao.fracao_limite
      partes = [[1 - sub - lim, normais(anexo, faixa, rbt12, efetiva, situacao.local)]]
      partes << [sub, acima_do_sublimite(anexo, faixa, efetiva)] if sub.positive?
      partes << [lim, acima_do_limite(anexo, situacao.local)] if lim.positive?
      ordenar(misturar(partes), anexo)
    end

    def self.normais(anexo, faixa, rbt12, efetiva, local)
      return federais(faixa, efetiva) if local == :fora && faixa.numero == 6

      todos = com_teto_do_iss(federais(faixa, efetiva).merge(locais(anexo, faixa, rbt12, efetiva)), faixa)
      local == :fora ? todos.except(*Tabelas::LOCAIS) : todos
    end

    def self.acima_do_sublimite(anexo, faixa, efetiva)
      com_teto_do_iss(federais(faixa, efetiva).merge(locais_majorados(anexo)), faixa)
    end

    def self.acima_do_limite(anexo, local)
      sexta = anexo.faixas.last
      federais = federais(sexta, Calculo.aliquota_efetiva(sexta, Entrada::LIMITE))
      local == :fora ? federais : com_teto_do_iss(federais.merge(locais_majorados(anexo)), sexta)
    end

    def self.misturar(partes)
      partes.each_with_object(Hash.new(0)) do |(parte, percentuais), soma|
        percentuais.each { |nome, percentual| soma[nome] += parte * percentual }
      end
    end

    def self.ordenar(percentuais, anexo)
      ordem = anexo.faixas.first.reparticao.keys
      percentuais.sort_by { |nome, _| ordem.index(nome) || ordem.size }.to_h
    end

    def self.federais(faixa, efetiva) = faixa.reparticao.except(*Tabelas::LOCAIS).transform_values { efetiva * _1 }

    def self.locais_do(anexo) = anexo.faixas.first.reparticao.keys & Tabelas::LOCAIS

    def self.locais(anexo, faixa, rbt12, efetiva)
      if faixa.numero == 6
        faixa = anexo.faixas[4]
        efetiva = Calculo.aliquota_efetiva(faixa, rbt12)
      end
      locais_do(anexo).to_h { |nome| [nome, efetiva * faixa.reparticao.fetch(nome)] }
    end

    def self.locais_majorados(anexo)
      quinta = anexo.faixas[4]
      efetiva = Calculo.aliquota_efetiva(quinta, Sublimite::VALOR)
      locais_do(anexo).to_h { |nome| [nome, efetiva * quinta.reparticao.fetch(nome)] }
    end

    def self.com_teto_do_iss(percentuais, faixa)
      iss = percentuais["ISS"]
      return percentuais if iss.nil? || iss <= TETO_ISS

      pesos = faixa.teto_iss || pesos_da_faixa(faixa)
      fixos = percentuais.except("ISS", *pesos.keys)
      resto = percentuais.values.sum - TETO_ISS - fixos.values.sum
      pesos.transform_values { |peso| resto * peso }.merge(fixos, "ISS" => TETO_ISS)
    end

    def self.pesos_da_faixa(faixa)
      recebem = faixa.reparticao.except("ICMS", "ISS")
      soma = recebem.values.sum
      recebem.transform_values { |parte| parte / soma }
    end

    private_class_method :normais, :acima_do_sublimite, :acima_do_limite, :misturar, :ordenar, :federais,
                         :com_teto_do_iss, :pesos_da_faixa
  end
end
