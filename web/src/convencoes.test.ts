import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const files = fs
  .readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/\.(test|d)\.ts$/.test(file))
  .map((file) => ({
    file,
    code: fs.readFileSync(path.join(import.meta.dirname, file), "utf8"),
  }));

function filesWhere(check: (file: string, code: string) => boolean) {
  return files.filter(({ file, code }) => check(file, code)).map(({ file }) => file);
}

test("cada arquivo exporta no máximo um componente", () => {
  const crowded = filesWhere(
    (_, code) => (code.match(/^export (default )?function [A-Z]/gm) ?? []).length > 1,
  );
  assert.deepEqual(crowded, []);
});

test("hooks ficam em arquivos .ts", () => {
  const misplaced = filesWhere(
    (file, code) => file.endsWith(".tsx") && /^export function use[A-Z]/m.test(code),
  );
  assert.deepEqual(misplaced, []);
});

test("só o api.ts chama a API", () => {
  assert.deepEqual(
    filesWhere((file, code) => file !== "api.ts" && /\bfetch\(/.test(code)),
    [],
  );
});

test("nada de memorização à mão", () => {
  assert.deepEqual(
    filesWhere((_, code) => /\b(useMemo|useCallback|memo)\(/.test(code)),
    [],
  );
});
