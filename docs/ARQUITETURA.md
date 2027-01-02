# Arquitetura — DevRadar

## 1. Visão C4

```mermaid
flowchart LR
  W([Dev na web]) -->|POST /devs| API
  M([Pessoa no app]) -->|GET /search| API
  M <-->|Socket.IO new-dev| API[DevRadar API<br/>Node 20.19+ · Express · Socket.IO]
  API -->|HTTPS| GH[(API do GitHub)]
  API --> DB[(MongoDB Atlas<br/>índice 2dsphere)]
```

| Contêiner | Pasta | Tecnologia | Hospedagem gratuita |
|---|---|---|---|
| API + WebSocket | `backend/` | Node 20.19+ (CI em 22), Express 4, Socket.IO 4, Mongoose 9, zod | Render (web service free; suporta WebSocket) |
| Web | `web/` | React 18, Vite 8 | Render (site estático) |
| Mobile | `mobile/` | Expo, React Native, react-native-maps | Expo Go (desenvolvimento) |
| Banco | — | MongoDB Atlas M0 (512 MB grátis) | Atlas |

## 2. Componentes da API (inversão de dependência)

```mermaid
flowchart TB
  routes --> DevController & SearchController
  DevController --> repo[(repository)] & github[githubService] & notifier[websocket notifier]
  SearchController --> repo
  repo -.implementação.-> mongo[mongoDevRepository]
  repo -.nos testes.-> mem[repositório em memória]
```

`createApp({ repository, github, notifier })` recebe as dependências; os testes usam fakes em memória porque o ambiente de CI não baixa o binário do MongoDB.

## 3. Modelo de dados (documento `devs`)

| Campo | Tipo | Regra |
|---|---|---|
| `github_username` | string | único, minúsculo |
| `name`, `avatar_url`, `bio` | string | vindos do GitHub |
| `techs` | string[] | minúsculas, sem duplicatas; índice |
| `location` | GeoJSON Point | `[longitude, latitude]`; índice `2dsphere` |
| `createdAt`, `updatedAt` | date | `timestamps` |

A busca usa `$near` com `$maxDistance` (metros) sobre o índice 2dsphere: os resultados já vêm ordenados por distância, sem calcular distância para todos os documentos.

## 4. Contrato REST e tempo real

| Método | Rota | Entrada | Saída |
|---|---|---|---|
| GET | `/health` | — | `{status}` |
| GET | `/devs` | — | `Dev[]` (até 200, mais recentes) |
| POST | `/devs` | `github_username`, `techs`, `latitude`, `longitude` | `201 Dev` novo · `200 Dev` já existente · `400` · `404` GitHub · `503` GitHub fora |
| PUT | `/devs/:github_username` | `techs?`, `latitude?` + `longitude?` | `200 Dev` · `404` |
| DELETE | `/devs/:github_username` | — | `204` · `404` |
| GET | `/search` | `latitude`, `longitude`, `techs` | `{ devs }` num raio de 10 km |

Socket.IO: o cliente conecta com `query = { latitude, longitude, techs }`; recebe `new-dev` quando alguém a menos de 10 km cadastra uma tecnologia buscada.

## 5. Decisões (ADR)

### ADR-001 — Credenciais só por ambiente
- `MONGODB_URI` obrigatório; a API não sobe sem ele. A senha antiga precisa ser trocada no Atlas porque está no histórico.

### ADR-002 — Repositório injetável
- Permite testar regras e HTTP sem MongoDB e trocar o banco no futuro.

### ADR-003 — Tecnologias em minúsculas
- Garante que "React" e "react" se encontrem no `$in`. Consequência: a lista aparece em minúsculas.

### ADR-004 — POST idempotente
- Cadastro repetido devolve 200 com o registro atual; o índice único fecha a corrida entre duas requisições.

### ADR-005 — Mobile corrigido sem atualizar o SDK (superada em 09/11/2026)
- Em 09/11/2026 o app foi migrado do Expo SDK 43 para o 57, com React Navigation 7 no lugar do `react-navigation` 4 (#63). Falta abrir as telas num aparelho (#69).

### ADR-006 — Aceitar os alertas de desenvolvimento do Dependabot
- **Status:** vale a regra geral abaixo. O nº 621 foi corrigido: o GitHub o fechou em 30/12/2026, às 22h28 (`fixed_at` 2026-12-31T01:27:55Z), e ele não precisa mais de aceite. Três alertas de desenvolvimento entram pela mesma regra (adendo de 02/01/2027). **Data:** 16/11/2026.
- **Contexto:** em 16/11/2026, às 14h39, `gh api "repos/douglasabnovato/dev-radar/dependabot/alerts?state=open&per_page=100"` devolveu 3 alertas, todos em `mobile/package-lock.json`. API e web não têm alerta. Regra para os alertas, ordem do responsável repassada pelo DG líder em 16/11/2026: "Regra geral por ADR. alertas que nao atrapalham a producao, pode passar. os que atrapalham, entender, escolher a melhor estrategia para manter a funcionalidade". "Produção" é a API e a web publicadas e o JavaScript que o Metro empacota no app (estudo N1, roda no Expo Go, sem build em loja).
- **Decisão:**

| Alerta | Pacote | Severidade | Quem o puxa | Por que não chega à produção |
|---|---|---|---|---|
| #621 | `minimatch` 10.2.6 (GHSA-g3hv-75wg-m249) | média | `expo` → `@expo/fingerprint` 0.20.16 | Ferramenta de build e da CLI do Expo; fora do bundle. A correção só existe na versão 11, que o Expo 57 não aceita. |
| #613 | `deepmerge` 4.3.1 (GHSA-gcqx-w48m-w2h4) | baixa | `jest` → `@jest/core` → `jest-config` | Só roda nos testes, em dependência de desenvolvimento. Sem versão corrigida publicada. |
| #620 | `glob` (GHSA-3g3m-2fjr-6pw4) | média | CLI e config do Expo | Fora desta ADR: corrigido na sprint-19 (PR #81, `glob` 14.0.4); fecha no merge na `master`. |

- **Prova** (16/11/2026, `mobile/` no clone da `developer/sprint-2026-11-19`, depois de `npm ci`): `npm ls minimatch deepmerge glob --all` mostra `minimatch@10.2.6` só sob `@expo/fingerprint`, `deepmerge@4.3.1` só sob `jest-config` e todo `glob` 9 a 14 em 14.0.4. `npx expo export --platform android --source-maps`: 960 módulos no mapa de fontes, 0 de `minimatch`, `glob`, `deepmerge`, `@expo/fingerprint` ou `jest`; o único arquivo de `@expo/cli` é o carregador de módulos do Metro (`metro-require/require.js`). `npm audit --omit=dev`: 3 moderados, todos na cadeia `expo` → `@expo/fingerprint` → `minimatch`. Nenhum alerta foi fechado ou dispensado pela API.
- **Consequências:** o risco fica no ambiente de quem desenvolve e no CI (CLI do Expo e testes), não no site, na API nem no app empacotado. Os alertas #621 e #613 seguem abertos no GitHub e contam como cobertos no critério 9 do `docs/MVP.md`. De 23/10 a 26/11/2026, 12 runs de atualização do Dependabot falharam na `master` com `security_update_not_possible`. O workflow `CI` ficou em 21 de 21 verdes no mesmo período (#91).
  - 6 runs, de 01/11, eram de alertas que a migração para o Expo 57 corrigiu em 16/11: `image-size` #557 e `decode-uri-component` #533 e #585.
  - 1 run, de 01/11, era do `minimatch` 3.1.5 da `web`, que não tem alerta aberto hoje.
  - 5 runs, de 01 e 16/11, são do `minimatch` 10.2.6 do app, o #621. Em 16/11, a única saída seria baixar o `expo` de 57.0.32 para 52.0.49.
  - Esses runs não medem o CI e não pedem correção no código. A meta do critério 10 do `docs/MVP.md` mede só o workflow `CI`.
  - **A conta**, para refazer. O `CI` é o `path` `.github/workflows/ci.yml`, e não o nome, que pode mudar:
    ```
    gh api "repos/douglasabnovato/dev-radar/actions/runs?branch=master&created=2026-10-23..2026-11-26&per_page=100" --paginate --jq '.workflow_runs[] | [.path, .conclusion] | @tsv'
    ```
  - **A regra:** se aparecer um run não verde com outra causa, a conta reabre e o run é investigado. Vale para um run do `CI` e para um do Dependabot com causa diferente de `security_update_not_possible`.
- **Quando revisar:** se `minimatch`, `deepmerge` ou `@expo/fingerprint` aparecerem no mapa de fontes do `npx expo export`; se sair correção sem versão maior dentro do Expo 57; na migração para o Expo SDK 58.

#### Adendo de 27/12/2026: o `minimatch` do Expo tem correção

- **O que muda:** `overrides` no `mobile/package.json` põe o `minimatch` 11 no `@expo/fingerprint`. O nº 621 fecha quando esta versão chegar à `master`, e outro alerta do mesmo pacote fecha junto. Até lá, ele fica **à espera do aceite do responsável**.
- **Origem do registro antigo:** só a regra geral de 16/11/2026. O responsável não aceitou o alerta em particular.
- **Por que dá:** o `@expo/fingerprint` só cria `Minimatch` e chama `match`. Em 27/12/2026, as funções do `@expo/fingerprint` 57 que usam o `minimatch` (`src/utils/Path.ts`), com os 37 padrões padrão dele e mais 6 de exemplo, deram o mesmo resultado em 400 mil caminhos com o 10.2.6 e com o 11.0.26.
- **O risco era baixo:** o código do Expo registra que a falha não se aplica a ele, porque não muda o `optimizationLevel`.
- **Só o CI prova:** a instalação pelo lock e os testes do app. O cálculo do `fingerprint` inteiro não foi rodado.
- **Rever** quando o `@expo/fingerprint` pedir o `minimatch` 11: o `overrides` pode sair. Em 27/12/2026, nem o 0.23.1 pede.

#### Adendo de 02/01/2027: três alertas de desenvolvimento dispensados pelo GitHub

O GitHub dispensou estes alertas por uma regra automática dele, sem decisão de ninguém. O que os decide é a regra geral de 16/11/2026: "alertas que nao atrapalham a producao, pode passar". O responsável não avaliou cada um em particular.

| Alerta | Pacote | Severidade | Quem o puxa | Por que não chega à produção | Correção |
|---|---|---|---|---|---|
| #646 | `parse5` 7.3.0 (GHSA-wp8c-jm64-5g84) | alta | `jest-expo` → `jest-environment-jsdom` → `jsdom` | Só roda nos testes do app. | 8.1.1, outra versão maior |
| #643 | `semver` 7.0.0 (GHSA-rfgr-cjwv-66j6) | média | `nodemon` → `simple-update-notifier` | Só roda no `npm run dev`; a API sobe com `node src/index.js`. | 7.8.6; some com a saída do `nodemon` (#131) |
| #141 | `semver` 7.0.0 (GHSA-c2qf-rxjj-qqgw) | alta | o mesmo do nº 643 | o mesmo do nº 643 | 7.5.2; some com a saída do `nodemon` (#131) |

- **Prova** (02/01/2027, na `master` `2e3e55a`): os 3 `package-lock.json` foram percorridos só pelas dependências de produção. Nem `parse5` nem `semver` 7.0.0 aparecem em `backend` (111 pacotes), `web` (32) ou `mobile` (615). O app tem `semver` 6.3.2 e 7.8.6, fora da faixa dos alertas. Nos locks, os dois pacotes têm `"dev": true`, e o `render.yaml` instala a API com `npm ci --omit=dev`.
- **Não refeito nesta data:** o mapa de fontes do `npx expo export` e o `npm audit`.
- **Nesta versão, o `nodemon` saiu** (#131): o `npm run dev` usa o `node --watch`, e o `semver` 7.0.0 não está mais no lock. Os nº 643 e 141 devem aparecer como corrigidos quando ela chegar à `master`. Fica o nº 646.
- **Rever** se um dos dois aparecer entre as dependências de produção. O risco fica com quem desenvolve e com o CI.

## 6. Fora do escopo
- Autenticação (hoje qualquer pessoa pode editar/remover um cadastro pelo nome de usuário — aceitável no MVP de portfólio, mas precisa de login com GitHub OAuth antes de uso real).
- Atualização do Expo SDK. Os testes da tela do mapa do app entraram em 26/11/2026 (#85 e #100); o app num aparelho segue na #69.
