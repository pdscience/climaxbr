# SENTINELA-FOGO v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrar o painel single-file para um projeto Vue 3/Vite mantível e ampliar o motor de risco de queimadas para alagamento, tempestade, onda de calor e ventos fortes, sem backend e sem perder o comportamento atual.

**Architecture:** Evolução incremental: portar as funções validadas do IIFE (`legacy/index.html`) para serviços, utilitários, composables e componentes SFC, com um motor de risco modular sob um contrato comum. A UI mantém o visual tático e passa a ter um seletor de fenômeno; o mapa continua dedicado a focos e dispersão de pluma.

**Tech Stack:** Vue 3 (SFC, Composition API), Vite, Tailwind CSS compilado via PostCSS, Leaflet via npm, Vitest, JavaScript.

**Spec:** `docs/superpowers/specs/2026-11-28-sentinela-fogo-v2-design.md`

## Global Constraints

- Sem backend, banco, login, chaves de API, roteamento ou modelo de ML. Uma única página.
- Node 24.22.2 / npm 11.19.1 disponíveis. O diretório **não é repositório Git**: não há etapas de commit.
- Preservar verbatim: regra 30-30-30, textos do boletim/despacho de queimadas, cones e círculos do mapa, cache `localStorage` de 6 h, modo simulação, idioma pt-BR e tom operacional dos textos.
- Constantes inalteradas: raio `MONITOR_RADIUS_KM = 60`, local padrão Dourados/MS, `UF_BY_STATE`, `RISK_META`, URLs e camada INPE `dados_abertos:focos_48h_br_todosats`.
- Níveis: `baixo | moderado | alto | critico`; bandas de score: baixo 0–38, moderado 39–64, alto 65–89, crítico ≥ 90.
- Nenhuma dependência de CDN em runtime: Vue, Leaflet e Tailwind passam a vir do build.
- Todo texto de interface e boletim em português; números e datas em formato pt-BR.

## Review Focus

- `cape` ausente na resposta do Open-Meteo: o módulo de tempestade não lança erro, não conta o critério indisponível e ainda classifica com `weather_code`/rajadas — teste em Task 6, Step 1.
- INPE WFS vazio ou com features malformadas: estado `empty`, zero marcadores e nenhuma exceção — teste em Task 3, Step 1.
- Respostas concorrentes após troca rápida de local: respostas obsoletas são descartadas pelo contador de sequência — teste em Task 8, Step 1.
- `localStorage` indisponível, corrompido ou com cache expirado: segue para estado `error` sem quebrar o painel — teste em Task 8, Step 1.
- Alternância simulação + troca de fenômeno: boletim copiado/baixado corresponde ao fenômeno ativo e marca dados sintéticos — testes em Task 7, Step 1 e verificação manual em Task 11.

---

### Task 1: Scaffold do projeto Vite

**Files:**
- Create: `package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `src/main.js`, `src/style.css`
- Rename: `index.html` → `legacy/index.html`

**Interfaces:**
- Produces: scripts `dev`, `build`, `preview`, `test`; `src/main.js` monta `App.vue` em `#app`; `src/style.css` contém os tokens `:root` e as classes portadas de `legacy/index.html:25–275`.

- [ ] **Step 1: Mover o original para referência e criar a estrutura**

```bash
mkdir -p src/components src/composables src/services src/lib/risk src/data tests
mv index.html legacy/index.html
```

- [ ] **Step 2: Criar `package.json` com Vue 3, Vite, Tailwind 3, PostCSS, Autoprefixer, Leaflet e Vitest, e os quatro scripts (`dev`, `build`, `preview`, `test`).** Incluir `@vitejs/plugin-vue` em `devDependencies`.

- [ ] **Step 3: Criar `vite.config.js` com o plugin Vue e bloco `test` do Vitest (environment `node`), `tailwind.config.js` com o `content` apontando para `index.html` e `src/**/*.{vue,js}`, `postcss.config.js` com tailwindcss + autoprefixer.**

- [ ] **Step 4: Criar o novo `index.html`** com `<div id="app"></div>`, `<script type="module" src="/src/main.js"></script>`, metadados e favicon copiados de `legacy/index.html:1–9`, sem tags de CDN.

- [ ] **Step 5: Criar `src/main.js`** importando `./style.css`, `createApp` de `vue` e `App` de `./App.vue`, montando em `#app`.

- [ ] **Step 6: Portar o CSS de `legacy/index.html:25–275` para `src/style.css`**, preservando os tokens `:root`, classes `.panel`, `.btn`, `.risk-*`, `.map-*`, `.analysis-*`, animações e as diretivas `@tailwind base/components/utilities` no topo.

- [ ] **Step 7: Criar `src/App.vue` temporário** com um único `<template>` contendo `<h1>SENTINELA-FOGO</h1>` para permitir o build.

- [ ] **Step 8: Instalar e verificar**

Run: `npm install && npm run build && npm run test -- --run`
Expected: build conclui sem erros; Vitest reporta "No test files found" (aceitável nesta etapa).

---

### Task 2: Utilitários puros (formatação, datas, geodésia)

**Files:**
- Create: `src/lib/format.js`, `src/lib/datetime.js`, `src/lib/geo.js`
- Test: `tests/lib/format.test.js`, `tests/lib/datetime.test.js`, `tests/lib/geo.test.js`

**Interfaces:**
- Consumes: constantes de `legacy/index.html:871–1070` (portar como funções nomeadas).
- Produces: `clamp`, `numeric`, `formatNumber`, `formatInteger`, `formatDistance`, `formatCoordinate`, `dms`, `compass16`, `toRadians`, `toDegrees`, `haversineKm`, `bearingBetween`, `destinationPoint`, `buildCone`, `stateToUF`, `escapeHtml`; `localISOInZone`, `addHoursISO`, `dateFromISO`, `dateShort`, `weekdayShort`, `dateLong`, `formatEmission`, `timezoneOffsetSeconds`, `offsetLabel`.

- [ ] **Step 1: Escrever testes que fixam os valores exatos do legado**

```js
// tests/lib/geo.test.js
it('distância e bearing entre Dourados e Campo Grande', () => {
  expect(haversineKm(-22.22111, -54.80556, -20.4697, -54.6201)).toBeCloseTo(196, 0)
  expect(bearingBetween(-22.22111, -54.80556, -20.4697, -54.6201)).toBeCloseTo(9, 0)
})
expect(compass16(52)).toBe('NE'); expect(dms(-22.22111, 'lat')).toContain('22°')
expect(formatDistance(8.4)).toContain('km'); expect(formatNumber(41.83, 1)).toBe('41,8')
expect(stateToUF('Mato Grosso do Sul')).toBe('MS')
expect(offsetLabel(-14400)).toBe('-04:00')
```

- [ ] **Step 2: Rodar os testes e confirmar que falham** por módulos inexistentes.

- [ ] **Step 3: Portar as funções de `legacy/index.html:871–1070`**, com assinaturas nomeadas acima e sem efeitos colaterais.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib` e garantir PASS.**

---

### Task 3: Serviços de API

**Files:**
- Create: `src/services/http.js`, `src/services/openMeteo.js`, `src/services/inpe.js`, `src/services/geocoding.js`, `src/lib/constants.js`
- Test: `tests/services/openMeteo.test.js`, `tests/services/inpe.test.js`

**Interfaces:**
- Consumes: `numeric` e `weatherDescription`/`WEATHER_CODES` (portar a tabela em `openMeteo.js`).
- Produces: `fetchJSON(url, options) -> Promise<any>` (GET CORS, `no-store`, timeout padrão 12.000 ms); `fetchOpenMeteo(lat, lon) -> Promise<weather>`; `normalizeWeather(payload) -> weather`; `fetchInpeHotspots(lat, lon, radiusKm) -> Promise<{hotspots}>`; `fetchGeocoding(query) -> Promise<Array>`; `WEATHER_CODES`, `DEFAULT_LOCATION`, `MONITOR_RADIUS_KM`, `RISK_META`, `UF_BY_STATE`, `CACHE_PREFIX`, URLs em `src/lib/constants.js`.

**Formato `weather`:** `{ source, simulated:false, timezone, utcOffsetSeconds, elevation, fetchedAt, current, hourly, daily }`; `current` e cada `hourly[i]` ganham `cape` e `apparent`; `daily` mantém os campos atuais.

- [ ] **Step 1: Escrever testes com `fetch` mockado**

- `normalizeWeather` com payload de exemplo produz `current.temp === 31.2`, `current.cape === 1800`, `hourly[0].apparent === 34.1` e `hourly.length === 3`.
- `normalizeWeather` com payload sem `cape` produz `cape === null` em `current`/`hourly`, sem exceção.
- `fetchOpenMeteo(-22.22, -54.8)` monta URL com `current` contendo `cape` e `hourly` contendo `cape,apparent_temperature`.
- `fetchJSON` com `AbortController` acionado rejeita com mensagem contendo "tempo limite".
- `fetchInpeHotspots` com `FeatureCollection` vazia retorna `{hotspots: []}`; com feature sem `geometry` ignora a feature.
- `fetchInpeHotspots` monta URL WFS com `CQL_FILTER` contendo `DWITHIN` e raio em graus derivado de 60 km.

- [ ] **Step 2: Rodar os testes e confirmar que falham.**

- [ ] **Step 3: Portar `fetchJSON` (`:1092–1113`), `normalizeWeather` (`:1178–1238`) e `fetchOpenMeteo` (`:1240–1255`)**, adicionando `cape` a `current`/`hourly` e `apparent_temperature` a `hourly`, com fallback `null` quando ausentes.

- [ ] **Step 4: Portar `fetchInpeHotspots` (`:1333–1398`) e `fetchGeocoding` (`:1321–1332`)**, filtrando features sem `geometry`/coordenadas válidas.

- [ ] **Step 5: Mover constantes para `src/lib/constants.js`** e rodar `npm run test -- --run tests/services` até PASS.

---

### Task 4: Helpers de previsão

**Files:**
- Create: `src/lib/forecast.js`
- Test: `tests/lib/forecast.test.js`

**Interfaces:**
- Consumes: `weather` de Task 3, `calculateRisk` de Task 5 (injetado como argumento em `buildWindowSummary`).
- Produces: `getUpcomingHours(weather, limit) -> Array`; `buildWindowSummary(weather, riskFn) -> {maxTemp, minHumidity, maxGust, maxWind, peakTime, criticalCount, peakRisk}`; `buildForecastTimeline(weather) -> Array<{date, tempMax, tempMin, humidityMin, windMax, gustMax, precipSum, windDir, uvMax}>`.

- [ ] **Step 1: Testar com weather sintético de 5 horas que cruza o horário atual:** `getUpcomingHours(w, 3)` retorna exatamente as 3 horas seguintes, ignorando horas passadas; `buildWindowSummary` retorna `maxTemp === 39`, `minHumidity === 18`, `peakTime` igual ao horário de maior risco calculado por `riskFn` falso.

- [ ] **Step 2: Rodar e confirmar falha por módulo inexistente.**

- [ ] **Step 3: Portar `:1257–1320`,** trocando a chamada direta a `calculateRisk` pelo parâmetro `riskFn`.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/forecast.test.js` até PASS.**

---

### Task 5: Contrato do motor de risco, shared e módulo de queimadas

**Files:**
- Create: `src/lib/risk/shared.js`, `src/lib/risk/fire.js`, `src/lib/risk/registry.js`
- Test: `tests/lib/risk/shared.test.js`, `tests/lib/risk/fire.test.js`

**Interfaces:**
- Consumes: `RISK_META` de Task 3.
- Produces: `levelFromCriteria(metCount, attention) -> level`; `clampScoreByLevel(score, level) -> number`; `levelMeta(level) -> RISK_META[level]`; `peekHour(weather, picker) -> string|null`; `evaluateFire(weather, hotspots, location) -> RiskResult`; `RISK_MODULES` e `evaluateRisk(id, weather, hotspots, location)` / `evaluateAll(...)`.

**RiskResult (todos os módulos):** `{ id, label, level, score, meta, criteria: object, inputs: object, narrative: string[], peak: string|null, actions: string[] }`. O módulo `fire` acrescenta `extremeCount`, `effectiveWind`, `temp`, `humidity`, `wind`, `gust`.

- [ ] **Step 1: Testes de `shared` e do legado 30-30-30**

```js
expect(levelFromCriteria(3, true)).toBe('critico')
expect(levelFromCriteria(2, true)).toBe('alto')
expect(levelFromCriteria(0, true)).toBe('moderado')
expect(clampScoreByLevel(70, 'moderado')).toBe(64)
const r = evaluateFire(weatherWith(41, 12, 43, 67), [], loc)
expect(r.level).toBe('critico'); expect(r.score).toBeGreaterThanOrEqual(90)
expect(r.criteria).toEqual({ temp: true, humidity: true, wind: true })
```

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Implementar `shared.js`** com as bandas de `Global Constraints` e `fire.js` portando `legacy/index.html:1116–1161` exatamente (pesos 40/35/25 e fixações por nível).

- [ ] **Step 4: Implementar `registry.js`** com os cinco ids (`fire`, `flood`, `storm`, `heat`, `wind`), rótulos em pt-BR e `evaluateRisk` retornando `null` para id desconhecido. Nesta etapa, os quatro módulos novos podem ser stubs temporários que retornam `evaluateFire`-like com `id` próprio; serão substituídos na Task 6.

- [ ] **Step 5: Rodar `npm run test -- --run tests/lib/risk` até PASS.**

---

### Task 6: Módulos de risco para novos incidentes

**Files:**
- Create: `src/lib/risk/flood.js`, `src/lib/risk/storm.js`, `src/lib/risk/heat.js`, `src/lib/risk/wind.js`
- Test: `tests/lib/risk/incidents.test.js`

**Interfaces:**
- Consumes: `shared.js` de Task 5, `getUpcomingHours` de Task 4, `weather` de Task 3.
- Produces: `evaluateFlood`, `evaluateStorm`, `evaluateHeat`, `evaluateWind` com o `RiskResult` de Task 5. Cada módulo calcula `peak` com `peekHour` usando sua variável primária.

**Limiares e pesos (fixos):**

| id | critérios (3) | atenção | score |
|---|---|---|---|
| flood | `rain24h >= 100 mm`, `peakHourly >= 20 mm/h`, `maxProbability >= 80%` | `rain24h >= 50 \|\| peakHourly >= 10 \|\| maxProbability >= 60` | `(rain24h/150)*45 + (peakHourly/40)*35 + (maxProbability/100)*20` |
| storm | `capeMax >= 2000 J/kg`, `weather_code em [95,96,99] nas 24h`, `gustMax >= 50 km/h` | `capeMax >= 1000 \|\| hasThunder \|\| gustMax >= 35` | `(capeMax/3000)*40 + (hasThunder?40:0) + (gustMax/80)*20` |
| heat | `apparentMax >= 40 °C`, `humidityMin <= 25%`, `uvMax >= 11` | `apparentMax >= 36 \|\| humidityMin <= 35 \|\| uvMax >= 8` | `((apparentMax-28)/18)*45 + ((45-humidityMin)/35)*30 + (uvMax/14)*25` |
| wind | `gustMax >= 60 km/h`, `windMax >= 40 km/h`, `gustRatio >= 1.4` | `gustMax >= 40 \|\| windMax >= 25` | `(gustMax/90)*45 + (windMax/60)*35 + (clamp((gustRatio-1)/0.8,0,1))*20` |

- `rain24h` = soma de `precipitation` nas 24 horas retornadas por `getUpcomingHours(weather, 24)`; `peakHourly` = maior `precipitation` hora a hora; `maxProbability` = maior `probability`.
- `capeMax` = maior `cape` horário; quando todos os valores são `null`, o critério é `false`, o termo do score contribui 0 e `narrative` registra "CAPE indisponível na resposta da API".
- `apparentMax` = maior `apparent`; se indisponível, usar maior `temp` e registrar a substituição em `narrative`.
- `gustRatio` = `gustMax / max(windMax, 1)`.
- Cada módulo fornece `actions` com 4 a 8 frases operacionais em pt-BR por nível, no tom de `legacy/index.html:1503–1542`; `narrative` com 2 a 3 frases descrevendo os valores medidos e a tendência; `inputs` com os valores brutos usados.

- [ ] **Step 1: Escrever testes**

- Para cada módulo, um weather com todos os critérios atendidos → `level === 'critico'` e `score >= 90`; um weather neutro → `level === 'baixo'`.
- `evaluateStorm` com todos os `cape` nulos e `weather_code = 95` e `gust = 60` → não lança, `criteria.cape === false`, `level === 'alto'`, `narrative` contém "CAPE indisponível".
- `evaluateHeat` com `apparent` nulo e `temp = 41` → usa `temp` como fallback e `narrative` registra a substituição.
- `evaluateFlood` com `rain24h = 100`, `peakHourly = 20`, `probability = 80` → `criteria` todos `true`.
- Cada resultado possui `meta.label`, `peak` com formato ISO e `actions.length >= 4`.

- [ ] **Step 2: Rodar e confirmar falha** (stubs da Task 5 não atendem aos limiares).

- [ ] **Step 3: Substituir os stubs por implementações reais**, registrando os cinco módulos em `RISK_MODULES` na ordem `fire, flood, storm, heat, wind`.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/risk` até PASS.**

---

### Task 7: Boletim e despacho por fenômeno

**Files:**
- Create: `src/lib/bulletin.js`
- Test: `tests/lib/bulletin.test.js`

**Interfaces:**
- Consumes: `RiskResult` de Task 5/6, `format`/`datetime`/`geo` de Task 2, `RISK_MODULES` de Task 5, `actionsFor` e `buildDispatch` portados de `legacy/index.html:1503–1564`.
- Produces: `buildBulletin(ctx) -> { text, dispatch, reference }`, com `ctx = { risk, riskId, current, location, summary, hotspots, downwindDirection, timezone, utcOffsetSeconds, localNowText, zuluNowText, reference, simulation }`.

- [ ] **Step 1: Testes**

- Com `riskId = 'fire'` e ctx fixo (`reference: 'SF-TEST'`, `current.temp: 41.8`, nível `critico`), `text` contém `"BOLETIM Nº: SF-TEST"`, `"CLASSIFICAÇÃO DE RISCO: CRÍTICO / EXTREMO"`, `"1.1 Temperatura do ar: 41,8 °C"`, `"3.1 Temperatura ≥ 30 °C: ATENDIDO"` e termina com `"--- FIM DO BOLETIM ---"`.
- Com `riskId = 'flood'` e `simulation: true`, `text` contém `"CENÁRIO SIMULADO"`, o `narrative` do risco e `risk.actions[0]`, e **não** contém `"30-30-30"`.
- `dispatch` contém `"*** SENTINELA-FOGO ***"` e o rótulo do risco ativo.
- Sem `risk`, retorna o texto de "AGUARDANDO TELEMETRIA METEOROLÓGICA" do legado.

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Portar `buildBulletin` de `legacy/index.html:1565–1691` para o ramo `fire` sem alterar nenhuma linha de texto**, e escrever um ramo genérico para os outros quatro fenômenos com as seções 1 a 7 e as mesmas ressalvas (apoio à decisão, 193/199, limitações de modelo). Portar `actionsFor` e `buildDispatch` mantendo os textos de queimadas.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/bulletin.test.js` até PASS.**

---

### Task 8: Estado, carregamento, cache e simulação

**Files:**
- Create: `src/composables/useDashboardData.js`, `src/data/simulation.js`, `src/composables/useClock.js`
- Test: `tests/composables/useDashboardData.test.js`

**Interfaces:**
- Consumes: serviços de Task 3, helpers de Task 4, registry de Task 5/6, `buildBulletin` de Task 7.
- Produces: `useDashboardData(deps = {}) -> { state, computed, actions }`, onde `deps` permite substituir `fetchWeather`, `fetchHotspots`, `fetchCities`, `storage` e `clock` nos testes. `state` expõe `location`, `liveWeather`, `liveHotspots`, `scenario`, `simulation`, `activeRiskId`, `weatherLoading`, `inpeLoading`, `weatherError`, `inpeError`, `api`, `lastSync`, `lastInpeSync`, `now`, `toast`, `cityQuery`, `cityResults`, `showCityResults`, `searchLoading`, `searchError`, `manual`, `activeTab`. `computed` expõe `displayWeather`, `displayHotspots`, `current`, `risks`, `activeRisk`, `summary`, `forecastTimeline`, `downwindDirection`, `nearestHotspot`, `bulletin`, `localClock`, `zuluClock`, `lastSyncLabel`. `actions`: `loadWeather`, `loadHotspots`, `loadAll`, `refreshAll`, `searchCities`, `selectCity`, `applyLocation`, `toggleManual`, `applyManualCoordinates`, `toggleSimulation`, `setActiveRisk`, `copyActiveBulletin`, `downloadBulletin`, `notify`.

- [ ] **Step 1: Testes com dependências mockadas**

- Duas chamadas a `loadWeather()` em sequência, com a primeira resolvendo por último: `displayWeather` permanece com a resposta da segunda (contador de sequência).
- `storage.getItem` lançando exceção + `fetchWeather` rejeitando: `api.weather.state === 'error'` e nenhuma exceção escapa.
- Cache com `savedAt` de 7 h: não é usado; com 1 h: é usado e `api.weather.state === 'cache'`.
- `applyManualCoordinates` com lat `120`: `manual.error` preenchido e `fetchWeather` não chamado.
- `toggleSimulation()` → `displayWeather` passa a ser o cenário e `bulletin.text` contém `"CENÁRIO SIMULADO"`; `setActiveRisk('flood')` → `bulletin.text` contém o rótulo de alagamento e não contém `"30-30-30"`.
- `loadHotspots()` com retorno vazio → `api.inpe.state === 'empty'`.

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Portar `:1694–1772`, `:1774–1932`, `:1933–2140`, `:2143–2202` e `:2203–2207`**, acrescentando `activeRiskId`/`setActiveRisk`, expondo os valores em `state`/`computed`/`actions`, e adaptando `bulletin` para `buildBulletin` de Task 7. `buildScenario` (`:1399–1501`) vai para `src/data/simulation.js` e passa a incluir `cape` nulo e `apparent` nos dados sintéticos.

- [ ] **Step 4: Rodar `npm run test -- --run tests/composables` até PASS.**

---

### Task 9: Mapa tático

**Files:**
- Create: `src/lib/mapIcons.js`, `src/composables/useTacticalMap.js`, `src/components/TacticalMap.vue`
- Test: `tests/lib/mapIcons.test.js`

**Interfaces:**
- Consumes: `geo` de Task 2, `state`/`computed` de Task 8, `leaflet` npm.
- Produces: `hotspotIconHtml(hotspot, showLabel)`, `centerIconHtml()`, `hotspotPopupHtml(hotspot)` (portados de `:2208–2242`); `useTacticalMap({ mapEl, location, weather, hotspots, onError }) -> { initMap, updateMap, dispose }`; componente `TacticalMap` com props `hotspots`, `current`, `downwindDirection`, `mapError` e emits `error`.

- [ ] **Step 1: Testar que `hotspotIconHtml` inclui a distância formatada e o setor, `centerIconHtml` contém a marcação do centro e `hotspotPopupHtml` escapa HTML de `municipality` com `<script>`.** Rodar e confirmar falha.

- [ ] **Step 2: Portar `:2208–2242` para `mapIcons.js`** e `:2243–2385` para `useTacticalMap.js`, substituindo `window.L` por import de `leaflet`, mantendo cones (55 km/26° e 24 km/14°), círculos 10/30/60 km, vetor de vento, marcadores e `flyTo` com `duration: 0.75`.

- [ ] **Step 3: Criar `TacticalMap.vue`** com o `<div ref>` do mapa, overlay de erro e o footer existentes (`:650–708`), ligando `initMap`/`updateMap`/`dispose` ao ciclo de vida e a um `watch` dos dados.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/mapIcons.test.js && npm run build` até PASS.**

---

### Task 10: Interface e seletor de fenômenos

**Files:**
- Create: `src/components/AppHeader.vue`, `LocationPanel.vue`, `TelemetryGrid.vue`, `RiskSelector.vue`, `RiskAnalysis.vue`, `ForecastTimeline.vue`, `OperationalNotes.vue`; modify `src/App.vue`, `src/style.css`

**Interfaces:**
- Consumes: tudo de Task 8 e `TacticalMap` de Task 9.
- Produces: componentes com props explícitas e nenhum estado duplicado; `RiskSelector` recebe `risks`, `activeRiskId` e emite `select`; `RiskAnalysis` recebe `activeRisk`, `bulletin`, `activeTab` e emite `update:activeTab`, `copy`, `download`.

- [ ] **Step 1: Portar o template de `legacy/index.html:277–817` para os componentes**, preservando classes, ordem das seções e textos; extrair o conteúdo dinâmico para props/computed do composable.

- [ ] **Step 2: Acrescentar `RiskSelector.vue`** com um cartão por fenômeno (rótulo, nível, score e cor de `RISK_META`), posicionado entre a telemetria e o mapa, com `@click` emitindo `select(id)`.

- [ ] **Step 3: Ajustar `RiskAnalysis.vue`** para exibir `activeRisk.narrative`, os critérios com valores de `inputs` e manter as abas "Boletim completo" / "Despacho rádio / WhatsApp"; copiar e baixar continuam usando `copyActiveBulletin`/`downloadBulletin`.

- [ ] **Step 4: Ajustar `TelemetryGrid.vue`** para mostrar as quatro métricas atuais e acrescentar uma linha de contexto do fenômeno ativo (ex.: chuva 24 h, CAPE, sensação térmica ou rajada máxima, conforme `activeRiskId`).

- [ ] **Step 5: Montar `App.vue`** com header, painel de localização, telemetria, seletor, grid mapa/análise, 72 h, notas e footer; adicionar em `style.css` apenas as classes novas do seletor.

- [ ] **Step 6: Rodar `npm run build` e conferir que não há avisos de CDN/Leaflet global.**

---

### Task 11: Verificação final

**Files:** nenhum (verificação)

**Interfaces:**
- Consumes: projeto completo.

- [ ] **Step 1: Rodar a suíte completa**

Run: `npm run test -- --run && npm run build`
Expected: todos os testes PASS; build gera `dist/` sem erros.

- [ ] **Step 2: Subir o servidor de dev e fazer smoke test manual**

Run: `npm run dev -- --host 127.0.0.1`
Expected: painel carrega; local padrão Dourados/MS; telemetria e 72 h preenchidas; mapa com cones/círculos/focos; cinco cartões de risco; alternar fenômeno altera parecer e boletim; botão de simulação marca cenário sintético; copiar e baixar funcionam; busca de município e coordenadas manuais funcionam.

- [ ] **Step 3: Conferir que `dist/` não referencia `unpkg.com` ou `cdn.tailwindcss.com` e que `legacy/index.html` está intacto como referência.**

- [ ] **Step 4: Rodar `npm run preview` e repetir o smoke test no build de produção.**

---

## Self-Review

- Spec coverage: goals 1–5 cobertos por Tasks 1, 9/10, 5/6, 8/10, 1/11. Non-goals respeitados. Restrições do legado portadas nas Tasks 2–9.
- Review Focus: cinco entradas com testes designados nas Tasks 6, 3, 8, 8, 7/11.
- Tipos consistentes: `RiskResult` definido na Task 5 e reutilizado em 6, 7, 8, 10; `weather` definido na Task 3 e reutilizado em 4, 5, 6, 8, 9.
- Proporção: o plano descreve decisões, interfaces e limiares; corpos de funções são referidos por linha do legado, não transcritos.
