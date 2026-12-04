# Mapa sem chaves (Radar RainViewer + Open-Meteo) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remover o OpenWeatherMap por completo e deixar a timeline do radar RainViewer pronta para o nowcast, mantendo Calor/Vento calculados pelo Open-Meteo — mapa 100% sem chaves.

**Architecture:** O manifesto do RainViewer passa a normalizar `radar.past` e `radar.nowcast`; o composable de dados mescla os frames (`[...past, ...nowcast]`) e expõe `pastCount` para a UI marcar "previsão". O modelo de fontes simplifica (uma fonte por camada), o composable do mapa perde a camada OWM, e OWM é extirpado do app (serviço, painel de chaves, storage, service worker, testes).

**Tech Stack:** Vue 3 (Composition API), Leaflet, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-rainviewer-keyless-map-design.md`

## Global Constraints

- Nenhuma chamada externa nova além de `https://api.rainviewer.com/public/weather-maps.json` (já existente).
- Texto da UI em pt-BR, tom operacional existente.
- Sem chave de API em nenhuma camada do mapa; painel "Fontes / Chaves" mantém apenas FIRMS.
- `usePageRoute.js` e `LAYER_TO_QUERY` (`chuva|calor|vento`) não mudam.
- Testes rodam com `npx vitest run <arquivo>` (`npm test` é watch mode).
- Sem commits no plano (execução não solicitou commit; oferecer no fim).

## Review Focus

- Manifest com `nowcast` vazio (estado real hoje) → timeline só com o passado, sem marcador de previsão, sem crash. → Teste no Task 3.
- Manifest com `nowcast` povoado → frames mesclados, `pastCount` correto, `frameIndex` no último quadro observado. → Teste no Task 3.
- Manifest incompleto (sem host/sem frames) → `rainError` tratado, sem crash. → Teste no Task 1.
- Camada desconhecida/`owm` residual em `resolveSource` → cai na fonte padrão da camada. → Teste no Task 2.
- Simulação ativa → radar bloqueado, grade sintética alimenta calor/vento. → Testes no Task 3 e Task 6.

---

### Task 1: `rainViewer.js` normaliza past + nowcast

**Files:**
- Modify: `src/services/rainViewer.js`
- Test: `tests/services/rainViewer.test.js`

**Interfaces:**
- Produces: `fetchRainViewerManifest(): Promise<{ host: string, past: Frame[], nowcast: Frame[], generatedAt: number }>` onde `Frame = { time: number, path: string }`. Mantém `rainViewerTileUrl(host, frame, options?)` e `rainViewerFrameLabel(time)` inalterados.

- [ ] **Step 1: Escrever testes que falham** — em `tests/services/rainViewer.test.js`, ajustar o teste de normalização e adicionar:
  - manifesto com `nowcast: [{ time: 2, path: '/v2/radar/nowcast_x' }]` → `result.nowcast` contém o frame e `result.past` segue normalizado;
  - manifesto **sem** chave `nowcast` → `result.nowcast` é `[]`;
  - `nowcast` com entradas sem `path` → filtradas;
  - rejeição continua quando `past` vazio (mesmo com `nowcast` povoado).
- [ ] **Step 2: Rodar e verificar falha** — `npx vitest run tests/services/rainViewer.test.js` → FAIL (`past`/`nowcast` undefined).
- [ ] **Step 3: Implementar** — em `fetchRainViewerManifest`, normalizar `past` e `nowcast` com o mesmo filtro de `path`; exigir `host` e `past.length`; retornar `{ host, past, nowcast, generatedAt }`.
- [ ] **Step 4: Rodar e verificar passagem** — `npx vitest run tests/services/rainViewer.test.js` → PASS.

### Task 2: `weatherMapSources.js` sem OWM

**Files:**
- Modify: `src/lib/weatherMapSources.js`
- Test: `tests/lib/weatherMapSources.test.js`

**Interfaces:**
- Produces: `SOURCE_OPTIONS = { rain: ['rainviewer'], heat: ['open-meteo'], wind: ['open-meteo'] }`; `sourceOptions(layer): string[]`; `defaultSource(layer): string`; `resolveSource(layer, source): string` (sem parâmetro `hasOwmKey`). `LAYER_TO_QUERY` inalterado.

- [ ] **Step 1: Reescrever teste** — remover casos com `owm`/chave; cobrir: `sourceOptions('rain') === ['rainviewer']`, `sourceOptions('heat') === ['open-meteo']`, `defaultSource('wind') === 'open-meteo'`, `resolveSource('rain', 'owm') === 'rainviewer'`, `resolveSource('heat', 'invalida') === 'open-meteo'`, `resolveSource('wind', 'open-meteo') === 'open-meteo'`.
- [ ] **Step 2: Rodar e verificar falha** — `npx vitest run tests/lib/weatherMapSources.test.js` → FAIL (assinaturas antigas exigem `hasOwmKey`).
- [ ] **Step 3: Implementar** — `defaultSource(layer)` = primeira opção; `resolveSource(layer, source)` = opção válida ou default.
- [ ] **Step 4: Rodar e verificar passagem** — `npx vitest run tests/lib/weatherMapSources.test.js` → PASS.

### Task 3: `useWeatherMapsData.js` — frames mesclados + `pastCount`, sem `owmKey`

**Files:**
- Modify: `src/composables/useWeatherMapsData.js`
- Test: `tests/composables/useWeatherMapsData.test.js`

**Interfaces:**
- Consumes: Task 1 (`fetchRainViewerManifest` com `past`/`nowcast`) e Task 2 (`resolveSource` sem chave).
- Produces: mesmas refs de antes (`activeLayer, source, grid, gridState, gridError, rainHost, rainFrames, frameIndex, playing, rainState, rainError, setLayer, togglePlay, setFrame, refresh`) **mais** `pastCount: Ref<number>`; **sem** `setSource`; opções sem `owmKey`.

- [ ] **Step 1: Reescrever teste** — remover teste de chave OWM; mocks: `fetchRainViewerManifest` retorna `{ host, past: [p1, p2], nowcast: [n1], generatedAt }`; cobrir: após `refresh()`, `rainFrames` tem 3 itens na ordem `p1, p2, n1`; `pastCount.value === 2`; `frameIndex.value === 1` (último observado); `source.value === 'rainviewer'`; `setLayer('heat')` → `source.value === 'open-meteo'`; manter testes de simulação e de carga (adaptados ao novo mock).
- [ ] **Step 2: Rodar e verificar falha** — `npx vitest run tests/composables/useWeatherMapsData.test.js` → FAIL.
- [ ] **Step 3: Implementar** — remover `owmKey`/`hasOwm`/`setSource`; cache de radar guarda `{ host, past, nowcast }`; `loadRain` monta `rainFrames = [...past, ...nowcast]`, `pastCount = past.length`, `frameIndex = Math.max(0, pastCount - 1)`; `setLayer` usa `resolveSource(next, source.value)`.
- [ ] **Step 4: Rodar e verificar passagem** — `npx vitest run tests/composables/useWeatherMapsData.test.js` → PASS.

### Task 4: `useWeatherMap.js` sem camada OWM

**Files:**
- Modify: `src/composables/useWeatherMap.js`

**Interfaces:**
- Consumes: Task 2 (fontes) — `source` ref sempre válida.
- Produces: `useWeatherMap({ mapEl, location, activeLayer, source, grid, hotspots, showFire, rainHost, rainFrame, simulation, onError })` (remove `owmKey` e `onOwmError` das opções). Comportamento: chuva → tile RainViewer em `weatherPane`; calor → `heatmapDataUrl`; vento → setas; sem `owmPane`, sem `updateOwmLayer`, sem contadores de erro.

- [ ] **Step 1: Implementar** — remover import de `openWeatherMap.js`, `updateOwmLayer`, `createPane('owmPane', 350)`, `owmErrors` e ramo `from === 'owm'`; `updateMap` passa a despachar `layer === 'rain'` direto para `updateRainLayer()` (mantendo o gate `externalLayerAllowed(simulation, 'rainviewer')`).
- [ ] **Step 2: Verificar** — `npx vitest run` (suíte completa; nenhum teste cobre o composable de mapa diretamente — verificação é de ausência de regressão) → PASS.

### Task 5: UI — controles, view e legenda

**Files:**
- Modify: `src/components/WeatherLayerControls.vue`
- Modify: `src/views/WeatherMapsView.vue`
- Modify: `src/components/MapLegend.vue`
- Test: `tests/components/weatherMaps.test.js`

**Interfaces:**
- Consumes: Task 3 (`pastCount`, sem `setSource`), Task 4 (sem `onOwmError`/`owmKey`).
- Produces: `WeatherLayerControls` props `{ layer, playing, frameIndex, frameCount, pastCount }`, sem seletor de fonte; `WeatherMapsView` sem prop `owmKey`; `MapLegend` sem entradas `:*:owm`.

- [ ] **Step 1: Atualizar teste de componentes** — em `tests/components/weatherMaps.test.js`: remover teste da legenda OWM de vento; legenda `rain:rainviewer` contém "previsão"; nova asserção: `MapLegend` com `layer: 'heat', source: 'open-meteo'` contém "Open-Meteo" (já existe — manter).
- [ ] **Step 2: Rodar e verificar falha** — `npx vitest run tests/components/weatherMaps.test.js` → FAIL (nota do radar ainda sem "previsão").
- [ ] **Step 3: Implementar**:
  - `MapLegend.vue`: remover `'rain:owm'`, `'heat:owm'`, `'wind:owm'`; nota do radar → "Radar das últimas 2 horas + previsão de 30 min quando disponível."; fallback do computed → `LEGENDS['rain:rainviewer']`.
  - `WeatherLayerControls.vue`: remover bloco `weather-sources` inteiro, props `source`/`hasOwmKey` e `sourceLabel`; emitir apenas `update:layer`, `toggle-play`, `update:frameIndex`; condição da timeline → `layer === 'rain'`; adicionar `pastCount` prop e, quando `frameCount > pastCount`, `<span class="mono text-[9px] text-amber-300/80">inclui previsão +30 min</span>` ao lado de "N quadros".
  - `WeatherMapsView.vue`: remover prop `owmKey`, `hasOwmKey`, `owmWarning`, `watch(source…)`, `watch(props.owmKey…)`, botão "Usar fonte keyless", `onOwmError` e `setSource` do destructuring; pill do cabeçalho → `<span class="pill cyan">RainViewer</span>` (mantém pills Open-Meteo e INPE); overlay de erro → `mapError || gridError || rainError`; `sourceLabel`: rain → "Radar RainViewer", senão "Open-Meteo"; `statusClass`: rain → estado do radar, senão estado da grade; rótulo do frame no overlay → acrescentar `frameIndex.value >= pastCount.value ? ' (previsão)' : ''`; passar `:past-count="pastCount"` aos controles; texto de governança: radar → "é o radar do RainViewer (2 horas passadas + previsão de 30 min quando disponível)", Open-Meteo → "é calculada pelo Open-Meteo"; remover parágrafo sobre chave OWM.
- [ ] **Step 4: Rodar e verificar passagem** — `npx vitest run tests/components/weatherMaps.test.js` → PASS.

### Task 6: Remoção total do OWM no app

**Files:**
- Modify: `src/App.vue`, `src/components/ApiKeysPanel.vue`, `src/lib/apiKeys.js`, `public/sw.js`, `src/lib/mapSimulation.js`
- Delete: `src/services/openWeatherMap.js`, `tests/services/openWeatherMap.test.js`
- Test: `tests/lib/pwa.test.js`, `tests/lib/apiKeys.test.js`, `tests/lib/mapSimulation.test.js`

**Interfaces:**
- Consumes: Tasks 1–5 (nenhum consumo restante de OWM).
- Produces: `apiKeys.js` exporta apenas `FIRMS_KEY_STORAGE` + funções; `mapSimulation.js`: `KEYED_OR_NETWORK_SOURCES = ['rainviewer', 'firms']`; `sw.js` regex de tiles sem `tile\.openweathermap\.org`; `ApiKeysPanel` props/emits apenas `firmsKey`/`update:firmsKey`.

- [ ] **Step 1: Atualizar testes** — `pwa.test.js`: trocar teste "cacheia tiles do OpenWeatherMap" por "não referencia OpenWeatherMap" (`expect(sw).not.toMatch(/openweathermap/i)`); `apiKeys.test.js`: remover asserções de `OWM_KEY_STORAGE`; `mapSimulation.test.js`: remover casos `'owm'`, cobrir `externalLayerAllowed(true, 'rainviewer') === false`.
- [ ] **Step 2: Rodar e verificar falha** — `npx vitest run tests/lib/pwa.test.js tests/lib/apiKeys.test.js tests/lib/mapSimulation.test.js` → FAIL (código atual ainda referencia OWM).
- [ ] **Step 3: Implementar**:
  - `apiKeys.js`: remover `OWM_KEY_STORAGE`.
  - `mapSimulation.js`: lista sem `'owm'`.
  - `sw.js`: regex → `/basemaps\.cartocdn\.com|server\.arcgisonline\.com/`.
  - `App.vue`: remover `owmKey`, `OWM_KEY_STORAGE` do import, `updateOwmKey`, `:owm-key` (view e painel), `@update:owm-key`; rodapé → "Fontes: Open-Meteo &bull; RainViewer &bull; INPE/BDQueimadas &bull; NASA FIRMS &bull; Esri / OpenStreetMap &bull; Leaflet".
  - `ApiKeysPanel.vue`: remover campo/hint/botão "Limpar OWM", `localOwm`, prop `owmKey`, emits `update:owmKey`; botão "Salvar chaves" → "Salvar chave"; nota mantém aviso de chave local (FIRMS).
  - Deletar `src/services/openWeatherMap.js` e `tests/services/openWeatherMap.test.js`.
- [ ] **Step 4: Rodar e verificar passagem** — `npx vitest run tests/lib/pwa.test.js tests/lib/apiKeys.test.js tests/lib/mapSimulation.test.js` → PASS.

### Task 7: Suíte completa + build

**Files:**
- Verificação global.

- [ ] **Step 1:** `npx vitest run` → todos PASS (nenhum módulo órfão importando OWM).
- [ ] **Step 2:** `npm run build` → build concluído sem erro.
- [ ] **Step 3:** Grep de resíduos: `rg -i "openweathermap|owmKey|OWM_" src/ public/ tests/` → sem resultados (exceto histórico em docs/).

## Self-Review

- **Spec coverage:** nowcast na timeline (T1, T3), sem seletor de fonte (T5), remoção OWM total (T6), Calor/Vento preservados (T4/T5 não tocam camadas), roteamento intacto (constraint), simulação (T6). ✓
- **Step scan:** cada passo decide uma coisa; corpos só onde o algoritmo não é óbvio (mesclagem/caches em T3). ✓
- **Type consistency:** `past`/`nowcast`/`pastCount` nomes consistentes entre T1→T3→T5; `resolveSource(layer, source)` entre T2→T3. ✓
- **Review Focus:** 5 modos cobertos por testes nos tasks donos. ✓
- **Proportion:** plano menor que a soma dos diffs; sem transcrição de código. ✓
