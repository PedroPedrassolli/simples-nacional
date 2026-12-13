# frozen_string_literal: true

require "simplecov"
SimpleCov.start do
  add_filter "/test/"
  minimum_coverage 100
end

require "minitest/autorun"
require "simples_nacional"

def carregar_api(nome)
  @apis ||= {}
  @apis[nome] ||= Module.new.tap { |modulo| load File.expand_path("../api/#{nome}.rb", __dir__), modulo }
end
