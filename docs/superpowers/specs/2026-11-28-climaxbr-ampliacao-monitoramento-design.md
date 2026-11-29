# ClimaxBR — Ampliação do monitoramento (sala de situação)

**Data:** 2026-11-28

## Intenção

Aprofundar a função de sala de situação preventiva do ClimaxBR sem transformá-lo em sistema de controle de ocorrências e sem introduzir backend. O produto continua sendo uma página única, 100% frontend, que consulta APIs públicas, calcula riscos e emite pareceres.

## Goals

1. Adicionar dois indicadores: índice de seco/fogo (FWI calculado localmente) e qualidade do ar/fumaça (PM2.5, PM10, US AQI).
2. Mostrar anomalia climática recente: temperatura do dia contra média de 30 dias, precipitação acumulada em 30 dias e dias secos.
3. Manter histórico local dos índices de risco por até 7 dias e exibir tendência.
4. Emitir notificação do navegador quando o nível de risco ativo sobe para alto ou crítico.
5. Preservar o comportamento atual: cinco módulos existentes, boletim, simulação, cache de 6 h, atualização a cada 15 min e pt-BR.

## Non-goals

Registro de ocorrências, status/responsáveis/recursos, multiusuário, login, banco remoto, envio de SMS/WhatsApp, camadas de POI no mapa, PWA/offline, segunda página.

## Anti-goals

Perder a simplicidade de deploy estático; depender de chave de API; transformar o parecer automático em previsão determinística; poluir a tela com indicadores sem uso operacional.

## Restrições

- Stack atual: Vue 3 SFC, Vite, Tailwind compilado, Leaflet npm, Vitest, JavaScript.
- APIs validadas sem chave e com CORS: `air-quality-api.open-meteo.com/v1/air-quality` (current `pm2_5,pm10,us_aqi`) e `archive-api.open-meteo.com/v1/archive` (`daily=temperature_2m_max,precipitation_sum`).
- Reaproveitar `fetchJSON` (`src/services/http.js`), `RISK_META`, bandas de score 0–38/39–64/65–89/≥90 e o contrato `RiskResult`.
- Persistência apenas `localStorage`, com chaves versionadas e limite de 7 dias.
- Notificações usam apenas a Web Notification API; sem service worker.

## Abordagens consideradas

1. **Aprofundar o monitoramento (escolhida).** Novos indicadores e histórico aproveitando o motor de risco e as APIs da Open-Meteo. Mais valor preventivo sem servidor; custo de calibrar regras e acomodar mais informação na tela.
2. **Ampliar o contexto da sala.** Favoritos, comparação entre municípios, camadas de apoio via GeoJSON, link compartilhável e impressão. Útil, mas exige manutenção de dados geográficos e não melhora a qualidade do parecer.
3. **Resiliência em campo.** PWA, cache de tiles e reconexão. Resolve internet instável, mas não amplia a análise; fica para depois se houver necessidade real.

## Decisões de implementação

- `src/services/airQuality.js`: `fetchAirQuality(lat, lon)` retorna `{ time, pm25, pm10, usAqi, source, fetchedAt }`; falha é isolada, sem quebrar o painel.
- `src/services/climateArchive.js`: `fetchClimateAnomaly(lat, lon, date)` busca os 30 dias anteriores e retorna `{ tempAnomaly, accumulatedPrecip, dryDays, meanTemp, fetchedAt }`.
- `src/lib/risk/fwi.js`: FWI canadense calculado com dados diários disponíveis (temperatura máx., umidade mín., vento máx., precipitação), com aproximações de meio-dia documentadas no código; saída convertida para níveis `baixo/moderado/alto/critico` pelas faixas 0–5 / 5–12 / 12–25 / >25.
- `src/lib/risk/smoke.js`: critérios sobre PM2.5 e US AQI (PM2.5 > 150 ou AQI > 200 = crítico; > 55 / > 150 = alto; > 25 / > 100 = moderado), com `narrative` e `actions` operacionais em pt-BR.
- Registry passa a expor sete módulos: `fire, flood, storm, heat, wind, drought (FWI), smoke`.
- `useDashboardData` carrega ar e clima histórico em paralelo com clima/INPE, isolando erros por fonte; expõe `air`, `anomaly`, `risks`, `activeRisk`, `riskHistory` e `alertSettings`.
- Histórico: a cada sincronização válida, gravar `{ at, scores }` em `climaxbr:risk-history:v1`, descartando registros com mais de 7 dias; tendência exibida como sparkline no seletor de fenômenos.
- Notificações: botão “Ativar alertas” no cabeçalho pede permissão; transição para alto/crítico gera no máximo uma notificação por nível a cada 30 min, com estado em `localStorage`.
- UI: faixa compacta “CONTEXTO OPERACIONAL” acima do seletor com anomalia de temperatura, chuva em 30 dias, dias secos, PM2.5 e AQI; seletor passa a sete cartões responsivos.
- Testes Vitest para FWI, limites de fumaça, cálculo de anomalia, poda do histórico, lógica de transição de notificação e normalização das duas APIs (fetch mockado); smoke manual no navegador.

## Decisões do gestor (2026-11-28)

- Notificação dispara para **qualquer módulo** que cruze alto/crítico, não apenas o fenômeno selecionado; o estado de throttle por nível/módulo fica em `localStorage`.
- FWI é calculado somente com os valores diários do forecast, com aproximações de meio-dia; a Archive API continua fornecendo apenas temperatura máx. e precipitação.
- Histórico `climaxbr:risk-history:v1` é por coordenada (lat/lon), guarda os sete índices por leitura e nunca registra simulação; uma sincronização válida é a do clima principal.
- Anomalia de temperatura = máxima do último dia contra a média dos 30 dias anteriores; dias secos = dias com precipitação < 1 mm na janela.
- Na simulação os novos indicadores aparecem como `--`, sem notificação e sem gravação no histórico.
- **Legenda para o operador**: dentro do elemento `.footer-note` existente, acrescentar uma legenda compacta em pt-BR explicando o significado e a origem de cada índice (queimadas, alagamento, tempestade, calor, vento, FWI/seca e fumaça), além de anomalia, chuva acumulada, dias secos, PM2.5 e AQI. Cada item deve dizer o que mede, de onde vem e o que o valor alto indica. Formato exato (lista, `<details>` ou colunas) fica a cargo do implementador, desde que permaneça dentro do mesmo elemento e não crie nova página.

## A cargo do implementador

- Código exato das equações FWI e calibração fina dos limiares, mantendo coerência com `RISK_META`.
- Redação das ações operacionais de seca e fumaça no tom dos módulos atuais.
- Posicionamento visual exato da faixa de contexto, desde que não crie nova página nem remova seções existentes.
