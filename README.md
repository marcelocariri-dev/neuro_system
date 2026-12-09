# NeuroLegenda

O NeuroLegenda escreve legendas para redes sociais a partir de uma foto (ou de até 4 frames de um vídeo), na voz de
**um** neurocirurgião por vez: Dr. Pablo (acolhedor, fala com o paciente) ou Dr. Bartolomeu (solene, fala em nome da
equipe). Cada resposta traz a legenda, 5 hashtags e alertas de conformidade (por exemplo, autorização de imagem).
Depois você ajusta o texto com botões: novo, aumentar, diminuir, editar, humanizar, trocar neuro e outros.

> Este sistema ajuda a redigir. Quem publica é você: confira o texto e as regras de publicidade médica (CFM) antes de postar.

## Como rodar no seu computador

1. Instale o [Node.js](https://nodejs.org) (versão 20 ou mais nova).
2. Na pasta do projeto, rode `npm install`.
3. Copie o arquivo `.env.example` para `.env.local` e preencha os valores (veja a seção de produção para saber onde
   conseguir cada chave):
   - `ANTHROPIC_API_KEY`: chave da Anthropic.
   - `APP_PASSWORD`: a senha que você vai digitar para entrar.
   - `SESSION_SECRET`: um texto aleatório com 32 caracteres ou mais.
   - `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`: do seu projeto no Supabase.
4. Rode `npm run dev` e abra http://localhost:3000.

Para conferir tudo: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` e `npm run check:bundle`.

## Colocar no ar (produção)

### a) Supabase (banco de dados)
1. Crie uma conta e um projeto em [supabase.com](https://supabase.com).
2. No painel, abra **SQL Editor**, cole todo o conteúdo do arquivo `supabase/migrations/0001_init.sql` e clique em **Run**.
3. Abra **Project Settings → API** e copie a **Project URL** (vai em `SUPABASE_URL`) e a chave **service_role**
   (vai em `SUPABASE_SERVICE_ROLE_KEY`). A service role é secreta: nunca a publique nem a coloque em código do navegador.

### b) Chave da Anthropic
1. Entre em [console.anthropic.com](https://console.anthropic.com) e crie uma chave de API.
2. Atenção: o console da API é uma conta **separada** da assinatura do claude.ai, com cobrança por uso. Adicione créditos
   lá e acompanhe o consumo.

### c) Vercel (hospedagem)
1. Suba o código para um repositório (GitHub, por exemplo).
2. Em [vercel.com](https://vercel.com), escolha **Add New → Project**, importe o repositório.
3. Em **Environment Variables**, preencha: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (padrão `claude-sonnet-5-5`),
   `APP_PASSWORD`, `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `IMAGENS_SALVAS` (deixe `false`) e
   `RATE_LIMIT_POR_MINUTO` (padrão 10).
4. Clique em **Deploy**. O endereço usa HTTPS automaticamente.

### d) Avisos importantes
- **Supabase grátis pausa o projeto** depois de 7 dias sem uso. Se o sistema parar de salvar, reative o projeto no
  painel do Supabase ou assine um plano pago.
- **Vercel Hobby é só para uso não comercial.** Uso pela clínica pede o plano **Pro**.
- **LGPD:** dados de saúde são dados pessoais sensíveis. Antes de usar com imagens de pacientes, valide o fluxo com o
  jurídico ou com o encarregado de dados da clínica. Por padrão o sistema **não guarda as imagens**, só um código
  (hash) para reconhecer reenvios. Se ligar `IMAGENS_SALVAS=true`, elas vão para um bucket privado do Supabase.
- A lista de hashtags (`data/hashtags.json`) é curada à mão e não é um ranking de popularidade. Revise uma vez por mês.
- Sem o botão de confirmação de autorização de imagem marcado, os botões de copiar ficam bloqueados quando há pessoas na foto.

## Onde ficam as coisas
- `prompts/` e `examples/`: as instruções e os exemplos de voz de cada neuro.
- `data/hashtags.json`: lista curada de hashtags.
- `src/lib/linter.ts`: regras anti-IA e de conformidade.
- `CLAUDE.md`: regras do projeto e decisões registradas.
