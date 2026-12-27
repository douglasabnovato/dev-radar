# Histórico do README

Trechos que saíram do README em 25/12/2026, sem mudança no texto. O estado atual está no README e no MVP.md.

> **Projeto de estudo.** Estado conferido em 31/10/2026: os endereços que seguem fora do ar foram retirados deste README. Detalhes em [docs/AVALIACAO.md](AVALIACAO.md) e próximos passos em [docs/PLANO-ESTRATEGICO.md](PLANO-ESTRATEGICO.md).

## Estado e próximos passos (conferido em 18/11/2026)

Projeto de estudo (N1): 9 de 10 critérios aplicáveis atendidos. Finalizado: não. O critério 9 está Parcial desde 21/12/2026: em 24/12/2026, às 8h05, eram 20 alertas abertos do Dependabot sem decisão, 3 deles críticos. O número muda toda semana; os pacotes estão no [critério 9 do MVP](MVP.md). O nº 621, o `minimatch` do app móvel, tem correção desde 27/12/2026 ([ADR-006](ARQUITETURA.md#adr-006--aceitar-os-alertas-de-desenvolvimento-do-dependabot)); ele fica nas ferramentas de build e não entra no app. A `master` exige PR e os 4 jobs do CI verdes (ruleset `principal-protegida`, #62).

**O que foi feito**
- Web migrada do Create React App para Vite e app móvel incluído no CI (#48); `zod` 4 na API (#50 a #56).
- CI nos PRs para `developer/**`, `axios` 1.x no app e aviso quando a cota do GitHub acaba (#60).
- Ciclo de 07/11/2026: app móvel migrado do Expo 43 para o Expo 57, com React Navigation 7; o `npm audit` do app foi para 0 crítico e 0 alto (#63). O CI empacota o app para Android.
- Fluxo principal percorrido no navegador com Playwright, no job `e2e` do CI (#64); `npm run demo` sobe a API sem MongoDB.
- Ciclo de 15/11/2026: axe no teste de navegador, em 3 estados (#70); token opcional do GitHub, `GITHUB_TOKEN`, para subir a cota de consultas (#65); mongoose 6.13.12; hipótese com meta no `docs/MVP.md`.
- 16 e 17/11/2026: `glob` fora do app (#81 na sprint e #77 na `master`) e ADR-006 para os alertas que não chegam ao app (#78).

**O que queremos fazer**
- #69 Abrir o app migrado (Expo 57) num aparelho.
- #85 Testar erro, vazio e localização negada na tela do mapa do app.
- #84 Manter o `docs/MVP.md` e este README iguais ao que a API mostra.
- #61 Decidir a publicação no Render (responsável). O endereço `dev-radar.onrender.com` respondeu 404 em 18/11/2026, por isso não há link aqui.
- O `overrides` do `minimatch` (ADR-006) se revê na migração para o Expo 58.

## Configurar Ambiente

- nodejs
- chocolatey 
- npm
- yarn
- vscode
- extensões vscode: drácula e material icon theme

| Momento | Nota MVP | Situação |
|---|---|---|
| Antes (27/09/2026) | 3,10 | Reprovado — credenciais do banco no código, tempo real quebrado e app móvel sem compilar |
| Depois (27/09/2026) | 7,68 | Aprovado — falta trocar a senha do Atlas e validar o app num aparelho |
