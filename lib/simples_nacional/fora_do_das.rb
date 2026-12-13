# frozen_string_literal: true

module SimplesNacional
  module ForaDoDas
    Informado = Data.define(:aliquota_iss, :aliquota_icms, :creditos_icms, :aliquota_ibs, :creditos_ibs,
                            :aliquota_cbs, :creditos_cbs, :folha_empregados, :pro_labore, :rat, :fap,
                            :st_valor, :st_ipi, :st_mva, :st_aliquota_interna, :st_aliquota_propria,
                            :difal_valor, :difal_aliquota_interna, :difal_aliquota_interestadual)

    VAZIO = Informado.new(**Informado.members.to_h { |campo| [campo, nil] })

    NOMES = { aliquota_iss: "A alíquota do ISS", aliquota_icms: "A alíquota do ICMS", aliquota_ibs: "A alíquota do IBS",
              aliquota_cbs: "A alíquota da CBS", creditos_icms: "A soma dos créditos de ICMS",
              creditos_ibs: "A soma dos créditos de IBS", creditos_cbs: "A soma dos créditos de CBS",
              folha_empregados: "A folha dos empregados", pro_labore: "A retirada de pró-labore",
              st_valor: "A venda com substituição tributária", st_ipi: "A soma do IPI e dos encargos da venda",
              st_mva: "A MVA", st_aliquota_interna: "A alíquota interna do ICMS no destino",
              st_aliquota_propria: "A alíquota do ICMS da operação própria",
              difal_valor: "A soma das compras de outros estados", difal_aliquota_interna: "A alíquota interna do ICMS",
              difal_aliquota_interestadual: "A alíquota interestadual do ICMS" }.freeze

    ISS_MAXIMO = Rational(5, 100)
    FAP = (Rational(1, 2)..2)

    Estimativa = Data.define(:tributo, :base, :valor, :texto, :falta, :fonte)

    def self.conferir(valores)
      valores = (valores || {}).to_h
      sobra = valores.keys - Informado.members
      raise Entrada::EntradaInvalida, "Campo desconhecido fora do DAS: #{sobra.first}." if sobra.any?

      dados = VAZIO.with(**valores)
      conferir_aliquotas(dados)
      conferir_valores(dados)
      conferir_cpp(dados)
      dados
    end

    def self.conferir_aliquotas(dados)
      { aliquota_iss: ISS_MAXIMO, aliquota_icms: 1, aliquota_ibs: 1, aliquota_cbs: 1, st_mva: 5,
        st_aliquota_interna: 1, st_aliquota_propria: 1, difal_aliquota_interna: 1,
        difal_aliquota_interestadual: 1 }.each do |campo, maximo|
        valor = dados.public_send(campo)
        next if valor.nil? || (valor.is_a?(Rational) && valor.positive? && valor <= maximo)

        raise Entrada::EntradaInvalida, "#{NOMES.fetch(campo)} precisa ser maior que zero e no máximo " \
                                        "#{Formato.percentual(maximo)}."
      end
    end

    def self.conferir_valores(dados)
      %i[creditos_icms creditos_ibs creditos_cbs folha_empregados pro_labore st_valor st_ipi
         difal_valor].each do |campo|
        valor = dados.public_send(campo)
        Entrada.conferir_valor(valor, NOMES.fetch(campo)) unless valor.nil?
      end
    end

    def self.conferir_cpp(dados)
      raise Entrada::EntradaInvalida, "O RAT precisa ser 1, 2 ou 3 (%)." unless [nil, 1, 2, 3].include?(dados.rat)
      return if dados.fap.nil? || (dados.fap.is_a?(Rational) && FAP.cover?(dados.fap))

      raise Entrada::EntradaInvalida, "O FAP precisa estar entre 0,5 e 2,0 (Lei 10.666/2003, art. 10)."
    end

    def self.estimar(dados, apuradas)
      informado = dados.fora_do_das
      local_fora = dados.situacao.local == :fora
      [(Locais.iss(apuradas, informado) if local_fora),
       (Locais.icms(apuradas, informado) if local_fora),
       (Locais.ibs(apuradas, informado) if local_fora || dados.ibs_cbs_fora),
       (Locais.cbs(apuradas, informado) if dados.ibs_cbs_fora),
       Cpp.estimar(apuradas, informado), Substituicao.estimar(informado), Difal.estimar(informado)].compact
    end

    def self.base(apuradas, tributo)
      apuradas.sum do |apurada|
        tem = apurada.tabela.faixas.first.reparticao.key?(tributo) ||
              apurada.atividade.tipo.de_outro_anexo.key?(tributo)
        tem && !apurada.tirados.include?(tributo) ? apurada.atividade.receita : 0
      end
    end

    private_class_method :conferir_aliquotas, :conferir_valores, :conferir_cpp
  end
end
