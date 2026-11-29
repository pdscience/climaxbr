# SENTINELA-FOGO v2 — Design

**Data:** 2026-11-28

## Intenção

Transformar o `index.html` único (2.498 linhas, Vue 3 via CDN, Leaflet via CDN, Tailwind Play CDN) em um projeto Vue mantível, preservando o monitoramento de dados via API e estendendo a lógica de risco — hoje restrita a queimadas — para outros incidentes meteorológicos. A arquitetura permanece 100% frontend: sem backend, banco, autenticação ou modelo de machine learning.

## Goals

1. Migrar sem regressão de layout visual, mapa tático, boletim/despacho, modo simulação e cache local.
2. Separar o IIFE em componentes Vue SFC, serviços de API, composables, utilitários e um motor de riscos.
3. Implementar cinco módulos de risco sob um contrato comum: queimadas (regra 30-30-30 existente), alagamento, tempestade com raios, onda de calor e ventos fortes.
4. Permitir selecionar o fenômeno ativo na interface, com telemetria, parecer, boletim, copiar e baixar coerentes com a seleção.
5. Produzir build com Vite e Tailwind compilado, sem dependências de CDN em runtime.

## Non-goals

Backend, persistência histórica, login, modelo preditivo treinado, múltiplas páginas, troca do provedor de tiles ou do provedor de dados meteorológicos.

## Anti-goals

Perder o visual tático atual, quebrar o parser do INPE WFS, exigir chaves de API ou transformar o parecer automático em previsão determinística.

## Restrições descobertas no código atual

- `index.html:11` Tailwind Play CDN; `:818–819` Vue 3 e Leaflet via CDN; `:25–275` CSS inline; `:820–2493` IIFE `'use strict'`.
- Constantes em `:838–869`: raio de 60 km, local padrão Dourados/MS, `UF_BY_STATE`, `RISK_META`, URLs de Open-Meteo/geocoding/INPE WFS (`dados_abertos:focos_48h_br_todosats`), prefixo de cache.
- `fetchJSON` em `:1092–1113` (GET CORS, `no-store`, `AbortController` com timeout padrão 12 s).
- `calculateRisk` em `:1116–1161`: regra 30-30-30 (temp ≥ 30 °C, umidade ≤ 30%, vento efetivo ≥ 30 km/h), score ponderado 40/35/25 com fixação por faixa de nível.
- Parâmetros Open-Meteo em `:1244–1246`: `current`/`hourly`/`daily` sem `cape` e sem `apparent_temperature` horário.
- `normalizeWeather` em `:1178–1238`; `fetchInpeHotspots` em `:1368–1398`; `buildScenario` em `:1399–1501`.
- `actionsFor` em `:1503–1542`, `buildDispatch` em `:1544–1564`, `buildBulletin` em `:1565–1691`.
- Cache `localStorage` com TTL de 6 h em `:1754–1772`; carregamento com proteção contra respostas obsoletas em `:1933–2014`.
- Mapa Leaflet em `:2243–2385` (cones de dispersão, círculos 10/30/60 km, vetor de vento, marcadores de focos).
- Abas do parecer em `:713–720` (`full` / `dispatch`); `activeTab` em `:1710`.

## Abordagens consideradas

1. **Evolução incremental (escolhida).** Portar a lógica validada para módulos Vue/Vite, mantendo comportamento e aparência. Risco baixo de regressão; exige revisão do IIFE.
2. **Reescrita limpa.** Mesmo stack, reconstruindo a lógica do zero. Código mais limpo, porém refaz geodésia, boletim e integrações já validadas — mais tempo e mais risco de perder detalhes operacionais.

## Decisões de implementação

- Stack: Vue 3 SFC + Vite, JavaScript (sem TypeScript), Tailwind compilado via PostCSS, Leaflet como dependência npm, Vitest para as regras puras.
- Estrutura: `src/components/` (cabeçalho, localização, telemetria, mapa, parecer, 72 h, notas, seletor de risco), `src/composables/` (relógio, cache, mapa, dados), `src/services/` (http, openMeteo, inpe, geocoding), `src/lib/` (format, datetime, geo, bulletin, `risk/` com `registry` + um arquivo por fenômeno), `src/data/` (constantes e simulação). O `index.html` original é preservado em `legacy/index.html` como referência.
- Contrato do motor de risco: cada módulo exporta `evaluate(weather, hotspots, location)` e retorna `{ id, label, level, score, criteria, inputs, narrative, peak, actions }`, com `level` em `baixo | moderado | alto | critico`. O `registry` expõe a lista de módulos e uma função de avaliação agregada.
- Regras dos novos fenômenos usam apenas variáveis do Open-Meteo: `cape` e `apparent_temperature` passam a ser solicitadas; se ausentes na resposta, o módulo correspondente degrada sem erro e não conta esse critério.
- Níveis e faixas de score seguem `RISK_META` e as bandas existentes (baixo 0–38, moderado 39–64, alto 65–89, crítico ≥ 90).
- O mapa permanece dedicado a focos de calor e dispersão de pluma; os demais incidentes aparecem em telemetria, seletor de risco, parecer e linha do tempo de 72 h.
- Limiares numéricos e ações operacionais de cada novo fenômeno são escolhidos pelo implementador, documentados no código e coerentes com o tom dos textos atuais.

## A cargo do implementador

- Calibração dos limiares e redação das ações operacionais em português, no tom dos textos existentes.
- Disponibilidade de Node/npm no ambiente (verificado: Node 24.22.2, npm 11.19.1).
- O diretório não é um repositório Git; não há etapas de commit.
