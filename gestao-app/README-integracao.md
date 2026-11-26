# Neto Store Gestão — integração em branch de validação

Esta branch prepara a Gestão React/Vite para ser compilada dentro do projeto estático da Neto Store, sem substituir a fonte da vitrine.

## Como funciona

- A fonte atual da vitrine permanece na raiz do repositório.
- `scripts/copy-storefront.mjs` copia a vitrine para a pasta de saída `public/`.
- Vite compila a Gestão para `public/gestao/`.
- As funções de servidor ficam em `/api` na raiz para serem reconhecidas pela Vercel.
- `/gestao/` é o painel; `/gestao/loja` preserva a página React de checkout opcional.
- `gestao.html` redireciona para o novo caminho.
- Esta branch não muda o domínio, o projeto antigo, nem os dados do Supabase.

## Build local/CI

```bash
npm install
npm run build
```

O build deve criar `public/index.html`, `public/gestao/index.html` e os assets de ambas as aplicações.

## Configuração de Vercel necessária antes de publicar

Build Command: `npm run build`
Output Directory: `public`
Root Directory: `./`

O arquivo `vercel.json` registra estes parâmetros e rewrites necessários.

## Variáveis de ambiente — conferir no novo projeto Vercel (não copiar valores para Git)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_SECRET_KEY` (se usada nas funções de equipe; as funções também aceitam a service role como fallback)
- `MERCADOPAGO_ACCESS_TOKEN`
- `MERCADOPAGO_WEBHOOK_SECRET`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `PUBLIC_APP_URL=https://netostore.com.br/gestao`

A URL do webhook no Mercado Pago deve ser ajustada para `https://netostore.com.br/api/mercadopago-webhook` **somente após** a integração ser publicada e validada. Não foi alterada nesta branch.

## Proteção

O projeto Vercel antigo `neto-store-gestao-app` e seu repositório não foram alterados/desativados. Não foram realizadas mudanças no banco, no DNS, no domínio ou em credenciais.
