import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const saida = path.join(import.meta.dirname, "../dist");
const arquivos = (extensao: string) =>
  fs
    .readdirSync(path.join(saida, "assets"))
    .filter((arquivo) => arquivo.endsWith(extensao))
    .map((arquivo) => path.join("assets", arquivo));

const limites = [
  { nome: "index.html (já com a página)", arquivos: ["index.html"], limiteKb: 6 },
  { nome: "JavaScript", arquivos: arquivos(".js"), limiteKb: 78 },
  { nome: "CSS", arquivos: arquivos(".css"), limiteKb: 7 },
];

function brotliKb(arquivo: string) {
  return zlib.brotliCompressSync(fs.readFileSync(path.join(saida, arquivo))).length / 1024;
}

const acima = limites.filter(({ nome, arquivos, limiteKb }) => {
  const tamanhoKb = arquivos.reduce((total, arquivo) => total + brotliKb(arquivo), 0);
  console.log(`${nome}: ${tamanhoKb.toFixed(1)} KB com brotli (limite: ${limiteKb} KB)`);
  return tamanhoKb > limiteKb;
});

if (acima.length > 0) {
  const nomes = acima.map(({ nome }) => nome).join(", ");
  console.log(`::error title=Orçamento de tamanho::${nomes} passou do limite`);
  process.exitCode = 1;
}
