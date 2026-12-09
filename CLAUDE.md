# NeuroLegenda

Sistema web que recebe uma imagem e escreve a legenda na voz de UM neurocirurgião por vez (Dr. Pablo ou
Dr. Bartolomeu), com 5 hashtags e alertas de conformidade. A especificação completa é o PDF
`NeuroLegenda_Especificacao_Claude_Code.pdf` (v1.0); onde este arquivo diverge, vale este arquivo.

## Regras que nunca mudam
- Um neuro por vez. Nunca duas versões na mesma resposta. neuro aceita apenas "pablo" ou "bartolomeu"
  (qualquer outro valor, inclusive "os dois", retorna 400 com "Escolha um neuro: Dr. Pablo ou Dr. Bartolomeu.").
- O prompt do modelo é montado em camadas (prompts/base.md + perfil do neuro + exemplos do neuro +
  estilos aprovados do mesmo neuro). Nunca incluir material do outro neuro (`src/lib/montarPrompt.ts`, coberto por teste).
- As chaves (Anthropic e service role do Supabase) ficam só no servidor (.env.local ou variáveis da Vercel).
  Nunca no código do navegador, nunca em `NEXT_PUBLIC_*`. `npm run check:bundle` confere o build.
- Não gravar imagens (a menos que `IMAGENS_SALVAS=true`) nem logs com dados de pacientes. Nunca registrar
  textos de legenda em log: `console.error` só com tipo/código de erro.
- Interface em português do Brasil, com a paleta e a tipografia da seção 3 da especificação.
- Nunca inventar fatos na legenda (números, horários, nomes).

## Comandos
- `npm run dev`: desenvolvimento
- `npm test`: testes (linter, montarPrompt, validação de neuro, segredos)
- `npx tsc --noEmit`: checagem de tipos
- `npm run lint`: ESLint
- `npm run build`: build de produção
- `npm run check:bundle`: depois do build, procura `sk-ant`, `ANTHROPIC_API_KEY` e `SERVICE_ROLE` em `.next/static`
- `npm run start`: servidor de produção local (precisa de `APP_PASSWORD` e `SESSION_SECRET` com 32+ caracteres)

## Arquitetura
- Next.js 15 (App Router) + TypeScript + Tailwind 4. Tokens de cor em `src/app/globals.css`.
- Banco: Supabase (Postgres) via `@supabase/supabase-js`, só no servidor (`src/lib/db.ts`), com
  `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`. Migração em `supabase/migrations/0001_init.sql` (RLS ligado, sem políticas).
- `src/lib/montarPrompt.ts` é função pura (recebe tudo já carregado). `src/lib/conteudo.ts` lê `prompts/`, `examples/`
  e `data/` do disco (`process.cwd()`); `next.config.ts` os inclui no pacote da Vercel (`outputFileTracingIncludes`).
- `src/lib/pipeline.ts` (`gerarComRevisao`): chama o modelo, roda o linter, reescreve no máximo 1 vez.
- Clientes (Supabase, Anthropic) são criados de forma preguiçosa para o build funcionar sem variáveis de ambiente.
- Sessão: cookie `nl_sessao` assinado com HMAC-SHA256 (Web Crypto), validado em `src/middleware.ts` e de novo em cada rota.

## Decisões registradas
Tomadas pelo usuário e pelo planejador (não reabrir):
1. Hospedagem Vercel + Supabase no lugar de SQLite (`better-sqlite3` removido). Sem dependências de runtime além de
   next, react, `@anthropic-ai/sdk`, `@supabase/supabase-js`, sharp e zod.
2. Limite de 4,5 MB de corpo na Vercel: o navegador valida o original (JPG/PNG/WebP, até 10 MB; senão mostra o erro de
   arquivo e não envia) e reduz cada imagem (canvas, maior lado 1568 px, JPEG ~0,85) antes do upload. O servidor revalida
   tudo com sharp (tamanho, formato real, decodificação, redução, re-encode) e nunca confia no cliente.
3. Imagens nos ajustes: o cliente guarda na memória as imagens da última geração e as envia em `/api/ajustar` no campo
   opcional `imagens` (0 a 4 base64 JPEG, validado com zod e sharp). Ajuste aberto pelo histórico (sem imagens) usa só o texto.
   `tamanho` e `contexto` vêm do banco pela `legenda_id`.
4. Rotas extras: `POST /api/login`, `POST /api/logout`, `POST /api/favoritar`; `GET /api/historico` aceita `neuro`, `q`,
   `favoritas=1`, `pagina` (20 por página).
5. Rate limit: tabela `requisicoes`, máximo `RATE_LIMIT_POR_MINUTO` (padrão 10) chamadas de gerar/ajustar por sessão por
   minuto; acima disso, 429.
6. Assets: `logo-original.jpg` foi gerado a partir do logo do PDF, porque a imagem original não veio junto.
   `favicon-64.png` é o ícone da página; `icone-app-512.png` é o `apple-touch-icon` e o ícone do manifest.
7. Link "Estilos" do cabeçalho abre `/estilos`, lista somente leitura dos estilos aprovados por neuro (`GET /api/estilos`).

Tomadas na implementação (ambiguidade da especificação):
- Imagens para ajustes: além da versão de 1568 px usada em `/api/gerar`, o cliente guarda uma versão menor (1024 px,
  JPEG ~0,7) só para `/api/ajustar`, para o corpo JSON não passar de 4,5 MB com 4 frames.
- Faixa de palavras do linter: curto 0 a 40, medio 40 a 90, longo 90 a 160; sem `tamanho`, foto 40 a 90 e vídeo 60 a 130;
  margem de 15%. O linter não sabe se a foto do Pablo é educativa, então para Pablo/foto o teto padrão é 150. A regra de
  faixa não vale em `aumentar`, `diminuir` e `editar` (que mudam o tamanho de propósito).
- "Gancho ok" (métrica e aviso): a primeira frase termina (`. ! ? …` ou quebra de linha) dentro dos primeiros 125 caracteres.
- "Texto do outro neuro": para Pablo, "nossa missão", "seguimos com o compromisso", "moldando destinos"; para Bartolomeu,
  pergunta direta com "você".
- Alertas do linter (bloqueantes que sobraram e avisos) vão para a lista de alertas com `tipo: "outro"`; alertas do
  modelo mantêm o próprio tipo.
- Hashtags: o servidor normaliza (minúsculas, sem acento, com #). Se, mesmo após a reescrita, não vierem 5, completa
  com a lista curada e avisa. Em `hashtags_novas`, o texto é sempre o da versão anterior e só as hashtags são conferidas.
- Reescrita automática só ocorre se ainda houver tempo (35 s de orçamento dentro dos 60 s da função).
- Sem `temperature` e sem `tool_choice` forçado: os modelos 5.5 recusam os dois (HTTP 400). A chamada usa `tool_choice: auto` (sem chamadas paralelas) com instrução explícita para usar `entregar_legenda`; a saída é validada com zod e, se a ferramenta não vier, tenta mais uma vez. As temperaturas 0,8/0,5 da especificação não se aplicam.
- `max_tokens: 8000`, porque o pensamento adaptativo (ligado por padrão nos modelos 5.5) conta dentro desse limite. `maxDuration` de `/api/gerar` e `/api/ajustar` é 120 s; a reescrita automática só acontece se a primeira geração terminou em menos de 60 s.
- Para gastar menos, `ANTHROPIC_MODEL=claude-haiku-5-5` também funciona com este código.
- Formato começa em "foto" (único campo pré-selecionado); neuro nunca vem pré-selecionado.
- "Trocar neuro" envia o neuro oposto ao da versão exibida; trocar para o mesmo neuro retorna 400.
- Instrução extra é um único campo sob os botões de ajuste; em "Editar" ele é obrigatório.
- Tema escuro: o anel de foco usa Prata (Aço some sobre Azul-noite); alertas e erros usam cartão claro nos dois temas
  para manter o contraste das cores funcionais. Névoa nunca é usada como texto sobre fundo escuro.
- Fontes IBM Plex Sans e Source Serif 4 via `next/font/google` (baixadas no build, servidas pelo próprio app).
- `next-env.d.ts` e `src/css.d.ts` ficam no repositório para o `tsc --noEmit` funcionar sem build prévio.
