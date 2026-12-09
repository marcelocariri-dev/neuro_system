// Depois do build: procura segredos no código enviado ao navegador (.next/static).
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";

const raiz = path.join(process.cwd(), ".next", "static");
const PADROES = ["sk-ant", "ANTHROPIC_API_KEY", "SERVICE_ROLE"];

if (!existsSync(raiz)) {
  console.error("Pasta .next/static não existe. Rode `npm run build` antes.");
  process.exit(2);
}

function arquivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : [p];
  });
}

let achados = 0;
const todos = arquivos(raiz);
for (const f of todos) {
  const t = readFileSync(f, "utf8");
  for (const p of PADROES) {
    if (t.includes(p)) {
      console.error(`ENCONTRADO "${p}" em ${path.relative(process.cwd(), f)}`);
      achados++;
    }
  }
}
if (achados) process.exit(1);
console.log(`check:bundle ok: ${todos.length} arquivos verificados em .next/static, nenhum segredo encontrado.`);
