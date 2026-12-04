# ClimaxBR Multipágina Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Manter a Sala de Situação intacta e acrescentar páginas de mapas meteorológicos (OWM/RainViewer/Open-Meteo) e focos de calor (INPE/FIRMS), com navegação hash e fallback keyless.

**Architecture:** `App.vue` vira shell com `useDashboardData()` único, passando `{ state, computed, actions }` como prop `dashboard` para `DashboardView`, `WeatherMapsView` e `FireView`. Views montam/desmontam mapas Leaflet sob demanda; fontes externas são encapsuladas em serviços e composables com cache TTL. Nenhuma dependência nova.

**Tech Stack:** Vue 3.5, Vite 6, Leaflet 1.9, Tailwind 3, Vitest 5, JavaScript (sem TypeScript).

**Spec:** `docs/superpowers/specs/2026-12-02-climaxbr-multipagina-design.md`

## Global Constraints

- Não criar commits (instrução explícita de não versionar sem pedido).
- Não adicionar dependências npm; manter `vue@^3.5.13`, `vite@^6.0.7`, `leaflet@^1.9.4`, `vitest@^5.1.2`.
- Textos e rótulos em pt-BR; seguir classes e padrões visuais existentes em `src/style.css`.
- `App.vue` continua com o sprite SVG inline e a rota padrão é a Sala de Situação.
- Nenhuma chave de API versionada ou logada; chaves apenas em localStorage.
- `npm test -- --run` e `npm run build` devem passar ao final de cada task relevante.

## Review Focus

- Chave OWM inválida: aviso não bloqueante e fallback keyless — teste em Task 5 (`owm tileerror`).
- Sem chave OWM: páginas funcionam integralmente — teste em Task 3 (`defaultSource`).
- Troca rápida de rotas/abas: `dispose()` remove mapa, timers e observers — teste em Task 4 e 6.
- Localização alterada em qualquer página: URL mantém `?lat&lon&nome` + hash — teste em Task 1.
- Simulação ativa: views novas não consultam APIs externas — teste em Task 4 e 6.
- INPE raio 250 km: `maxFeatures`/`limit` e ordenação — teste em Task 6.
- Legenda OWM de vento em m/s rotulada/convertida — teste em Task 5.
- `prefers-reduced-motion`: radar não anima automaticamente — teste em Task 5.

---

### Task 1: Rotas hash, shell e extração do dashboard

**Files:**
- Create: `src/composables/usePageRoute.js`, `src/views/DashboardView.vue`, `src/components/AppNav.vue`, `src/components/PageHeader.vue`
- Modify: `src/App.vue`, `tests/components/sfc.test.js`, `tests/components/app.test.js`, `tests/lib/urlState.test.js`
- Test: `tests/composables/pageRoute.test.js`

**Interfaces:**
- `parseHash(hash = '') -> { name: 'dashboard'|'maps'|'fire', layer: 'rain'|'heat'|'wind'|null }`
- `buildHash(name, query = {}) -> string` (ex.: `buildHash('maps', { layer: 'calor' }) === '#/mapas?layer=calor'`)
- `usePageRoute() -> { route: Ref<Route>, navigate(name, query?) }`
- `DashboardView` props: `dashboard: Object` (required) — mesmo objeto retornado por `useDashboardData()`.
- `AppNav` props: `current: String`; emits `open-sources`.

Steps:
- [ ] **Escrever teste failing** em `tests/composables/pageRoute.test.js` cobrindo `parseHash('')`, `#/`, `#/mapas?layer=calor`, `#/focos`, hash desconhecido e `buildHash`.
- [ ] Rodar `npx vitest run tests/composables/pageRoute.test.js`; esperar FAIL por módulo ausente.
- [ ] Implementar `usePageRoute.js` com `parseHash`, `buildHash` e listener `hashchange` em `onMounted`/`onBeforeUnmount`.
- [ ] Rodar o teste novamente; esperar PASS.
- [ ] Criar `DashboardView.vue` movendo literalmente os blocos de `src/App.vue:107-244` (de `TelemetryGrid` até o `footer-note` da legenda), sem alterar classes/textos/ordem; props `dashboard`, desestruturando `computed`/`state`/`actions` conforme necessário.
- [ ] Criar `AppNav.vue` com três links (`#/`, `#/mapas`, `#/focos`) e botão “Fontes/Chaves”; usar `aria-current="page"`.
- [ ] Criar `PageHeader.vue` com slots de título/subtítulo/meta para as novas páginas.
- [ ] Refatorar `App.vue`: manter sprite, `AppHeader`, `AppNav`, banners, `LocationPanel`, toast e footer; renderizar `<DashboardView v-if="route.name === 'dashboard'" :dashboard="dashboard" />` e placeholders `v-else-if` para maps/fire; preservar `syncLocationUrl` com `window.location.hash`.
- [ ] Atualizar `tests/components/sfc.test.js`: mover asserções de ordem/props/legenda de `App.vue` para `DashboardView.vue`; incluir novos componentes na lista de compilação; manter checagem do sprite em `App.vue`.
- [ ] Rodar `npx vitest run tests/components/sfc.test.js tests/components/app.test.js tests/lib/urlState.test.js`; esperar PASS.

### Task 2: Chaves de API e painel de fontes

**Files:**
- Create: `src/lib/apiKeys.js`, `src/components/ApiKeysPanel.vue`, `tests/lib/apiKeys.test.js`
- Modify: `src/App.vue` (refs `owmKey`/`firmsKey`, modal, repasse às views)

**Interfaces:**
- `OWM_KEY_STORAGE = 'climaxbr:owm:apiKey'`, `FIRMS_KEY_STORAGE = 'climaxbr:firms:mapKey'`
- `readApiKey(storage, key) -> string` (retorna `''` quando ausente/inválido)
- `writeApiKey(storage, key, value) -> void`
- `clearApiKey(storage, key) -> void`
- `ApiKeysPanel` props: `open: Boolean`, `owmKey: String`, `firmsKey: String`; emits `close`, `update:owmKey`, `update:firmsKey`.

Steps:
- [ ] Escrever teste failing para leitura de chave ausente, escrita/leitura, limpeza e storage com `getItem` lançando erro.
- [ ] Rodar teste; esperar FAIL.
- [ ] Implementar `apiKeys.js` com `try/catch` e trim.
- [ ] Rodar teste; esperar PASS.
- [ ] Criar `ApiKeysPanel.vue` com dois campos, botões salvar/limpar, links oficiais e aviso de chave visível no frontend.
- [ ] Ligar o modal em `App.vue`: `owmKey`/`firmsKey` como refs, `@update:*` persistindo via `writeApiKey`/`clearApiKey` e notificando com `actions.notify`.
- [ ] Rodar `npx vitest run tests/lib/apiKeys.test.js`; esperar PASS.

### Task 3: Serviços e funções puras das fontes

**Files:**
- Create: `src/services/openWeatherMap.js`, `src/services/rainViewer.js`, `src/services/firms.js`, `src/services/openMeteoGrid.js`, `src/lib/weatherGrid.js`, `src/lib/weatherMapSources.js`, `src/lib/heatmap.js`
- Test: `tests/services/openWeatherMap.test.js`, `tests/services/rainViewer.test.js`, `tests/services/firms.test.js`, `tests/services/openMeteoGrid.test.js`, `tests/lib/weatherGrid.test.js`, `tests/lib/weatherMapSources.test.js`
- Modify: `tests/services/inpe.test.js`, `src/services/inpe.js`

**Interfaces:**
- `OWM_LAYERS = { rain: 'precipitation_new', heat: 'temp_new', wind: 'wind_new' }`; `owmTileUrl(layer, key) -> string` (`''` sem chave); `OWM_ATTRIBUTION = '&copy; OpenWeather'`.
- `fetchRainViewerManifest() -> { host, frames: [{ time, path }], generatedAt }`; `rainViewerTileUrl(host, frame, options = {}) -> string`; `rainViewerFrameLabel(time) -> string`.
- `FIRMS_WMS_BASE`, `FIRMS_LAYERS = { viirs24: 'fires_viirs_24', viirs48: 'fires_viirs_48', viirs7: 'fires_viirs_7' }`; `firmsWmsUrl(mapKey) -> string`; `firmsWmsOptions(layer) -> object`.
- `buildGrid(lat, lon, options = { spanKm: 160, points: 7 }) -> { points, bounds, rows, cols }`; `fetchOpenMeteoGrid(points) -> array`; `GRID_TTL_MS = 600000`.
- `normalizeGridResponse(payload, points) -> array`; `sampleGrid(grid, lat, lon, key) -> number|null`; `temperatureColor(temp) -> string`; `windColor(speed) -> string`.
- `sourceOptions(layer) -> string[]`; `defaultSource(layer, hasOwmKey) -> string`; `resolveSource(layer, source, hasOwmKey) -> string`.
- `heatmapDataUrl(grid, options = {}) -> string` (somente DOM).
- `fetchInpeHotspots(lat, lon, radiusKm, options = {})` com `maxFeatures`/`limit` opcionais, padrão 120/60.

Steps:
- [ ] Escrever testes failing para cada assinatura acima, incluindo: `owmTileUrl` sem chave, layers corretos; manifesto RainViewer incompleto lançando erro; URL FIRMS com key codificada; `buildGrid` com 49 pontos e bounds; `normalizeGridResponse` com array e objeto; `sampleGrid` em nó e interpolação; cores com clamp; `defaultSource` com/sem OWM; opções INPE alterando `maxFeatures` e `limit`.
- [ ] Rodar `npx vitest run tests/services tests/lib/weatherGrid.test.js tests/lib/weatherMapSources.test.js`; esperar FAIL.
- [ ] Implementar os serviços e funções puras conforme as assinaturas.
- [ ] Implementar opções em `src/services/inpe.js` sem alterar comportamento padrão.
- [ ] Rodar os testes; esperar PASS.
- [ ] Rodar `npx vitest run tests/services/inpe.test.js`; esperar PASS (testes antigos intactos).

### Task 4: Dados e mapa da página de meteorologia

**Files:**
- Create: `src/composables/useWeatherMapsData.js`, `src/composables/useWeatherMap.js`
- Modify: `src/App.vue` (renderizar `WeatherMapsView` com `owmKey`)

**Interfaces:**
- `useWeatherMapsData({ location, simulation, weather, hotspots, routeLayer }) -> { activeLayer, source, grid, gridState, gridError, rainFrames, frameIndex, playing, rainState, rainError, setLayer, setSource, togglePlay, setFrame, refresh }`
- `useWeatherMap({ mapEl, location, activeLayer, source, grid, hotspots, showFire, rainHost, rainFrame, owmKey, onError, onOwmError }) -> { initMap, updateMap, dispose }`

Steps:
- [ ] Escrever teste para `setSource` respeitando `resolveSource` quando a chave OWM é removida e para `simulation` não chamando `fetchOpenMeteoGrid`/`fetchRainViewerManifest`.
- [ ] Rodar teste; esperar FAIL.
- [ ] Implementar `useWeatherMapsData` com cache TTL, refresh em mudança de localização, grade sintética em simulação e loop de frames com `setInterval` limpo no unmount; `playing` inicia `false` quando `prefers-reduced-motion` é true.
- [ ] Implementar `useWeatherMap`: base Esri escura, zoom `topright`, panes `weatherPane`/`owmPane`, camadas OWM/RainViewer/heatmap/setas/INPE, `tileerror` → `onOwmError` após 3 erros, `dispose()` completo.
- [ ] Rodar testes e `npm run build`; esperar PASS.

### Task 5: Interface da página de meteorologia

**Files:**
- Create: `src/views/WeatherMapsView.vue`, `src/components/WeatherLayerControls.vue`, `src/components/WeatherInfoCards.vue`, `src/components/WeatherTimeline.vue`, `src/components/MapLegend.vue`
- Modify: `tests/components/sfc.test.js`, `tests/components/app.test.js`
- Test: `tests/components/weatherMaps.test.js`

**Interfaces:**
- `WeatherMapsView` props: `dashboard: Object`, `owmKey: String`.
- `WeatherLayerControls` props: `layer`, `source`, `hasOwmKey`, `playing`, `frameIndex`, `frameCount`; emits `update:layer`, `update:source`, `toggle-play`, `update:frameIndex`.
- `WeatherInfoCards` props: `layer`, `current`, `hours`, `daily`, `hotspots`.
- `WeatherTimeline` props: `layer`, `hours`.
- `MapLegend` props: `layer`, `source`.

Steps:
- [ ] Escrever teste SSR para `WeatherInfoCards` (valores de chuva/calor/vento) e `MapLegend` (legenda OWM com unidade km/h).
- [ ] Rodar teste; esperar FAIL.
- [ ] Implementar os componentes e a view usando `sparkline` de `src/lib/dashboardView.js` e `getUpcomingHours` de `src/lib/forecast.js`.
- [ ] IncluirControle de fonte por aba e aviso “camada visual OWM atualiza a cada ~3h; números são Open-Meteo”.
- [ ] Ligar `App.vue` para renderizar a view com `:owm-key`.
- [ ] Atualizar `sfc.test.js` com os novos componentes e `app.test.js` com links da nav.
- [ ] Rodar `npx vitest run tests/components`; esperar PASS.

### Task 6: Dados e mapa da página de focos

**Files:**
- Create: `src/composables/useFireHotspots.js`, `src/composables/useFireMap.js`, `src/lib/fireExport.js`
- Modify: `src/App.vue` (renderizar `FireView` com `firmsKey`)
- Test: `tests/lib/fireExport.test.js`

**Interfaces:**
- `useFireHotspots({ location, simulation, simulatedHotspots, firmsMapKey }) -> { radiusKm, hotspots, stats, loading, error, state, lastSync, refresh }`
- `useFireMap({ mapEl, location, hotspots, downwindDirection, radiusKm, firmsMapKey, firmsLayer, showPlume, onError }) -> { initMap, updateMap, focus, dispose }`
- `hotspotsToCsv(hotspots) -> string`

Steps:
- [ ] Escrever teste failing para CSV com escape de vírgulas/aspas e cabeçalho.
- [ ] Rodar teste; esperar FAIL.
- [ ] Implementar `fireExport.js`.
- [ ] Implementar `useFireHotspots` com raios 60/120/250, cache TTL, `maxFeatures: 400`, `limit: 150`, e dados sintéticos em simulação.
- [ ] Implementar `useFireMap` com marcadores INPE, raio, cone de pluma, WMS FIRMS condicionado à chave e `tileerror` não bloqueante.
- [ ] Rodar testes; esperar PASS.

### Task 7: Interface da página de focos

**Files:**
- Create: `src/views/FireView.vue`, `src/components/FireSummary.vue`, `src/components/FireTable.vue`, `src/components/FireSourceCard.vue`
- Modify: `tests/components/sfc.test.js`
- Test: `tests/components/fireView.test.js`

**Interfaces:**
- `FireView` props: `dashboard: Object`, `firmsMapKey: String`.
- `FireSummary` props: `stats`, `fireRisk`, `current`, `downwindDirection`, `lastSync`.
- `FireTable` props: `hotspots`, `loading`, `error`; emits `retry`, `download`.
- `FireSourceCard` props: `firmsMapKey`, `state`, `lastSync`; emits `open-sources`.

Steps:
- [ ] Escrever teste SSR para `FireTable` com linha normal, escape e estado vazio; `FireSummary` com zero focos.
- [ ] Rodar teste; esperar FAIL.
- [ ] Implementar componentes e view, reaproveitando `hotspotIconHtml`/`hotspotPopupHtml` de `src/lib/mapIcons.js` no mapa.
- [ ] Ligar `App.vue` com `:firms-key`.
- [ ] Atualizar `sfc.test.js`.
- [ ] Rodar `npx vitest run tests/components`; esperar PASS.

### Task 8: Estilos, service worker e fechamento visual

**Files:**
- Modify: `src/style.css`, `public/sw.js`, `src/App.vue` (fontes do footer)
- Test: `tests/lib/pwa.test.js`

**Interfaces:**
- Novas classes: `.app-nav`, `.page-header`, `.weather-layout`, `.weather-tabs`, `.map-overlay-new`, `.info-card`, `.fire-table`, `.legend-gradient`.
- `public/sw.js`: `CACHE = 'climaxbr-v2'`; `isTile` inclui `tile.openweathermap.org`.

Steps:
- [ ] Escrever teste em `pwa.test.js` verificando versão do cache e inclusão de `tile.openweathermap.org`.
- [ ] Rodar teste; esperar FAIL.
- [ ] Adicionar estilos responsivos e overrides de zoom/scale para novos mapas (`topright`, sem conflito com regras globais do mapa tático).
- [ ] Atualizar `sw.js` e o footer com `OpenWeather` e `RainViewer`.
- [ ] Rodar teste; esperar PASS.

### Task 9: Verificação final

**Files:** nenhum (verificação)

Steps:
- [ ] Rodar `npm test -- --run`; esperar PASS sem warnings.
- [ ] Rodar `npm run build`; esperar build sem erros.
- [ ] Checar manualmente: rotas, back/forward, busca de local, OWM com/sem chave, radar, heatmap, vento, INPE, FIRMS, simulação, mobile.
- [ ] Confirmar que `git status` mostra apenas os arquivos intencionais; não commitar.
