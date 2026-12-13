# frozen_string_literal: true

module SimplesNacional
  module Atividades
    Tipo = Data.define(:codigo, :nome, :anexo, :tira, :motivo, :de_outro_anexo, :opcoes, :fonte)

    def self.tipo(codigo, nome, anexo, opcoes, fonte, tira: [], motivo: nil, de_outro_anexo: {})
      Tipo.new(codigo:, nome:, anexo:, tira:, motivo:, de_outro_anexo:, opcoes:, fonte:)
    end

    DO_ESTADO = %w[isencao_icms reducao_icms].freeze
    DO_MUNICIPIO = %w[isencao_iss reducao_iss].freeze
    MERCADORIAS = (%w[st_icms monofasico exportacao] + DO_ESTADO).freeze
    SERVICOS = (%w[iss_retido exportacao] + DO_MUNICIPIO).freeze

    TIPOS = [
      tipo("revenda", "Revenda de mercadorias", 1, MERCADORIAS, "LC 123/2006, art. 18, § 4º, I"),
      tipo("industria", "Venda de produtos fabricados pela empresa", :industria, [*MERCADORIAS, "ipi_mantido"],
           "LC 123/2006, art. 18, § 4º, II"),
      tipo("servicos_3", "Serviços do Anexo III", 3, SERVICOS, "LC 123/2006, art. 18, § 4º, III, e § 5º-B"),
      tipo("servicos_4", "Serviços do Anexo IV (obras, limpeza, vigilância, advocacia)", 4, SERVICOS,
           "LC 123/2006, art. 18, § 4º, IV, e § 5º-C"),
      tipo("servicos_5", "Serviços do Anexo V", 5, SERVICOS, "LC 123/2006, art. 18, § 4º, IV, e § 5º-I"),
      tipo("fator_r", "Serviços do Anexo III ou V, pelo Fator R", :fator_r, SERVICOS,
           "LC 123/2006, art. 18, §§ 5º-J, 5º-K e 5º-M"),
      tipo("locacao", "Locação de bens móveis", 3, [], "LC 123/2006, art. 18, § 4º, V",
           tira: ["ISS"], motivo: "locação de bens móveis"),
      tipo("transporte", "Transporte intermunicipal ou interestadual, ou comunicação", 3, ["st_icms", *DO_ESTADO],
           "Res. CGSN 140/2018, art. 25, § 1º, IX",
           tira: ["ISS"], de_outro_anexo: { "ICMS" => 1 }, motivo: "transporte e comunicação pagam ICMS, e não ISS"),
      tipo("industria_iss", "Industrialização com IPI e ISS ao mesmo tempo", 2, SERVICOS,
           "LC 123/2006, art. 18, § 4º, VI; Res. CGSN 140/2018, art. 25, § 1º, VII",
           tira: ["ICMS"], de_outro_anexo: { "ISS" => 3 }, motivo: "a atividade com IPI e ISS paga ISS, e não ICMS")
    ].to_h { |tipo| [tipo.codigo, tipo] }.freeze

    Atividade = Data.define(:tipo, :receita, :opcoes, :reducoes) do
      def initialize(tipo:, receita:, opcoes:, reducoes: {}) = super
      def exportacao? = opcoes.include?("exportacao")
    end

    Opcao = Data.define(:nome, :motivo, :fonte)

    OPCOES = {
      "st_icms" => ["ICMS já pago por substituição tributária ou antecipação",
                    "já pago por substituição tributária ou antecipação",
                    "LC 123/2006, art. 18, § 4º-A, I; %<res>s, art. 25, § 8º"],
      "monofasico" => [nil, "tributação concentrada (monofásica)",
                       "LC 123/2006, art. 18, § 4º-A, I; %<res>s, art. 25, § 6º"],
      "iss_retido" => ["ISS retido pelo tomador", "retido pelo tomador do serviço",
                       "LC 123/2006, art. 18, § 4º-A, II; %<res>s, art. 25, § 9º"],
      "exportacao" => ["Exportação", "exportação",
                       "LC 123/2006, art. 18, §§ 4º-A, IV, e 14; %<res>s, arts. 23 e 25, § 3º"],
      "ipi_mantido" => ["Produto com IPI mantido (Zona Franca de Manaus)", "IPI mantido", "%<res>s, art. 25, § 1º, II"],
      "isencao_icms" => ["Isenção do ICMS dada pelo estado", "isenção dada pelo estado",
                         "LC 123/2006, art. 18, §§ 20 e 20-A; %<res>s, art. 35, I"],
      "reducao_icms" => ["Redução do ICMS dada pelo estado", "redução dada pelo estado",
                         "LC 123/2006, art. 18, §§ 20 e 20-A; %<res>s, art. 35, II"],
      "isencao_iss" => ["Isenção do ISS dada pelo município", "isenção dada pelo município",
                        "LC 123/2006, art. 18, §§ 20 e 20-A; %<res>s, art. 35, I"],
      "reducao_iss" => ["Redução do ISS dada pelo município", "redução dada pelo município",
                        "LC 123/2006, art. 18, §§ 20 e 20-A; %<res>s, art. 35, II"]
    }.freeze

    REDUCOES = { "reducao_icms" => "ICMS", "reducao_iss" => "ISS" }.freeze

    def self.opcao(codigo, regras)
      nome, motivo, fonte = OPCOES.fetch(codigo)
      Opcao.new(nome || nome_do_monofasico(regras), motivo, format(fonte, res: regras.res))
    end

    def self.nome_do_monofasico(regras)
      return "PIS/Pasep e Cofins monofásicos (tributação concentrada)" if regras.tira_no_monofasico.include?("Cofins")

      "IBS e CBS com tributação concentrada (monofásica)"
    end

    def self.tira(atividade, regras)
      (atividade.tipo.tira + atividade.opcoes.flat_map { |codigo| tira_da_opcao(codigo, regras) }).uniq
    end

    def self.tira_da_opcao(codigo, regras)
      case codigo
      when "st_icms", "isencao_icms" then ["ICMS"]
      when "monofasico" then regras.tira_no_monofasico
      when "iss_retido", "isencao_iss" then ["ISS"]
      when "exportacao" then regras.tira_na_exportacao
      else []
      end
    end

    def self.anexo(atividade, regras, fator_r)
      case atividade.tipo.anexo
      when :fator_r then fator_r
      when :industria then atividade.opcoes.include?("ipi_mantido") ? 2 : regras.anexo_da_industria
      else atividade.tipo.anexo
      end
    end

    private_class_method :tipo, :nome_do_monofasico
  end
end
