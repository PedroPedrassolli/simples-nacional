import fs from "node:fs";

const modulo = new URL("../dist-ssr/prerender.js", import.meta.url).href;
const { render }: { render: () => string } = await import(modulo);
const arquivo = new URL("../dist/index.html", import.meta.url);
const html = fs.readFileSync(arquivo, "utf8");

if (!html.includes("<!--app-->")) {
  throw new Error("dist/index.html sem o marcador <!--app-->: a página não foi pré-renderizada.");
}

fs.writeFileSync(arquivo, html.replace("<!--app-->", render()));
fs.rmSync(new URL("../dist-ssr", import.meta.url), { recursive: true, force: true });
console.log("dist/index.html pré-renderizado.");
