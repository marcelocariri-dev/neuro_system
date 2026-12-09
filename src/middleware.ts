import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, verificarToken } from "@/lib/sessao";

const PUBLICAS = ["/login", "/api/login"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.includes(pathname)) return NextResponse.next();

  const sessao = await verificarToken(req.cookies.get(COOKIE_SESSAO)?.value, process.env.SESSION_SECRET);
  if (sessao) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ erro: "Sessão expirada. Entre novamente." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Tudo, exceto /_next/* e arquivos estáticos de public/.
  matcher: ["/((?!_next/|.*\\.(?:png|jpg|jpeg|svg|ico|webmanifest|txt)$).*)"],
};
