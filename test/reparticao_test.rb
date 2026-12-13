# frozen_string_literal: true

require "test_helper"

describe SimplesNacional::Reparticao do
  let(:tabelas) { SimplesNacional::Calculo.tabelas }

  def percentuais(anexo, rbt12)
    tabela = tabelas.fetch(anexo)
    faixa = tabela.faixas.find { |item| rbt12 <= item.ate * 100 }
    efetiva = SimplesNacional::Calculo.aliquota_efetiva(faixa, rbt12)
    SimplesNacional::Reparticao.percentuais(tabela, faixa, rbt12, efetiva)
  end

  def porcento(texto) = Rational(texto) / 100

  it "divide a alíquota efetiva pelos percentuais da faixa" do
    resultado = percentuais(3, 50_000_000)
    assert_equal porcento("9.972") * porcento("4.00"), resultado["IRPJ"]
    assert_equal porcento("9.972") * porcento("32.50"), resultado["ISS"]
    assert_equal porcento("9.972"), resultado.values.sum
  end

  it "inclui o IPI no Anexo II e deixa a CPP de fora no Anexo IV" do
    assert_equal %w[IRPJ CSLL Cofins PIS/Pasep CPP IPI ICMS], percentuais(2, 10_000_000).keys
    assert_equal %w[IRPJ CSLL Cofins PIS/Pasep ISS], percentuais(4, 10_000_000).keys
  end

  describe "com o ISS acima de 5%" do
    it "usa a repartição da nota do anexo na 5ª faixa" do
      resultado = percentuais(3, 360_000_000)
      assert_equal porcento("5"), resultado["ISS"]
      irpj = (porcento("17.51") - porcento("5")) * porcento("6.02")
      assert_equal irpj, resultado["IRPJ"]
      assert_equal porcento("17.51"), resultado.values.sum
    end

    it "não mexe no ISS que fica abaixo de 5%" do
      assert_equal porcento("21.275") * porcento("23.50"), percentuais(5, 360_000_000)["ISS"]
    end
  end

  describe "na 6ª faixa" do
    it "calcula o ICMS com a 5ª faixa e soma aos federais" do
      resultado = percentuais(1, 400_000_000)
      assert_equal porcento("9.55") * porcento("13.50"), resultado["IRPJ"]
      assert_equal porcento("12.1175") * porcento("33.50"), resultado["ICMS"]
      assert_equal porcento("9.55") + (porcento("12.1175") * porcento("33.50")), resultado.values.sum
    end

    it "aplica o teto do ISS com os pesos da própria faixa" do
      resultado = percentuais(3, 480_000_000)
      resto = porcento("19.5") + porcento("6.1581375") - porcento("5")
      assert_equal porcento("5"), resultado["ISS"]
      assert_equal resto * porcento("35.00"), resultado["IRPJ"]
      assert_equal resto * porcento("30.50"), resultado["CPP"]
    end
  end

  it "descobre os impostos locais de cada anexo (o IBS entra em 2027)" do
    locais = (1..5).map { |numero| SimplesNacional::Reparticao.locais_do(tabelas[numero]) }
    assert_equal [%w[ICMS], %w[ICMS], %w[ISS], %w[ISS], %w[ISS]], locais
    de2027 = SimplesNacional::Regras.tabelas(SimplesNacional::Regras::DE_2027)
    assert_equal([%w[ICMS IBS], %w[ISS IBS]], [1, 3].map do |numero|
      SimplesNacional::Reparticao.locais_do(de2027[numero])
    end)
  end
end
