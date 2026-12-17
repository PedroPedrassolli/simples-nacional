# frozen_string_literal: true

require "json"
require "uri"
require "webrick"

class Arquivos < WEBrick::HTTPServlet::FileHandler
  COMPRIMIDOS = { "br" => ".br", "gzip" => ".gz" }.freeze

  def do_GET(requisicao, resposta) # rubocop:disable Naming/MethodName
    super
    return unless resposta.status == 200 && resposta.body.is_a?(File)

    resposta["Vary"] = "Accept-Encoding"
    codificacao, extensao = comprimido_aceito(requisicao, resposta.body.path)
    trocar_corpo(resposta, codificacao, resposta.body.path + extensao) if codificacao
  end

  private

  def comprimido_aceito(requisicao, caminho)
    aceitos = requisicao["Accept-Encoding"].to_s
    COMPRIMIDOS.find do |codificacao, extensao|
      aceitos.include?(codificacao) && File.file?(caminho + extensao)
    end
  end

  def trocar_corpo(resposta, codificacao, arquivo)
    resposta.body.close
    resposta.body = File.open(arquivo, "rb")
    resposta["Content-Encoding"] = codificacao
    resposta["Content-Length"] = File.size(arquivo)
  end
end

raiz = File.expand_path(ARGV.fetch(0))
cabecalhos = JSON.parse(File.read("cabecalhos.json")).map do |regra|
  [Regexp.new("\\A#{regra['caminho']}\\z"), regra["cabecalhos"]]
end

servidor = WEBrick::HTTPServer.new(
  Port: Integer(ENV.fetch("PORT", "8080")),
  ServerSoftware: "simples-nacional",
  AccessLog: [],
  RequestCallback: lambda do |requisicao, resposta|
    cabecalhos.each do |padrao, valores|
      valores.each { |nome, valor| resposta[nome] = valor } if padrao.match?(requisicao.path)
    end
  end
)
servidor.mount("/", Arquivos, raiz, FancyIndexing: false)

Dir["api/*.rb"].each do |arquivo|
  load File.expand_path(arquivo)
  handler = Object.send(:remove_const, :Handler)
  rota = "/api/#{File.basename(arquivo, '.rb')}"
  servidor.mount_proc(rota) do |requisicao, resposta|
    consulta = URI.decode_www_form(requisicao.query_string.to_s).to_h
    requisicao.define_singleton_method(:query) { consulta }
    handler.call(requisicao, resposta)
  end
end

trap("TERM") { servidor.shutdown }
servidor.start
