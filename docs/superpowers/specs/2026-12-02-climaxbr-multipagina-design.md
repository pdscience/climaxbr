# ClimaxBR — Ampliação para múltiplas páginas (design aprovado)

> Design aprovado pelo usuário em 2026-12-02. Implementado via `docs/superpowers/plans/2026-12-02-climaxbr-multipagina.md`.

**Goal:** melhorar a apresentação do sistema mantendo a Sala de Situação atual intacta e acrescentando páginas dedicadas a mapas meteorológicos e focos de calor, com OpenWeatherMap como fonte visual preferencial e fallbacks sem chave.

## Contexto

O projeto é uma SPA Vue 3/Vite, 100% frontend, com Leaflet, Tailwind e Vitest. Hoje há uma única página (`src/App.vue`) com sala de situação, mapa tático Leaflet e um iframe opcional do Windy. O usuário pediu páginas separadas para chuva, calor, vento e focos de incêndio, usando APIs gratuitas, sem alterar a página atual.

## Decisões

1. **Três páginas**, navegadas por hash: `#/` (Sala de Situação), `#/mapas` (Mapas Meteorológicos) e `#/focos` (Focos de Calor). O query de localização (`?lat&lon&nome`) permanece em `window.location.search`.
2. **Sala de Situação preservada**: markup, classes, textos, ordem, Windy e comportamento atuais não mudam. Única adição: barra de navegação no shell.
3. **OpenWeatherMap é a fonte visual padrão** quando a chave estiver configurada, para chuva (`precipitation_new`), calor (`temp_new`) e vento (`wind_new`) via Weather Maps 1.0 (plano Free).
4. **Fallback keyless obrigatório**: sem chave OWM, chuva usa RainViewer, calor usa heatmap Open-Meteo e vento usa setas Open-Meteo. O app nunca fica inutilizável por falta de chave.
5. **Números dos cards e gráficos** vêm do Open-Meteo (já usado pelo dashboard). OWM fornece apenas a camada raster visual; RainViewer fornece o radar de 2h; INPE fornece a tabela de focos.
6. **FIRMS MAP_KEY opcional** na página de focos, apenas como camada WMS raster (`fires_viirs_24`, `fires_viirs_48`, `fires_viirs_7`). A tabela permanece INPE.
7. Sem backend, sem novas dependências npm, sem chaves versionadas.

## Arquitetura

`App.vue` passa a ser o shell: sprite SVG, `AppHeader`, `AppNav`, banners compartilhados, `LocationPanel`, a view ativa, footer global e toast. O estado continua em um único `useDashboardData()` no shell e é passado às views como prop `dashboard` (`{ state, computed, actions }`). O dashboard atual é movido literalmente para `DashboardView.vue`. Cada view monta/desmonta seu mapa Leaflet sob demanda e usa cache em memória com TTL.

## Comportamento das páginas

### Sala de Situação
Conteúdo atual integral. Nenhuma alteração além da nav.

### Mapas Meteorológicos
- Abas Chuva / Calor / Vento, com controle de fonte:
  - Chuva: OWM `precipitation_new` padrão; alternativa Radar RainViewer (2h passadas, frames 10 min, play/pause/slider).
  - Calor: OWM `temp_new` padrão; alternativa heatmap Open-Meteo (grade 7×7, interpolação bilinear, legenda °C).
  - Vento: OWM `wind_new` padrão; alternativa setas Open-Meteo (direção + velocidade, legenda km/h).
- Legenda muda conforme a fonte. Atribuições: OpenWeather, RainViewer, Open-Meteo, INPE.
- Toggle “Focos INPE 48h” sobre o mapa, reaproveitando `displayHotspots`.
- Cards e gráfico de 24h usam sempre `current`/`hourly` do Open-Meteo.
- Erros de tile OWM após 3 tentativas mostram aviso não bloqueante com botão de trocar para a fonte keyless.

### Focos de Calor
- INPE/BDQueimadas 48h com raio 60/120/250 km; marcadores, popup, tabela ordenada e exportação CSV.
- Resumo: focos, mais próximo, FRP máximo, risco de queimadas, vento/pluma, última sincronização.
- Camada FIRMS WMS opcional se MAP_KEY existir. Sem chave: CTA para configurar.
- Em simulação, usa `displayHotspots` e não consulta fontes externas.

## Fontes e contratos

- OWM: `https://tile.openweathermap.org/map/{layer}/{z}/{x}/{y}.png?appid={key}`, `maxNativeZoom: 12`, `opacity: 0.6`, `updateWhenIdle: true`, `keepBuffer: 1`, pane próprio.
- RainViewer: manifesto `https://api.rainviewer.com/public/weather-maps.json`; tile `{host}{frame.path}/256/{z}/{x}/{y}/2/1_1.png`.
- Open-Meteo: uma requisição multi-localização com 49 pontos para grade; cache 10 min.
- INPE: `fetchInpeHotspots(lat, lon, radiusKm, { maxFeatures, limit })`; padrão 120/60 inalterado; página de focos 400/150.
- FIRMS: `https://firms.modaps.eosdis.nasa.gov/mapserver/wms/fires/{MAP_KEY}/`.
- Chaves: `climaxbr:owm:apiKey` e `climaxbr:firms:mapKey`, somente localStorage.

## Restrições globais

- Manter `vue@^3.5.13`, `vite@^6.0.7`, `leaflet@^1.9.4`, `vitest@^5.1.2`; não adicionar dependências.
- Textos e rótulos em pt-BR.
- Nenhuma chave de API versionada ou logada.
- Dashboard permanece como rota padrão e com a ordem atual de seções.
- Service worker: cache local das tiles OWM para reduzir limite Free; versão do cache `climaxbr-v2`.

## Pontos de atenção (review focus)

- Usuário com chave OWM inválida: deve ver aviso e conseguir usar fallback keyless.
- Usuário sem chave OWM: páginas devem funcionar integralmente com Open-Meteo/RainViewer.
- Troca rápida de abas/rotas: mapas antigos devem ser descartados sem vazamento de listeners/timers.
- Localização alterada em qualquer página: todas as views devem reagir e a URL deve manter `?lat&lon&nome` + hash.
- Simulação ativa: páginas novas não devem consultar APIs externas e devem usar dados sintéticos.
- INPE com raio 250 km: limite de features e ordenação por distância.
- Legenda OWM de vento está em m/s: precisa estar rotulada/convertida para km/h.
- Preferência de movimento reduzido: radar não deve animar automaticamente.

## Critérios de aceitação

- `npm test -- --run` e `npm run build` passam.
- Dashboard SSR continua renderizando sem warnings.
- Navegação entre 3 páginas, volta/avanço e compartilhamento de URL funcionam.
- OWM configurado: camadas OWM aparecem por padrão; sem chave: fallbacks aparecem.
- FIRMS configurado: camada opcional aparece; sem chave: CTA.
- Focos: raio, tabela, CSV e simulação funcionam.
