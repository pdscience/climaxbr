# Ampliação do Monitoramento ClimaxBR — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ampliar a sala de situação do ClimaxBR com FWI/seca, qualidade do ar, anomalia de 30 dias, histórico local de risco, notificações do navegador e legenda dos indicadores, mantendo 100% frontend.

**Architecture:** Extensão incremental do motor de risco e do composable existente. Dois novos serviços consultam APIs públicas sem chave; dois novos módulos (`drought`/FWI e `smoke`) entram no registry; `useDashboardData` passa a carregar as fontes com isolamento de falhas, gravar histórico e avaliar transições de notificação. A UI ganha uma faixa de contexto, cartões extras e legenda no footer.

**Tech Stack:** Vue 3 SFC, Vite, Tailwind compilado, Leaflet npm, Vitest, JavaScript, Web Notification API, localStorage.

**Spec:** `docs/superpowers/specs/2026-11-28-climaxbr-ampliacao-monitoramento-design.md`

## Global Constraints

- 100% frontend: sem backend, banco remoto, login, multiusuário, envio de SMS/WhatsApp, PWA, service worker ou nova página.
- APIs públicas validadas: `https://air-quality-api.open-meteo.com/v1/air-quality` com `current=pm2_5,pm10,us_aqi`; `https://archive-api.open-meteo.com/v1/archive` com `daily=temperature_2m_max,precipitation_sum` e janela de 30 dias terminando ontem.
- Nenhuma chave de API; reutilizar `fetchJSON` (`src/services/http.js`).
- Níveis `baixo|moderado|alto|critico`, bandas de score 0–38/39–64/65–89/≥90 e contrato `RiskResult` de `src/lib/risk/registry.js`.
- Registry passa a ter sete módulos na ordem: `fire, flood, storm, heat, wind, drought, smoke`.
- Histórico em `localStorage` com chave `climaxbr:risk-history:v1:<lat 3 casas>:<lon 3 casas>`, retenção de 7 dias e nenhuma gravação em simulação.
- Notificações: qualquer módulo ao entrar/escalar para `alto`/`critico`, no máximo uma por `módulo:nível` a cada 30 min; estado em `climaxbr:alert-state:v1`.
- Simulação: novos indicadores aparecem como `--`, sem notificação e sem histórico.
- Textos em pt-BR, tom operacional dos módulos atuais; atualização automática a cada 15 min continua ativa.
- Legenda obrigatória dentro do elemento `.footer-note` existente em `src/App.vue`, explicando significado, fonte e o que indica valor alto para cada índice.

## Review Focus

- Air Quality ou Archive falhando/retornando payload parcial: painel principal segue funcional e os novos indicadores mostram `--` — teste em Task 1, Step 1.
- FWI com dados diários ausentes ou precipitação zerada: não lança, retorna nível `baixo` com nota — teste em Task 2, Step 1.
- PM2.5/AQI no limite (ex.: 25, 55, 150 µg/m³): classificação correta sem "off-by-one" — teste em Task 3, Step 1.
- Histórico de duas coordenadas diferentes e registros com mais de 7 dias: sem mistura de cidades e sem crescimento infinito — teste em Task 4, Step 1.
- Notificação repetida a cada tick de 1 s: throttle por 30 min e apenas em transição/escalada — teste em Task 5, Step 1.

---

### Task 1: Serviços de qualidade do ar e arquivo climático

**Files:**
- Create: `src/services/airQuality.js`, `src/services/climateArchive.js`
- Test: `tests/services/airQuality.test.js`, `tests/services/climateArchive.test.js`

**Interfaces:**
- Consumes: `fetchJSON(url, options)` de `src/services/http.js`.
- Produces: `fetchAirQuality(lat, lon) -> Promise<{time, pm25, pm10, usAqi, source, fetchedAt}>`; `fetchClimateAnomaly(lat, lon, date) -> Promise<{tempAnomaly, accumulatedPrecip, dryDays, meanTemp, fetchedAt}>`.

- [ ] **Step 1: Escrever testes com `fetch` mockado**

```js
it('normaliza qualidade do ar com chaves ausentes', async () => {
  mockFetch({ current: { time: '2026-11-28T23:00', pm2_5: 15.6, pm10: null, us_aqi: 61 } })
  const air = await fetchAirQuality(-22.22111, -54.80556)
  expect(air.pm25).toBe(15.6); expect(air.pm10).toBeNull(); expect(air.usAqi).toBe(61)
})
```

- Também testar: URL contém `pm2_5,pm10,us_aqi` e `timezone=auto`; `fetchClimateAnomaly` com 30 dias de `temperature_2m_max`/`precipitation_sum` retorna `tempAnomaly` igual à diferença entre a última máxima e a média, `accumulatedPrecip` igual à soma e `dryDays` contando dias com `precipitation_sum < 1`; resposta HTTP 500 rejeita com mensagem legível.

- [ ] **Step 2: Rodar `npm run test -- --run tests/services/airQuality.test.js tests/services/climateArchive.test.js` e confirmar falha por módulos inexistentes.**

- [ ] **Step 3: Implementar os dois serviços** com `URLSearchParams`, `fetchJSON` e normalização numérica segura (`null` preservado quando ausente). `fetchClimateAnomaly` recebe `date` (ISO) e calcula `start_date = date - 29 dias`, `end_date = date - 1 dia`.

- [ ] **Step 4: Rodar os testes focados até PASS.**

- [ ] **Step 5: Commit** com mensagem concisa `feat: serviços de ar e arquivo climático`.

---

### Task 2: Módulo de seca (FWI)

**Files:**
- Create: `src/lib/risk/fwi.js`, `src/lib/risk/drought.js`
- Test: `tests/lib/risk/fwi.test.js`, `tests/lib/risk/drought.test.js`

**Interfaces:**
- Consumes: `RISK_META`, `clamp` de `src/lib/risk/shared.js` (ou `src/lib/format.js`), formato `weather` de Task 1 do plano anterior (`daily` com `tempMax, humidityMin, windMax, precipSum`).
- Produces: `computeFwi({tempMax, humidityMin, windMax, precipSum}) -> {fwi, ffmc, dmc, dc, bui, isi}`; `evaluateDrought(weather, hotspots, location, context = {}) -> RiskResult` com `id: 'drought'`, `label: 'Seca / FWI'`, `inputs.fwi`, `inputs.tempAnomaly` (quando `context.anomaly` existir) e `peak: null`.

- [ ] **Step 1: Testes de comportamento (não de transcript)**

```js
it('FWI cresce com calor, vento e ausência de chuva', () => {
  const seco = computeFwi({ tempMax: 38, humidityMin: 12, windMax: 45, precipSum: 0 })
  const chuvoso = computeFwi({ tempMax: 24, humidityMin: 80, windMax: 10, precipSum: 18 })
  expect(seco.fwi).toBeGreaterThan(chuvoso.fwi)
  expect(seco.fwi).toBeGreaterThan(25)
  expect(chuvoso.fwi).toBeLessThan(5)
})
```

- Também: valores finitos para entradas nulas; `evaluateDrought` com `daily` vazio retorna `level: 'baixo'`, `score <= 38` e `narrative` menciona dados insuficientes; com FWI > 25 retorna `critico` e `actions.length >= 4`; `context.anomaly` aparece em `narrative` e `inputs`.

- [ ] **Step 2: Rodar os testes focados e confirmar falha.**

- [ ] **Step 3: Implementar as equações canadenses de FFMC/DMC/DC/ISI/BUI/FWI** com códigos iniciais fixos documentados no código e mapeamento de níveis: `<5 baixo`, `5–12 moderado`, `12–25 alto`, `>25 critico`; `score` dentro da banda do nível. `evaluateDrought` usa o primeiro item de `weather.daily` e trata dados ausentes com seguro.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/risk/fwi.test.js tests/lib/risk/drought.test.js` até PASS.**

- [ ] **Step 5: Commit** `feat: risco de seca com FWI`.

---

### Task 3: Módulo de fumaça e registro no registry

**Files:**
- Create: `src/lib/risk/smoke.js`
- Modify: `src/lib/risk/registry.js`
- Test: `tests/lib/risk/smoke.test.js`, `tests/lib/risk/registry.test.js`

**Interfaces:**
- Consumes: `context.air` de Task 1 (`{pm25, usAqi}`), `shared.js`, `RISK_META`.
- Produces: `evaluateSmoke(weather, hotspots, location, context = {}) -> RiskResult` com `id: 'smoke'`, `label: 'Fumaça / Qualidade do ar'`; `evaluateAll(weather, hotspots, location, context = {})` aceita o 4º argumento opcional e repassa aos módulos.

**Limiares fixos:** PM2.5 ≥ 150 µg/m³ **ou** AQI ≥ 200 = crítico; ≥ 55 **ou** ≥ 150 = alto; ≥ 25 **ou** ≥ 100 = moderado; abaixo disso baixo. Critériosbooleanos: `pm25`, `aqi`. Score = `clamp((pm25 / 250) * 60 + (usAqi / 300) * 40, 0, 100)` ajustado à banda do nível. Dados ausentes → `baixo`, `narrative` com “Qualidade do ar indisponível”.

- [ ] **Step 1: Testar os limites exatos** (24/25/54/55/149/150 µg/m³ e 99/100/149/150/199/200 AQI), ausência de ar, e `Object.keys(evaluateAll(...))` igual aos sete ids na ordem fixa. Rodar e confirmar falha.

- [ ] **Step 2: Implementar `smoke.js`**, incluindo `actions` operacionais em pt-BR para os quatro níveis (proteção respiratória, hidratação, suspensão de atividades externas, comunicação à população).

- [ ] **Step 3: Registrar `drought` e `smoke` em `RISK_MODULES`** na ordem fixa e aceitar/repassar `context` em `evaluateRisk`/`evaluateAll`.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/risk` até PASS.**

- [ ] **Step 5: Commit** `feat: risco de fumaça e sete módulos no registry`.

---

### Task 4: Histórico local de risco

**Files:**
- Create: `src/lib/riskHistory.js`
- Test: `tests/lib/riskHistory.test.js`

**Interfaces:**
- Consumes: `risks` (array de `RiskResult`) e `location` de `useDashboardData`.
- Produces: `saveRiskSnapshot(location, risks, now = new Date(), storage = localStorage) -> void`; `readRiskHistory(location, now = new Date(), storage = localStorage) -> Array<{at: string, scores: Record<string, number>}>`; `clearRiskHistory(location, storage)`; `HISTORY_KEY_PREFIX = 'climaxbr:risk-history:v1:'`.

- [ ] **Step 1: Testes com `storage` injetado**

```js
it('mantém histórico por coordenada e poda registros antigos', () => {
  const storage = makeStorage()
  saveRiskSnapshot({ lat: -22.22111, lon: -54.80556 }, risks, new Date('2026-11-28T12:00:00Z'), storage)
  saveRiskSnapshot({ lat: -20.5, lon: -54.6 }, risks, new Date('2026-11-28T12:00:00Z'), storage)
  expect(Object.keys(storage.data)).toHaveLength(2)
  expect(readRiskHistory({ lat: -22.22111, lon: -54.80556 }, new Date('2026-12-10T00:00:00Z'), storage)).toEqual([])
})
```

- Também: snapshot com `scores` de todos os módulos; limite de 700 registros; chave com lat/lon arredondados a 3 casas; JSON corrompido retorna `[]`.

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Implementar leitura/escrita/poda** (7 dias, no máximo 700 entradas, ordenadas por `at`).

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/riskHistory.test.js` até PASS.**

- [ ] **Step 5: Commit** `feat: histórico local de índices de risco`.

---

### Task 5: Notificações por transição de risco

**Files:**
- Create: `src/lib/riskAlerts.js`, `src/composables/useRiskNotifications.js`
- Test: `tests/lib/riskAlerts.test.js`

**Interfaces:**
- Consumes: `risks` (array de `RiskResult`), `Notification` do navegador.
- Produces: `evaluateAlerts({ modules, state, now, previousLevels }) -> { notifications: Array<{id, label, level}>, state, previousLevels }`; `ALERT_STATE_KEY = 'climaxbr:alert-state:v1'`; `useRiskNotifications({ getState, setState, notify })` com `requestPermission` e `handleRisks`.

`state` = mapa `id:nível -> timestamp ISO`. Dispara quando `level` é `alto` ou `critico` **e** o nível mudou ou subiu em relação a `previousLevels[id]`, **e** passaram ≥ 30 min desde o último disparo daquela chave. Nunca dispara em `baixo`/`moderado`.

- [ ] **Step 1: Testes puros**

```js
it('notifica qualquer módulo que entra em crítico e respeita 30 min', () => {
  const t0 = new Date('2026-11-28T12:00:00Z')
  const first = evaluateAlerts({ modules: [{ id: 'smoke', label: 'Fumaça', level: 'critico' }], state: {}, now: t0, previousLevels: {} })
  expect(first.notifications).toHaveLength(1)
  const again = evaluateAlerts({ modules: [{ id: 'smoke', label: 'Fumaça', level: 'critico' }], state: first.state, now: new Date(t0.getTime() + 10 * 60000), previousLevels: first.previousLevels })
  expect(again.notifications).toHaveLength(0)
})
```

- Também: segundo módulo entrando em alto no mesmo tick gera outra notificação; queda para `baixo` atualiza `previousLevels` sem notificar; estado inválido no `localStorage` é tratado como vazio.

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Implementar `riskAlerts.js`** puro e o composable com `Notification.requestPermission()` e `new Notification(...)` protegidos por `typeof Notification !== 'undefined'`.

- [ ] **Step 4: Rodar `npm run test -- --run tests/lib/riskAlerts.test.js` até PASS.**

- [ ] **Step 5: Commit** `feat: alertas do navegador por transição de risco`.

---

### Task 6: Integração no `useDashboardData`

**Files:**
- Modify: `src/composables/useDashboardData.js`
- Test: `tests/composables/useDashboardData.test.js`

**Interfaces:**
- Consumes: Tasks 1–5, `evaluateAll` com `context`, `buildScenario`, `buildBulletin`.
- Produces: novos campos em `state`: `air`, `anomaly`, `alertEnabled`, `alertSettings`; novos `computed`: `risks` com sete itens, `riskHistory`, `operationalContext`; novas ações: `requestAlerts`, `loadContextSources`.

- [ ] **Step 1: Testes com dependências mockadas**

- `loadAll()` chama os quatro serviços; falha de `fetchAirQuality` mantém `air === null` e `displayWeather` intacto.
- `risks` contém os sete ids e `evaluateAll` recebe `{air, anomaly}`.
- `saveRiskSnapshot` é chamado somente após leitura válida de clima e com `simulation === false`; histórico de outra coordenada permanece intacto.
- `toggleSimulation()` mantém `air`/`anomaly` em `--` na UI, não grava histórico e não dispara notificação.
- `requestAlerts()` só aparece/habilita quando `Notification.permission !== 'denied'`.

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Integrar** `loadContextSources()` em paralelo com `loadWeather`/`loadHotspots`, computar `risks` com `context`, ligar histórico e alertas, e estender `notify/refreshAll` sem alterar os textos legados do boletim.

- [ ] **Step 4: Rodar `npm run test -- --run tests/composables/useDashboardData.test.js` até PASS.**

- [ ] **Step 5: Commit** `feat: integração de ar, arquivo, histórico e alertas`.

---

### Task 7: Interface — faixa de contexto, tendência, botão de alertas e legenda

**Files:**
- Create: `src/components/OperationalContext.vue`
- Modify: `src/App.vue`, `src/components/AppHeader.vue`, `src/components/RiskSelector.vue`, `src/style.css`
- Test: `tests/components/app.test.js`, `tests/components/sfc.test.js`

**Interfaces:**
- Consumes: `state.air`, `state.anomaly`, `computed.operationalContext`, `computed.riskHistory`, `risks`, ações `requestAlerts`.
- Produces: `OperationalContext` com props `anomaly`, `air`, `airState`, `anomalyState`; `RiskSelector` com prop extra `history` e sparkline por cartão; `AppHeader` com botão “Ativar alertas”; legenda dentro de `.footer-note`.

- [ ] **Step 1: Escrever teste SSR que falha**

```js
it('mostra contexto e legenda explicativa', () => {
  expect(html).toContain('CONTEXTO OPERACIONAL')
  expect(html).toContain('LEGENDA DOS INDICADORES')
  expect(html).toContain('FWI')
  expect(html).toContain('PM2.5')
})
```

- [ ] **Step 2: Rodar e confirmar falha.**

- [ ] **Step 3: Implementar** a faixa `OperationalContext` entre telemetria e seletor (mostrando anomalia térmica, chuva 30 d, dias secos, PM2.5 e AQI com `--` quando indisponível), sparkline de tendência em cada cartão do seletor, botão de permissão no header e legenda em `<details>` dentro do `.footer-note` existente. A legenda lista os sete riscos e as cinco métricas de contexto, cada item com o que mede, a fonte e o que um valor alto indica. Ajustar `.risk-selector-grid` para sete colunas responsivas e estilos novos em `src/style.css` sem alterar as seções existentes.

- [ ] **Step 4: Rodar `npm run test -- --run tests/components` e `npm run build` até PASS.**

- [ ] **Step 5: Commit** `feat: contexto, tendência, alertas e legenda na interface`.

---

### Task 8: Verificação final

**Files:** nenhum (somente verificação)

- [ ] **Step 1: Rodar `npm run test -- --run && npm run build`; esperar todos os testes PASS e build sem erros.**
- [ ] **Step 2: Subir `npm run dev` e conferir no navegador:** sete cartões, faixa de contexto preenchida, legenda expansível, histórico/tendência, simulação com `--` nos novos indicadores e nenhuma notificação disparada em simulação.
- [ ] **Step 3: Confirmar que não há chaves de API no código e que o build não referencia CDNs de dependências.**
- [ ] **Step 4: Registrar no relatório final as evidências e qualquer limitação observada.**

---

## Self-Review

- Spec coverage: goals 1–5 cobertos por Tasks 1–7; non-goals respeitados; decisões do gestor (notificação por qualquer módulo, FWI via daily, histórico por coordenada, anomalia/dias secos, simulação sem novos dados, legenda no footer) presentes nas Tasks 2, 4, 5, 6 e 7.
- Review Focus: cinco casos com testes designados nas Tasks 1–5.
- Type consistency: `RiskResult` e `evaluateAll(..., context)` definidos na Task 3 e reutilizados em 6/7; `air`/`anomaly` definidos na Task 1 e consumidos em 3/6/7.
- Proportion: o plano fixa assinaturas, limiares e formatos; equações FWI e redação das ações ficam a cargo do implementador, conforme o spec.
