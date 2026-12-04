# Design — Mapa meteorológico 100% sem chaves (Radar RainViewer turbinado + Open-Meteo)

Data: 2026-12-03
Status: aprovado (com realinhamento após medição da API)

## Intenção e porquê

Maximizar a informação meteorológica gratuita e sem chave no mapa da página
"Mapas Meteorológicos", eliminando toda dependência do OpenWeatherMap (que exige
chave e hoje aparece desabilitado na UI). A telemetria numérica (números,
gráficos, alertas, boletim) continua na API Open-Meteo já validada.

## Descoberta que realinhou o escopo

Medições ao vivo (3x) de `https://api.rainviewer.com/public/weather-maps.json`
mostraram `radar.past` com 13 quadros e `radar.nowcast` / `satellite.infrared`
**vazios**. A documentação oficial da Weather Maps API documenta apenas
`radar.past`; o satélite não é mencionado. Conclusão: com a API pública gratuita
de hoje, só o radar passado está disponível de forma confiável.

Opção aprovada ("Radar turbinado + manter Calor/Vento"): remover OWM por
completo, deixar a timeline do radar **pronta para o nowcast** (entra sozinha se
o RainViewer voltar a popular o campo, sem nova mudança de código) e manter as
camadas de Calor e Vento do Open-Meteo — que já são gratuitas e sem chave.

## Metas / não-metas / anti-metas

- **Meta:** mapa funcional 100% sem chaves; radar com linha do tempo única que
  inclui previsão quando disponível; remoção limpa do OWM (código, UI, SW, testes).
- **Não-metas:** aba de satélite; pagar/assinar API; alterar telemetria da Sala
  de Situação; cache de tiles de radar no service worker (dado perecível).
- **Anti-metas:** mapa com menos informação que hoje; UI pedindo chave.

## Abordagens consideradas

1. **Radar turbinado + Calor/Vento no Open-Meteo (escolhida)** — máxima
   informação gratuita real hoje; timeline à prova de futuro.
2. Opção B original (mapa só RainViewer com aba Satélite degradada) — descartada:
   com a API vazia, o mapa perderia calor/vento sem ganho imediato.
3. Manter OWM dormente — descartada: mantém UI de chave sem função.

## Decisões tomadas (com o usuário)

- Nowcast **misturado na timeline do radar** (-2h → +30 min), marcador "agora"
  separando observado de previsto; sem aba extra.
- **Remoção total do OWM**: serviço, campo de chave em Fontes/Chaves,
  `OWM_KEY_STORAGE`, cache no `sw.js`, lista de fontes em `mapSimulation.js`,
  testes e linhas de rodapé/cabeçalho.

## Decisões do autor (código)

- `frameIndex` padrão continua sendo o último quadro **observado**
  (`pastCount - 1`); com nowcast presente o operador pode avançar até +30 min.
- Quadros de nowcast são marcados com "(previsão)" no rótulo do overlay.
- Seletor "Fonte" sai dos controles: cada camada tem fonte única
  (chuva → `rainviewer`; calor/vento → `open-meteo`).
- `sw.js`: remove `tile.openweathermap.org`; **não** adiciona
  `tilecache.rainviewer.com` (frames com timestamp; pouco valor offline).
- `weatherMapSources.js` simplificado (sem parâmetro `hasOwmKey`).

## Partes afetadas

- **Serviço:** `src/services/rainViewer.js` passa a normalizar `past` e
  `nowcast` (`{ host, past, nowcast, generatedAt }`).
- **Fontes:** `src/lib/weatherMapSources.js` — `SOURCE_OPTIONS` sem `owm`;
  `defaultSource(layer)` e `resolveSource(layer, source)` sem chave.
- **Dados:** `src/composables/useWeatherMapsData.js` — sem `owmKey`/`setSource`;
  frames mesclados (`[...past, ...nowcast]`) + `pastCount`.
- **Mapa:** `src/composables/useWeatherMap.js` — remove camada OWM, paine
  `owmPane`, contadores de erro e `onOwmError`; mantém calor/vento/radar.
- **UI:** `WeatherLayerControls.vue` (sem seletor de fonte), `MapLegend.vue`
  (sem legendas OWM; nota do radar menciona nowcast), `WeatherMapsView.vue`
  (sem props/avisos OWM), `App.vue`, `ApiKeysPanel.vue`, `apiKeys.js`, `sw.js`,
  `mapSimulation.js`.
- **Remoções:** `src/services/openWeatherMap.js`,
  `tests/services/openWeatherMap.test.js`.
- **Testes atualizados:** `rainViewer`, `weatherMapSources`,
  `useWeatherMapsData`, `weatherMaps` (componentes), `mapSimulation`, `pwa`,
  `apiKeys`.

## Roteamento e simulação (sem mudança de comportamento)

- `#/mapas?layer=chuva|calor|vento` continua válido (`usePageRoute.js` intacto).
- Simulação: `externalLayerAllowed` continua bloqueando `rainviewer` (e agora só
  ele, além de `firms`); grade sintética segue alimentando calor/vento.

## O que fica para o implementador

- Verificar em runtime que tiles de nowcast usam o mesmo padrão de URL do radar
  (path `/v2/radar/nowcast_...`), sem tratamento especial.
- Ajustar textos de UI (pill do cabeçalho, governança do dado, rodapé).
- Manter `npm test` e `npm run build` verdes.
