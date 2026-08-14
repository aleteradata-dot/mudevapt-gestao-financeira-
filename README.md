# MudeVapt — Gestão Financeira

## 1. Configurar o Supabase
1. Rode `schema-supabase.sql` no SQL Editor do seu projeto Supabase.
2. Em `src/App.jsx`, preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` (Project Settings → API).
   A anon key é feita para ser pública — a segurança vem das políticas RLS, não do sigilo dela.
   Nunca coloque a `service_role key` aqui.

## 2. Rodar localmente (opcional)
```
npm install
npm run dev
```
Abre em `http://localhost:5173`.

## 3. Publicar com um link real (Vercel, grátis)
1. Crie uma conta em vercel.com (pode usar GitHub).
2. Suba esta pasta para um repositório no GitHub (ou use `vercel` CLI: `npx vercel`).
3. Em vercel.com → "Add New Project" → importe o repositório.
4. Framework preset: **Vite**. Build command: `npm run build`. Output dir: `dist`.
5. Deploy. Você recebe uma URL tipo `https://mudevapt.vercel.app` — esse é o link que pode
   compartilhar com os 3 sócios. Qualquer pessoa que abrir vê os mesmos dados, porque tudo
   vem do mesmo banco Supabase.

Alternativas gratuitas equivalentes: Netlify, Cloudflare Pages, GitHub Pages.
