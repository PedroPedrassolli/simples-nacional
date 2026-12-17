# frozen_string_literal: true

require "json"
require "webrick"

raiz = File.expand_path(ARGV.fetch(0))
vercel = JSON.parse(File.read("vercel.json"))
cabecalhos = vercel.fetch("headers", []).map do |regra|
  [Regexp.new("\\A#{regra['source']}\\z"), regra["headers"].to_h { |item| [item["key"], item["value"]] }]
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
  servidor.mount_proc(rota) { |requisicao, resposta| handler.call(requisicao, resposta) }
end

trap("TERM") { servidor.shutdown }
servidor.start
