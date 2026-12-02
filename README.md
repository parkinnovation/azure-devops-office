# DevOps Office

Um escritório em pixel art que mostra o board do Azure DevOps em tempo real. Cada time aparece como uma sala, e os work items aparecem como personagens e indicadores. O app também mostra bugs abertos com alerta visual e muda o cenário e o som de acordo com o clima e o horário do lugar onde você está.

Feito com Next.js 16, React 19, Phaser 4, Tailwind CSS 4 e TypeScript.

---

## Requisitos

| Ferramenta | Versão |
| --- | --- |
| [Node.js](https://nodejs.org/) | 20.9 ou superior (recomendado: 22 LTS ou 24) |
| [pnpm](https://pnpm.io/) | o projeto define a versão em `package.json` → `packageManager` |
| Git | qualquer versão recente |

Você também precisa de:

- Uma organização e um projeto no **Azure DevOps**.
- Um **Personal Access Token (PAT)** com acesso a esse projeto (veja abaixo).

---

## Instalação

### 1. Clone o repositório

```bash
git clone https://github.com/parkinnovation/azure-devops-view.git
cd azure-devops-view
```

### 2. Ative o pnpm

O Node.js já vem com o Corepack, que instala a versão do pnpm definida no projeto:

```bash
corepack enable
```

> Se o Corepack não estiver disponível, instale o pnpm com `npm install -g pnpm`.

### 3. Instale as dependências

```bash
pnpm install
```

### 4. Configure as variáveis de ambiente

Copie o arquivo de exemplo:

```bash
cp .env.example .env.local
```

No Windows (PowerShell):

```powershell
Copy-Item .env.example .env.local
```

Depois abra `.env.local` e preencha os valores. As seções abaixo explicam cada um.

### 5. Rode em desenvolvimento

```bash
pnpm dev
```

Abra [http://localhost:3000](http://localhost:3000) e entre com o usuário e a senha definidos em `APP_LOGIN_USERNAME` e `APP_LOGIN_PASSWORD`.

---

## Variáveis de ambiente

### Obrigatórias

| Variável | Descrição |
| --- | --- |
| `APP_LOGIN_USERNAME` | Usuário da tela de login do app. |
| `APP_LOGIN_PASSWORD` | Senha da tela de login do app. Use uma senha forte. |
| `APP_LOGIN_SECRET` | Segredo para assinar o cookie de sessão. Gere com `openssl rand -base64 32`. Se você trocar esse valor, todas as sessões abertas são encerradas. |
| `AZURE_DEVOPS_ORG` | Nome da organização. Em `https://dev.azure.com/minha-org`, o valor é `minha-org`. |
| `AZURE_DEVOPS_PROJECT` | Nome do projeto dentro da organização. |
| `AZURE_DEVOPS_PAT` | Personal Access Token do Azure DevOps. |

Sem as variáveis de login, ninguém consegue entrar no app. Sem as variáveis do Azure DevOps, o board não carrega.

### Opcionais

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `AZURE_DEVOPS_TEAMS` | vazio (todos) | Nomes dos times separados por vírgula, por exemplo `Time A,Time B`. Maiúsculas e minúsculas não importam. O app mostra no máximo 40 times. |
| `AZURE_DEVOPS_ALLOW_WRITES` | `false` | Use `true` para permitir mudar o estado de work items pelo app. Com qualquer outro valor, o app só lê dados. |
| `AZURE_DEVOPS_BASE_URL` | `https://dev.azure.com/<org>` | Só é necessária com Azure DevOps Server (on-premises). O endereço precisa começar com `https://`. |

> Nunca faça commit do `.env.local`. O `.gitignore` já ignora arquivos `.env*`, exceto o `.env.example`.

---

## Como criar o Personal Access Token (PAT)

1. No Azure DevOps, clique no ícone de usuário no canto superior direito e escolha **Personal access tokens**.
2. Clique em **New Token**.
3. Escolha a organização certa e defina uma data de expiração.
4. Em **Scopes**, escolha **Custom defined** e marque:
   - **Work Items** → **Read** (ou **Read & write** se `AZURE_DEVOPS_ALLOW_WRITES=true`)
   - **Project and Team** → **Read**
5. Clique em **Create** e copie o token para `AZURE_DEVOPS_PAT`. O Azure DevOps não mostra o token de novo.

Use o menor escopo necessário. Quando o token expirar, gere um novo e atualize a variável.

---

## Comandos disponíveis

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | Inicia o servidor de desenvolvimento em `http://localhost:3000`. |
| `pnpm build` | Gera o build de produção. |
| `pnpm start` | Roda o build de produção (rode `pnpm build` antes). |

Para usar outra porta: `pnpm dev -p 4000` ou `pnpm start -p 4000`.

---

## Deploy

### Vercel (recomendado)

1. Importe o repositório em [vercel.com/new](https://vercel.com/new).
2. Em **Settings → Environment Variables**, cadastre as mesmas variáveis do `.env.local`.
3. Faça o deploy. A Vercel detecta Next.js e pnpm sozinha.

### Servidor próprio (Node.js)

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Defina as variáveis de ambiente no servidor, ou crie um `.env.local` na pasta do projeto antes do build. Coloque o app atrás de HTTPS, porque o cookie de sessão só funciona com HTTPS em produção.

---

## Recursos do navegador

- **Geolocalização:** o app pede a localização para buscar o clima e o horário local na [Open-Meteo](https://open-meteo.com/), que não precisa de chave. Se a permissão for negada, o app usa um cenário padrão.
- **Áudio:** os navegadores só liberam som depois de uma interação na página. Clique em qualquer lugar ou use os controles de som para ativar o áudio.

---

## Estrutura do projeto

```
app/            Rotas do Next.js (página principal, login e API)
  api/auth/     Login e logout
  api/devops/   Board e work items do Azure DevOps (chamados pelo servidor)
components/     Componentes React (HUD, painéis, UI)
game/           Cena do escritório em Phaser
lib/            Integração com Azure DevOps, sessão, clima e áudio
public/audio/   Gravação de chuva usada no som ambiente
proxy.ts        Protege as rotas e exige login
```

O PAT fica só no servidor. O navegador nunca recebe o token.

---

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| A tela de login não aceita as credenciais | Variáveis de login ausentes ou erradas | Confira `APP_LOGIN_USERNAME`, `APP_LOGIN_PASSWORD` e `APP_LOGIN_SECRET` e reinicie o servidor. |
| O board não carrega ou dá erro 401/403 | PAT inválido, expirado ou com escopo insuficiente | Gere um novo PAT com os escopos listados acima. |
| `AZURE_DEVOPS_ORG ou AZURE_DEVOPS_PROJECT inválido` | O valor tem URL ou caracteres não aceitos | Use só o nome, sem `https://dev.azure.com/`. |
| Algum time não aparece | Filtro em `AZURE_DEVOPS_TEAMS` ou limite de 40 times | Confira os nomes no filtro. |
| Não é possível mover work items | Escrita desabilitada | Use `AZURE_DEVOPS_ALLOW_WRITES=true` e um PAT com **Work Items → Read & write**. |
| Sem som | Bloqueio de autoplay do navegador | Clique na página para liberar o áudio. |
| O clima não muda | Localização negada | Permita a localização para o site nas configurações do navegador. |
| `pnpm: command not found` | pnpm não instalado | Rode `corepack enable` ou `npm install -g pnpm`. |

---

## Créditos

- Som de chuva: gravação "Rain (1).ogg" em domínio público, do [Wikimedia Commons](https://commons.wikimedia.org/).
- Dados de clima: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
