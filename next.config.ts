import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["sharp"],
  // Prompts, exemplos e hashtags são lidos do disco em tempo de execução:
  // precisam entrar no pacote das funções da Vercel.
  outputFileTracingIncludes: {
    "/api/**/*": ["./prompts/**/*", "./examples/**/*", "./data/**/*"],
  },
};

export default config;
