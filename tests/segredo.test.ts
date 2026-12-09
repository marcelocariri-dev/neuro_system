import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = path.join(process.cwd(), "src");
const PROIBIDOS = ["ANTHROPIC_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE", "process.env"];

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

describe("segredos só no servidor (caso 12)", () => {
  const todos = arquivos(RAIZ);

  it("nenhum arquivo com \"use client\" referencia segredos nem process.env", () => {
    const clientes = todos.filter((f) => /^\s*["']use client["']/m.test(readFileSync(f, "utf8")));
    expect(clientes.length).toBeGreaterThan(0);
    for (const f of clientes) {
      const t = readFileSync(f, "utf8");
      for (const p of PROIBIDOS) expect(t, `${f} contém ${p}`).not.toContain(p);
    }
  });

  it("nada em src/components referencia segredos nem process.env", () => {
    for (const f of todos.filter((f) => f.includes(`${path.sep}components${path.sep}`))) {
      const t = readFileSync(f, "utf8");
      for (const p of PROIBIDOS) expect(t, `${f} contém ${p}`).not.toContain(p);
    }
  });

  it("nenhuma variável NEXT_PUBLIC_ é usada para segredos", () => {
    for (const f of todos) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/NEXT_PUBLIC_[A-Z_]*(KEY|SECRET|SERVICE)/);
    }
  });
});
