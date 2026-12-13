# frozen_string_literal: true

require "test_helper"

describe SimplesNacional::InicioDeAtividade do
  let(:primeiro_mes) { { periodo: "2026-03", anexo: 1, receita_mes: 2_000_000, inicio: "2026-03" } }
  let(:entrada) { primeiro_mes }

  subject { SimplesNacional.calcular(**entrada) }

  describe "no 1º mês de atividade" do
    it "usa a receita do mês × 12, sem pedir a receita anterior" do
      assert_equal [24_000_000, 96_500], [subject.rbt12, subject.das]
    end

    it "explica a conta no primeiro passo, com a base legal" do
      passo = subject.passos.first
      assert_equal "Início de atividade", passo.titulo
      assert_includes passo.texto, "A empresa começou em março de 2026, o próprio mês de apuração."
      assert_includes passo.texto, "A RBT12 é a receita do mês × 12: R$ 20.000,00 × 12 = R$ 240.000,00."
      assert_equal "LC 123/2006, art. 18, § 2º; Res. CGSN 140/2018, art. 22, § 2º", passo.fonte
    end

    describe "com o Fator R" do
      let(:entrada) { primeiro_mes.merge(anexo: :fator_r, folha12: 500_000) }

      it "anualiza a folha do mês do mesmo jeito" do
        assert_equal [5, Rational(1, 4), 322_500], [subject.anexo.numero, subject.fator_r, subject.das]
        assert_includes subject.passos.first.texto, "a folha do mês × 12: R$ 5.000,00 × 12 = R$ 60.000,00"
        assert_includes subject.passos.first.fonte, "art. 26, § 4º"
      end
    end
  end

  describe "com 4 meses de atividade antes do mês de apuração" do
    let(:quatro_meses) do
      { periodo: "2026-03", anexo: 1, inicio: "2025-11", rbt12: 10_000_000, receita_mes: 3_000_000 }
    end
    let(:entrada) { quatro_meses }

    it "usa a média dos meses anteriores × 12" do
      assert_equal [30_000_000, 159_600], [subject.rbt12, subject.das]
      assert_includes subject.passos.first.texto,
                      "4 meses de atividade antes de março de 2026. A RBT12 é a média dos meses anteriores × 12: " \
                      "R$ 100.000,00 ÷ 4 × 12 = R$ 300.000,00."
      assert_includes subject.passos.first.fonte, "art. 22, §§ 3º e 4º"
    end

    describe "com o Fator R" do
      let(:entrada) { quatro_meses.merge(anexo: :fator_r, folha12: 3_000_000) }

      it "usa a folha anualizada" do
        assert_equal [3, Rational(3, 10), 242_400], [subject.anexo.numero, subject.fator_r, subject.das]
      end
    end
  end

  describe "com exportação" do
    let(:entrada) do
      { periodo: "2026-03", inicio: "2025-11", rbt12: 10_000_000, rbt12_exportacao: 4_000_000,
        atividades: [{ tipo: "revenda", receita: 1_000_000, opcoes: ["exportacao"] }] }
    end

    it "anualiza a RBT12 da exportação e explica" do
      assert_equal 12_000_000, subject.atividades.first.rbt12
      assert_includes subject.passos.first.texto, "A RBT12 da exportação é a média dos meses anteriores × 12: " \
                                                  "R$ 40.000,00 ÷ 4 × 12 = R$ 120.000,00."
    end
  end

  describe "com 1 mês de atividade antes" do
    let(:entrada) { { periodo: "2026-03", anexo: 1, inicio: "2026-02", rbt12: 1_000_000, receita_mes: 1_000_000 } }

    it "escreve no singular" do
      assert_includes subject.passos.first.texto, "fevereiro de 2026: 1 mês de atividade antes de março de 2026"
    end
  end

  describe "com média que não fecha em centavos" do
    let(:entrada) { { periodo: "2026-03", anexo: 1, inicio: "2025-08", rbt12: 10_000_000, receita_mes: 1_000_000 } }

    it "usa o valor exato e mostra arredondado" do
      assert_equal Rational(10_000_000 * 12, 7), subject.rbt12
      assert_includes subject.passos.first.texto, "R$ 100.000,00 ÷ 7 × 12 = R$ 171.428,57."
      assert_equal 1, subject.faixa.numero
    end
  end

  describe "com 12 meses ou mais de atividade" do
    let(:entrada) { { periodo: "2026-03", anexo: 1, inicio: "2025-03", rbt12: 30_000_000, receita_mes: 2_500_000 } }

    it "usa a RBT12 normal, sem passo de início" do
      assert_equal [30_000_000, 133_000], [subject.rbt12, subject.das]
      assert_equal "Anexo", subject.passos.first.titulo
    end
  end

  describe "com a RBT12 anualizada acima de R$ 4.800.000,00" do
    let(:entrada) { primeiro_mes.merge(receita_mes: 50_000_000) }

    it "usa a 6ª faixa e avisa no passo" do
      assert_equal [6, 8_501_538], [subject.faixa.numero, subject.das]
      assert_includes subject.passos[2].texto, "acima do limite de R$ 4.800.000,00: a conta usa a última faixa"
    end
  end
end
