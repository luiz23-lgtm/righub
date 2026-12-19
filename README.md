# RigHub

Clube fechado de hardware, setups de PC, ranking, notícias tech, preços e ideias para um grupo de amigos.

**Stack:** React + TypeScript + Vite + Tailwind CSS · Supabase (banco, auth e storage) · Recharts · Lucide React.

- Visual: dark mode `#09090B`, cards glassmorphism, acentos ciano/violeta/esmeralda, 100% PT-BR e mobile-first.
- Funciona **sem backend**: se o Supabase não estiver configurado, o app entra sozinho em **Modo Demo (localStorage)** com dados de exemplo.
- Arquitetura: toda leitura/escrita passa por [dataService.ts](src/services/dataService.ts), que alterna automaticamente entre Supabase e Modo Demo.

---

## Rodando localmente

```bash
npm install
cp .env.example .env   # opcional: preencha para usar o Supabase
npm run dev
```

Scripts úteis:

| Comando             | O que faz                                             |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Servidor de desenvolvimento (Vite).                   |
| `npm run build`     | Checagem de tipos (`tsc`) + build de produção.        |
| `npm run typecheck` | Só a checagem de tipos, sem gerar arquivos.           |
| `npm run fetch-news`| Coleta notícias reais e grava na tabela `news` do Supabase (use `npm run fetch-news -- --dry-run` para só ver o relatório). |

---

## Passo a passo de deploy

### 1. Supabase (banco, auth e storage)

1. Crie um projeto em [supabase.com](https://supabase.com/).
2. **SQL Editor → New query**: cole todo o conteúdo de [supabase/schema.sql](supabase/schema.sql) e clique em **Run**.
   O script é *idempotente*: cria tabelas (`profiles`, `setups`, `upgrades`, `wishlist_items`, `price_logs`, `board_posts`, `board_interactions`, `monthly_votes`, `reactions`, `activities`, `games`, `game_interests`), índices, políticas RLS e o bucket de fotos `setup-photos`. Pode rodar quantas vezes quiser.
3. **Authentication → Providers → Email**: **desative "Confirm email"** (o app converte o nick em um e-mail interno do tipo `nick@righub.local`, então não há e-mail real para confirmar).
4. **Project Settings → API**: copie a **Project URL** e a **anon public key**.

> Sem essas variáveis o app roda em Modo Demo e não quebra — ótimo para testar primeiro.

### 2. Vercel

1. Importe o repositório na [Vercel](https://vercel.com/) (framework detectado: **Vite**).
2. Em **Environment Variables**, adicione:
   - `VITE_SUPABASE_URL` → Project URL do Supabase
   - `VITE_SUPABASE_ANON_KEY` → anon public key do Supabase
   - `VITE_CLUB_PASSWORD` → senha genérica da panela (ex: `righub2026`)
3. Deploy. Build command `npm run build`, output `dist`.

### 3. GitHub Actions (notícias automáticas)

O workflow [.github/workflows/fetch-news.yml](.github/workflows/fetch-news.yml) roda `node scripts/fetch-news.mjs` 2x por dia (08:00 e 20:00 BRT) e sob demanda, coletando notícias reais (Adrenaline, Tecnoblog, Tom's Hardware, TechCrunch, Olhar Digital, Canaltech + Hacker News), gravando na tabela `news` do Supabase (upsert por URL) e apagando o que passar de **3 dias**. Não faz commit no Git.

Antes de rodar, cadastre em **Settings → Secrets and variables → Actions**:

- `SUPABASE_URL` → a Project URL do Supabase
- `SUPABASE_SERVICE_ROLE_KEY` → a **service_role** key (ou a nova `sb_secret_...`) — nunca a anon key, e **nunca** com prefixo `VITE_`

Depois é só disparar manualmente em **Actions → Atualizar notícias do RigHub → Run workflow** (ou esperar o cron).

---

## Modo Demo (localStorage) vs. Produção (Supabase)

| | Modo Demo | Produção (Supabase) |
| --- | --- | --- |
| Quando ativa | `VITE_SUPABASE_URL`/`ANON_KEY` vazias | Variáveis preenchidas |
| Dados | Exemplos carregados no `localStorage` (setups, jogos, posts…) | Somente o que o grupo cadastra |
| Estado vazio | — | Estado vazio com botão **"Lançar meu PC"** |
| Jogos | 5 exemplos + "Eu topo" | Lista real; se vazia, botão **"+ Adicionar primeiro jogo"** |
| Ações | Disponível no Perfil: trocar usuário e resetar demo | — |

---

## Acessos e permissões

- Login por **Nick + Senha** (o e-mail nunca aparece na interface).
- Modo visitante: explora tudo em leitura; cadastrar/editar/votar/reagir pede login.
- RLS: leitura pública; inserção para autenticados; edição/exclusão apenas pelo dono (`auth.uid() = user_id`).
- Registrar um jogo novo ou marcá-lo como **Zerado** também grava um evento no feed da Home.
