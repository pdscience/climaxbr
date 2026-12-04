<template>
  <TelemetryGrid
    :current="current"
    :downwind-direction="downwindDirection"
    :max72="max72"
    :spark-temp="sparkTemp"
    :spark-humidity="sparkHumidity"
    :spark-gust="sparkGust"
    :humidity-status="humidityStatus"
    :humidity-value-class="humidityValueClass"
    :fire-risk="fireRisk"
    :gauge-circumference="gaugeCircumference"
    :gauge-offset="gaugeOffset"
    :active-risk="activeRisk"
    :context-line="riskContext"
  />

  <OperationalContext
    :context="operationalContext"
    :anomaly="anomaly"
    :air="air"
    :air-state="airState"
    :anomaly-state="anomalyState"
  />

  <RiskSelector :risks="risks" :active-risk-id="activeRiskId" :history="riskHistory" @select="actions.setActiveRisk" />

  <div class="mt-4 grid gap-4 xl:grid-cols-12">
    <TacticalMap
      :hotspots="displayHotspots"
      :current="current"
      :downwind-direction="downwindDirection"
      :map-error="mapError"
      :location="location"
      :simulation="simulation"
      :source-state="api.inpe.state"
      :last-inpe-sync="lastInpeSync"
      @error="onMapError"
      @toggle-simulation="actions.toggleSimulation"
    />

    <RiskAnalysis
      :active-risk="activeRisk"
      :bulletin="bulletin"
      :active-tab="activeTab"
      :simulation="simulation"
      :copy-feedback="copyFeedback"
      @update:activeTab="activeTab = $event"
      @copy="actions.copyActiveBulletin"
      @download="actions.downloadBulletin"
      @export-json="exportSnapshotJson"
    />
  </div>

  <ForecastTimeline
    :forecast-timeline="forecastTimeline"
    :peak-risk-label="peakRiskLabel"
    :peak-risk-class="peakRiskClass"
  />

  <OperationalNotes
    :current="current"
    :downwind-direction="downwindDirection"
    :reading="operationalReading"
  />

  <div class="footer-note mt-5 flex flex-col gap-2 pb-5">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <p class="max-w-3xl"><b>SISTEMA DE APOIO À DECISÃO.</b> Não substitui a avaliação presencial do comandante do incidente, o monitoramento oficial do INPE/BDQueimadas nem os protocolos do Plano de Contingência municipal. Dados sujeitos a latência, resolução espacial e erro de modelo. Em emergência, acione o 193 (CBM) e o 199 (Defesa Civil).</p>
      <p class="footer-brand shrink-0">CLIMAX<span>BR</span> &bull; MVP v1.0</p>
    </div>
    <details class="legend-details">
      <summary class="legend-summary">LEGENDA DOS INDICADORES</summary>
      <div class="legend-grid">
        <div class="legend-group">
          <h3 class="legend-group-title">Riscos monitorados</h3>
          <dl class="legend-list">
            <div class="legend-item">
              <dt>Queimadas</dt>
              <dd><b class="legend-key-measure">Mede:</b> receptividade do combustível fino pela regra 30-30-30 (temperatura, umidade e vento), com apoio dos focos de calor próximos. <b class="legend-key-source">Fonte:</b> Open-Meteo e INPE/BDQueimadas (focos em 48 h). <b class="legend-key-value">Valor alto:</b> ignição fácil e propagação rápida em vegetação seca.</dd>
            </div>
            <div class="legend-item">
              <dt>Alagamento</dt>
              <dd><b class="legend-key-measure">Mede:</b> chuva acumulada em 24 h, pico horário e probabilidade de precipitação. <b class="legend-key-source">Fonte:</b> Open-Meteo (previsão horária). <b class="legend-key-value">Valor alto:</b> drenagem urbana sobrepujada, com alagamento de vias e áreas baixas.</dd>
            </div>
            <div class="legend-item">
              <dt>Tempestade</dt>
              <dd><b class="legend-key-measure">Mede:</b> energia potencial convectiva (CAPE), trovoada e rajada máxima em 24 h. <b class="legend-key-source">Fonte:</b> Open-Meteo (previsão horária). <b class="legend-key-value">Valor alto:</b> trovoadas intensas, raios, granizo e queda de árvores.</dd>
            </div>
            <div class="legend-item">
              <dt>Onda de calor</dt>
              <dd><b class="legend-key-measure">Mede:</b> temperatura aparente máxima, umidade mínima e índice UV. <b class="legend-key-source">Fonte:</b> Open-Meteo (previsão horária). <b class="legend-key-value">Valor alto:</b> risco de desidratação e insolação, sobretudo para idosos e crianças.</dd>
            </div>
            <div class="legend-item">
              <dt>Ventos fortes</dt>
              <dd><b class="legend-key-measure">Mede:</b> rajada máxima, vento sustentado e razão entre rajada e vento. <b class="legend-key-source">Fonte:</b> Open-Meteo (previsão horária). <b class="legend-key-value">Valor alto:</b> danos estruturais, queda de árvores e aceleração da frente de fogo.</dd>
            </div>
            <div class="legend-item">
              <dt>Seca / FWI</dt>
              <dd><b class="legend-key-measure">Mede:</b> Índice de Risco de Incêndio (FWI), calculado com temperatura, umidade, vento e precipitação diária. <b class="legend-key-source">Fonte:</b> Open-Meteo Archive e previsão diária. <b class="legend-key-value">Valor alto:</b> combustível muito seco e incêndios de difícil controle.</dd>
            </div>
            <div class="legend-item">
              <dt>Fumaça / Qualidade do ar</dt>
              <dd><b class="legend-key-measure">Mede:</b> concentração de PM2.5 e índice de qualidade do ar (AQI). <b class="legend-key-source">Fonte:</b> Open-Meteo Air Quality. <b class="legend-key-value">Valor alto:</b> fumaça de queimadas e risco respiratório para a população.</dd>
            </div>
          </dl>
        </div>
        <div class="legend-group">
          <h3 class="legend-group-title">Métricas de contexto</h3>
          <dl class="legend-list">
            <div class="legend-item">
              <dt>Anomalia térmica</dt>
              <dd><b class="legend-key-measure">Mede:</b> diferença entre a temperatura máxima do último dia e a média dos 30 dias anteriores. <b class="legend-key-source">Fonte:</b> Open-Meteo Archive. <b class="legend-key-value">Valor alto:</b> dia atipicamente quente, com maior estresse térmico e vegetativo.</dd>
            </div>
            <div class="legend-item">
              <dt>Chuva 30 dias</dt>
              <dd><b class="legend-key-measure">Mede:</b> precipitação acumulada nos 30 dias anteriores. <b class="legend-key-source">Fonte:</b> Open-Meteo Archive. <b class="legend-key-value">Valor alto:</b> solo saturado, com risco de alagamento mesmo após chuva moderada.</dd>
            </div>
            <div class="legend-item">
              <dt>Dias secos</dt>
              <dd><b class="legend-key-measure">Mede:</b> quantidade de dias com precipitação inferior a 1 mm em 30 dias. <b class="legend-key-source">Fonte:</b> Open-Meteo Archive. <b class="legend-key-value">Valor alto:</b> estiagem prolongada e secagem do combustível vegetal.</dd>
            </div>
            <div class="legend-item">
              <dt>PM2.5</dt>
              <dd><b class="legend-key-measure">Mede:</b> concentração de material particulado fino em µg/m³. <b class="legend-key-source">Fonte:</b> Open-Meteo Air Quality. <b class="legend-key-value">Valor alto:</b> poluição por fumaça e risco respiratório.</dd>
            </div>
            <div class="legend-item">
              <dt>PM10</dt>
              <dd><b class="legend-key-measure">Mede:</b> concentração de material particulado inalável em µg/m³. <b class="legend-key-source">Fonte:</b> Open-Meteo Air Quality. <b class="legend-key-value">Valor alto:</b> poluição por poeira e fumaça grossa, com risco respiratório.</dd>
            </div>
            <div class="legend-item">
              <dt>AQI (EUA)</dt>
              <dd><b class="legend-key-measure">Mede:</b> índice de qualidade do ar na escala norte-americana. <b class="legend-key-source">Fonte:</b> Open-Meteo Air Quality. <b class="legend-key-value">Valor alto:</b> qualidade do ar degradada, com recomendação de reduzir atividades externas.</dd>
            </div>
          </dl>
        </div>
      </div>
    </details>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import ForecastTimeline from '../components/ForecastTimeline.vue'
import OperationalContext from '../components/OperationalContext.vue'
import OperationalNotes from '../components/OperationalNotes.vue'
import RiskAnalysis from '../components/RiskAnalysis.vue'
import RiskSelector from '../components/RiskSelector.vue'
import TacticalMap from '../components/TacticalMap.vue'
import TelemetryGrid from '../components/TelemetryGrid.vue'

const props = defineProps({
  dashboard: { type: Object, required: true }
})

const { state, computed, actions } = props.dashboard
const {
  current, displayHotspots, downwindDirection, risks, activeRisk, bulletin,
  max72, sparkTemp, sparkHumidity, sparkGust, humidityStatus, humidityValueClass,
  fireRisk, gaugeCircumference, gaugeOffset, peakRiskLabel, peakRiskClass,
  operationalReading, riskContext, forecastTimeline, riskHistory, operationalContext
} = computed
const {
  api, location, simulation, activeRiskId, activeTab, copyFeedback, lastInpeSync,
  air, anomaly, airState, anomalyState
} = state

const mapError = ref('')

function onMapError(message) {
  mapError.value = message
}

function exportSnapshotJson() {
  try {
    const payload = {
      exportedAt: new Date().toISOString(),
      simulation: simulation.value,
      location: { ...location.value },
      current: current.value,
      context: operationalContext.value,
      risks: risks.value.map((risk) => ({
        id: risk.id, label: risk.label, level: risk.level, score: risk.score,
        criteria: risk.criteria, inputs: risk.inputs, narrative: risk.narrative
      })),
      bulletin: bulletin.value
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'CLIMAXBR_snapshot_' + new Date().toISOString().slice(0, 10) + '.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1500)
    actions.notify('Snapshot exportado em JSON.', 'success')
  } catch (error) {
    actions.notify('Falha ao exportar o snapshot em JSON.', 'error')
  }
}
</script>
