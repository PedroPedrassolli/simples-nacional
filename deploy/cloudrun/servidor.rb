# frozen_string_literal: true

require "json"
require "uri"
require "webrick"

raiz = File.expand_path(ARGV.fetch(0))
cabecalhos = JSON.parse(File.read("cabecalhos.json")).map do |regra|
  [Regexp.new("\\A#{regra['caminho']}\\z"), regra["cabecalhos"]]
end

servidor = WEBrick::HTTPServer.new(
  Port: Integer(ENV.fetch("PORT", "8080")),
  DocumentRoot: raiz,
  DocumentRootOptions: { FancyIndexing: false },
  ServerSoftware: "simples-nacional",
  AccessLog: [],
  RequestCallback: lambda do |requisicao, resposta|
    cabecalhos.each do |padrao, valores|
      valores.each { |nome, valor| resposta[nome] = valor } if padrao.match?(requisicao.path)
    end
  end
)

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
