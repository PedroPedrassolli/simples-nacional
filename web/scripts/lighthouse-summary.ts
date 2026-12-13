import fs from "node:fs";
import path from "node:path";

interface Run {
  url: string;
  isRepresentativeRun: boolean;
  summary: Record<string, number>;
  jsonPath: string;
}

interface Elemento {
  snippet?: string;
  selector?: string;
}

interface Item {
  url: string;
  wastedMs?: number;
  transferSize: number;
  node?: Elemento;
  items?: { node?: Elemento }[];
  score?: number;
  subItems?: { items?: { cause?: string }[] };
}

interface Audit {
  id: string;
  score: number | null;
  scoreDisplayMode: string;
  displayValue?: string;
  details?: { items?: Item[] };
}

const reportDir = "lighthouse-report";
const runs: Run[] = JSON.parse(fs.readFileSync(path.join(reportDir, "manifest.json"), "utf8"));
const representative = runs.find((run) => run.isRepresentativeRun) ?? runs[0];
if (!representative) throw new Error("o Lighthouse não gerou nenhuma execução");
const scores = Object.entries(representative.summary)
  .map(([category, score]) => `${category}: ${Math.round(score * 100)}`)
  .join(", ");

console.log(`::notice title=Lighthouse (${representative.url})::${scores}`);

const report: { audits: Record<string, Audit | undefined> } = JSON.parse(
  fs.readFileSync(representative.jsonPath, "utf8"),
);
const metricIds = [
  "first-contentful-paint",
  "largest-contentful-paint",
  "total-blocking-time",
  "cumulative-layout-shift",
  "speed-index",
];
const metrics = metricIds
  .map((id) => `${id}: ${report.audits[id]?.displayValue ?? "?"}`)
  .join(", ");
console.log(`::notice title=Lighthouse (métricas)::${metrics}`);

const scoredModes = new Set(["binary", "numeric", "metricSavings"]);
const belowMax = Object.values(report.audits)
  .filter((audit) => audit !== undefined)
  .filter((audit) => scoredModes.has(audit.scoreDisplayMode))
  .filter((audit) => audit.score !== null && audit.score < 1)
  .map((audit) => [audit.id, audit.score, audit.displayValue].filter(Boolean).join(" "));

if (belowMax.length > 0) {
  console.log(`::warning title=Lighthouse (abaixo da nota máxima)::${belowMax.join("; ")}`);
}

const blocking = report.audits["render-blocking-resources"]?.details?.items ?? [];
const lcpElement = report.audits["largest-contentful-paint-element"]?.details?.items?.[0];
const requests = report.audits["network-requests"]?.details?.items ?? [];
const details = [
  `bloqueiam a pintura: ${blocking.map((item) => `${item.url} (${item.wastedMs} ms)`).join(", ") || "nada"}`,
  `LCP: ${JSON.stringify(lcpElement?.items?.[0]?.node?.snippet ?? lcpElement?.node?.snippet ?? "?")}`,
  `arquivos: ${requests
    .map(
      (item) =>
        `${item.url.replace(/^https?:\/\/[^/]+/, "")} ${Math.round(item.transferSize / 1024)} KB`,
    )
    .join(", ")}`,
];
console.log(`::notice title=Lighthouse (detalhes)::${details.join(" | ")}`);

const shifts = report.audits["layout-shifts"]?.details?.items ?? [];
if (shifts.length > 0) {
  const lines = shifts.map((item) => {
    const causes = (item.subItems?.items ?? []).map((sub) => sub.cause).filter(Boolean);
    const where = item.node?.selector ?? item.node?.snippet ?? "?";
    return `${where} (${item.score?.toFixed(3)}${causes.length ? `; ${causes.join(", ")}` : ""})`;
  });
  console.log(`::notice title=Lighthouse (deslocamentos)::${lines.join(" | ")}`);
}
