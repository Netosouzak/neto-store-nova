# Neto Store Gestão — migração em andamento

Os fontes da aplicação React/Vite e endpoints originais foram copiados para esta área isolada do repositório Neto Store Nova. A vitrine principal permanece intocada.

Esta etapa ainda não ativou o caminho público nem transferiu endpoints para o diretório de funções do Vercel. Antes de ativar, será preciso integrar as APIs na raiz de deploy, configurar build/roteamento e validar as variáveis Supabase e Mercado Pago no ambiente Vercel.

Variáveis frontend: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY. Variáveis servidor/API devem ser transferidas de forma segura (não incluídas neste commit).
