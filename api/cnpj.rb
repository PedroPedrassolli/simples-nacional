# frozen_string_literal: true

require "json"
require "br_validators"
require "br_validators/consulta"

module CnpjApi
  FONTE = "BrasilAPI (dados públicos do CNPJ na Receita Federal)"

  def self.responder(cnpj)
    return [400, { erro: "CNPJ inválido: confira os números." }] unless BrValidators::CNPJ.valid?(cnpj)

    dados = BrValidators::Consulta.cnpj(cnpj)
    return [404, { erro: "Esse CNPJ não foi encontrado na BrasilAPI." }] unless dados

    [200, corpo(cnpj, dados)]
  rescue BrValidators::Consulta::Erro
    [502, { erro: "Não deu para consultar o CNPJ agora. Tente de novo em instantes." }]
  end

  def self.corpo(cnpj, dados)
    {
      cnpj: BrValidators::CNPJ.format(cnpj),
      razao_social: dados["razao_social"],
      situacao: dados["descricao_situacao_cadastral"],
      cnae: { codigo: cnae(dados["cnae_fiscal"]), descricao: dados["cnae_fiscal_descricao"] },
      simples: simples(dados),
      fonte: FONTE
    }
  end

  def self.cnae(codigo)
    return nil unless codigo

    texto = codigo.to_s.rjust(7, "0")
    "#{texto[0, 4]}-#{texto[4]}/#{texto[5, 2]}"
  end

  def self.simples(dados)
    {
      optante: dados["opcao_pelo_simples"] == true,
      desde: data(dados["data_opcao_pelo_simples"]),
      excluida_em: data(dados["data_exclusao_do_simples"])
    }
  end

  def self.data(texto)
    ano, mes, dia = texto.to_s.match(/\A(\d{4})-(\d{2})-(\d{2})\z/)&.captures
    ano && "#{dia}/#{mes}/#{ano}"
  end
end

Handler = proc do |request, response|
  status, corpo = CnpjApi.responder(request.query["cnpj"].to_s.dup.force_encoding(Encoding::UTF_8))
  response.status = status
  response["Content-Type"] = "application/json; charset=utf-8"
  response["Cache-Control"] = "public, max-age=0, s-maxage=86400" if status == 200
  response.body = JSON.generate(corpo)
end
