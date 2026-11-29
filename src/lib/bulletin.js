import { MONITOR_RADIUS_KM } from './constants.js'
import { formatEmission, offsetLabel } from './datetime.js'
import {
  compass16,
  dms,
  formatCoordinate,
  formatDistance,
  formatInteger,
  formatNumber
} from './format.js'
import { RISK_MODULES } from './risk/registry.js'

export function actionsFor(level) {
  if (level === 'critico') {
    return [
      'Elevar a prontidão do GBM e da COMPDEC para nível VERMELHO, com Sala de Situação ativada e SCI implantado para eventual incidente.',
      'Mobilizar e posicionar, no mínimo, duas viaturas ABT/ABTS e uma VC em prontidão imediata, com guarnição completa e equipamentos de proteção respiratória.',
      'Executar reconhecimento terrestre ou aéreo nos setores NE e E, onde se concentram os focos mais próximos, e manter vigia armado nos pontos críticos.',
      'Suspender integralmente queima controlada, limpeza com fogo e atividades agrossilvipastoris com ignição; fiscalizar fogueiras e descarte de cigarros.',
      'Reforçar aceiros, faixas de contenção e pontos de captação de água; verificar pressão da rede, hidrantes e acessos rurais.',
      'Acionar hospital de referência, SAMU e unidades de saúde para sobrecarga por calor e fumaça; preparar abrigos climatizados.',
      'Emitir alerta preventivo à população rural e à interface urbano-florestal, com orientação de evacuação imediata ao sinal de aproximação da frente de fogo.',
      'Manter registro fotográfico, horário e georreferenciado das ações para o relatório pós-incidente.'
    ]
  }
  if (level === 'alto') {
    return [
      'Elevar a prontidão para nível LARANJA e manter equipe de intervenção de sobreaviso.',
      'Posicionar uma ABT/ABTS e uma VC em área central do município, com rota de acesso aos setores de maior risco.',
      'Intensificar patrulhamento preventivo e fiscalização de queimadas, com prioridade para pastagens e margens de rodovias.',
      'Revisar aceiros, acessos e pontos de água; testar comunicação rádio e telefonia nas áreas rurais.',
      'Restringir queima controlada e exigir autorização formal para qualquer uso do fogo.',
      'Acionar a COMPDEC e as brigadas municipais para reforço do monitoramento.'
    ]
  }
  if (level === 'moderado') {
    return [
      'Manter prontidão AMARELA e intensificar a vigilância nos setores de vegetação seca.',
      'Verificar equipamentos, EPI, comunicação e disponibilidade de água das viaturas.',
      'Realizar vistoria preventiva de aceiros e faixas de segurança em propriedades rurais estratégicas.',
      'Restringir queima controlada e reforçar orientação à população sobre o uso seguro do fogo.',
      'Acompanhar a tendência de 72 h e reavaliar o nível de prontidão a cada sincronização.'
    ]
  }
  return [
    'Manter prontidão VERDE e o monitoramento meteorológico contínuo.',
    'Executar patrulha preventiva e ações de educação ambiental nas áreas de maior vulnerabilidade.',
    'Verificar aceiros e acessos rurais; manter registro das condições de combustível.',
    'Reforçar a comunicação sobre proibições de queima e canais de denúncia.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

export function buildDispatch(ctx) {
  var c = ctx.current
  var r = ctx.risk
  var loc = ctx.location
  var nearest = ctx.nearest
  var downwind = ctx.downwindDirection
  var lines = []
  lines.push('*** CLIMAXBR / DESPACHO PREVENTIVO ***');
  lines.push('REF: ' + ctx.reference);
  lines.push('MUNICIPIO: ' + String(loc.name).toUpperCase() + (loc.uf ? '/' + loc.uf : '') + ' | RAIO ' + MONITOR_RADIUS_KM + ' KM');
  lines.push('CLASSIFICACAO: ' + r.meta.label + ' | INDICE ' + formatNumber(r.score, 0) + '/100 | 30-30-30: ' + r.extremeCount + '/3');
  lines.push('CONDICOES: ' + formatNumber(c.temp, 1) + 'C / UR ' + formatInteger(c.humidity) + '% / VENTO ' + compass16(c.windDir) + ' ' + formatInteger(c.wind) + ' KM/H, RAJADAS ' + formatInteger(c.gust) + ' KM/H');
  lines.push('FOCOS 48H: ' + ctx.hotspots.length + ' NO RAIO. ' + (nearest ? 'MAIS PROXIMO ' + formatDistance(nearest.distanceKm) + ' A ' + nearest.bearingLabel + '.' : 'NENHUM FOCO ATIVO.'));
  lines.push('PLUMA / PROPAGACAO: ' + compass16(downwind) + ' (' + Math.round(downwind) + ' GRAUS)');
  lines.push('ACAO: ' + (r.level === 'critico' ? 'PRONTIDAO VERMELHA; MOBILIZAR ABT/ABTS E VC; ACIONAR COMPDEC E SCI; SUSPENDER USO DO FOGO; RECONHECER SETORES NE/E; ALERTAR POPULACAO RURAL.' : (r.level === 'alto' ? 'PRONTIDAO LARANJA; POSICIONAR ABT/ABTS; INTENSIFICAR FISCALIZACAO E RESTRINGIR QUEIMA.' : (r.level === 'moderado' ? 'PRONTIDAO AMARELA; VISTORIAR ACEIROS; RESTRINGIR QUEIMA CONTROLADA.' : 'PRONTIDAO VERDE; MANTER PATRULHA E MONITORAMENTO.'))));
  lines.push(ctx.simulation ? 'ATENCAO: CENARIO SIMULADO PARA TREINAMENTO. NAO USAR EM DESPACHO REAL.' : 'DADOS: OPEN-METEO + INPE/BDQUEIMADAS. CONFIRMAR EM CAMPO.');
  lines.push('*** FIM ***');
  return lines.join('\n');
}

const CRITERIA_LABELS = {
  rain24h: 'Precipitação acumulada em 24 h',
  peakHourly: 'Pico horário de precipitação',
  maxProbability: 'Probabilidade máxima de precipitação',
  cape: 'CAPE máximo',
  thunder: 'Trovoada nas próximas 24 h',
  gust: 'Rajada máxima',
  apparent: 'Temperatura aparente máxima',
  humidity: 'Umidade relativa',
  uv: 'Índice UV máximo',
  wind: 'Vento sustentado',
  gustRatio: 'Razão rajada/vento',
  fwi: 'Índice FWI de risco de incêndio',
  dry: 'Ressecamento dos combustíveis'
}

function labelFor(riskId, risk) {
  const module = RISK_MODULES.find((candidate) => candidate.id === riskId)
  return (module && module.label) || (risk && risk.label) || ''
}

export function buildGenericDispatch(ctx) {
  const c = ctx.current
  const r = ctx.risk
  const loc = ctx.location || {}
  const label = labelFor(ctx.riskId || (r && r.id), r)
  const lines = []
  lines.push('*** CLIMAXBR ***')
  lines.push('DESPACHO PREVENTIVO — ' + label)
  lines.push('REF: ' + ctx.reference)
  lines.push('MUNICIPIO: ' + String(loc.name).toUpperCase() + (loc.uf ? '/' + loc.uf : '') + ' | RAIO ' + MONITOR_RADIUS_KM + ' KM')
  lines.push('FENOMENO: ' + label + ' | CLASSIFICACAO: ' + r.meta.label + ' | INDICE ' + formatNumber(r.score, 0) + '/100')
  lines.push('CONDICOES: ' + formatNumber(c.temp, 1) + 'C / UR ' + formatInteger(c.humidity) + '% / VENTO ' + compass16(c.windDir) + ' ' + formatInteger(c.wind) + ' KM/H, RAJADAS ' + formatInteger(c.gust) + ' KM/H')
  if (Array.isArray(r.narrative) && r.narrative.length > 1) lines.push('DIAGNOSTICO: ' + r.narrative[1])
  lines.push('ACAO: ' + (Array.isArray(r.actions) && r.actions[0] ? r.actions[0] : 'MANTER MONITORAMENTO E PRONTIDAO.'))
  lines.push(ctx.simulation ? 'ATENCAO: CENARIO SIMULADO PARA TREINAMENTO. NAO USAR EM DESPACHO REAL.' : 'DADOS: OPEN-METEO. CONFIRMAR EM CAMPO.')
  lines.push('*** FIM ***')
  return lines.join('\n')
}

function buildFireBulletin(ctx) {
  var c = ctx.current;
  var r = ctx.risk;
  var loc = ctx.location;
  var summary = ctx.summary || {};
  var hotspots = ctx.hotspots || [];
  var nearest = hotspots.length ? hotspots[0] : null;
  var downwind = ctx.downwindDirection;
  var timezone = ctx.timezone || 'America/Campo_Grande';
  var offset = offsetLabel(ctx.utcOffsetSeconds);
  var lines = [];
  function add(value) { lines.push(value === undefined ? '' : value); }

  if (ctx.simulation) {
    add('!!! CENÁRIO SIMULADO — TREINAMENTO E TESTE DE CADEIA DE COMANDO !!!');
    add('DADOS SINTÉTICOS. NÃO UTILIZAR PARA DESPACHO OPERACIONAL REAL.');
    add('');
  }

  add('BOLETIM PREVENTIVO E PLANO DE AÇÃO OPERACIONAL');
  add('CLIMAXBR — SALA DE SITUAÇÃO / SISTEMA DE COMANDO DE INCIDENTES (SCI)');
  add('');
  add('BOLETIM Nº: ' + ctx.reference);
  add('CLASSIFICAÇÃO: USO OPERACIONAL — DEFESA CIVIL / CORPO DE BOMBEIROS MILITAR');
  add('MUNICÍPIO / PONTO: ' + String(loc.name).toUpperCase() + (loc.uf ? '/' + loc.uf : '') + (loc.state ? ' — ' + loc.state : ''));
  add('COORDENADAS: ' + dms(loc.lat, 'lat') + ' ' + dms(loc.lon, 'lon') + '  (' + formatCoordinate(loc.lat) + ', ' + formatCoordinate(loc.lon) + ')');
  add('ÁREA DE VIGILÂNCIA: RAIO DE ' + MONITOR_RADIUS_KM + ' KM');
  add('EMISSÃO: ' + ctx.localNowText + ' HL (' + offset + ')  |  ' + ctx.zuluNowText + 'Z');
  add('FUSO DE REFERÊNCIA: ' + timezone);
  add('FONTE: ' + (ctx.simulation ? 'CENÁRIO SIMULADO INTERNO' : 'OPEN-METEO + INPE/BDQUEIMADAS'));
  add('');
  add('CLASSIFICAÇÃO DE RISCO: ' + r.meta.label + ' (ÍNDICE ' + formatNumber(r.score, 0) + '/100; ' + r.extremeCount + '/3 CRITÉRIOS 30-30-30)');
  add('');
  add('1. SITUAÇÃO METEOROLÓGICA ATUAL');
  add('1.1 Temperatura do ar: ' + formatNumber(c.temp, 1) + ' °C (sensação térmica ' + formatNumber(c.apparent, 1) + ' °C).');
  add('1.2 Umidade relativa: ' + formatInteger(c.humidity) + '%. Precipitação acumulada recente: ' + formatNumber(c.precip, 1) + ' mm.');
  add('1.3 Vento: ' + formatInteger(c.wind) + ' km/h de ' + compass16(c.windDir) + ' (' + Math.round(c.windDir) + '°), com rajadas de ' + formatInteger(c.gust) + ' km/h. Vento efetivo adotado: ' + formatInteger(r.effectiveWind) + ' km/h.');
  add('1.4 Cobertura de nuvens: ' + formatInteger(c.cloud) + '%. Condição: ' + c.description + '.');
  add('1.5 Tendência de 72 h: máxima de ' + formatNumber(summary.maxTemp, 1) + ' °C; mínima de umidade relativa de ' + formatInteger(summary.minHumidity) + '%; rajada máxima de ' + formatInteger(summary.maxGust) + ' km/h.');
  add('1.6 Janela de pico: ' + (summary.peakTime ? formatEmission(summary.peakTime) : '--') + ', com classificação ' + (summary.peakRisk ? summary.peakRisk.meta.label : '--') + '.');
  add('');
  add('2. DIAGNÓSTICO E COMPORTAMENTO PREVISTO DO FOGO');
  if (r.level === 'critico') {
    add('2.1 Os três critérios da regra 30-30-30 estão simultaneamente atendidos. O combustível fino (capim, folhedo, galhos e resíduos agrícolas) encontra-se altamente receptivo à ignição, com secagem rápida e continuidade horizontal de material combustível.');
    add('2.2 O cenário favorece propagação explosiva, projeção de material incandescente (spotting), formação de pluma convectiva e possibilidade de fogo de copa em fragmentos com continuidade vertical. A frente de fogo pode mudar de direção com o cisalhamento do vento.');
    add('2.3 A pluma e o avanço preferencial da frente de fogo são projetados para ' + compass16(downwind) + ' (' + Math.round(downwind) + '°), a partir do vento de ' + compass16(c.windDir) + '. O cone no mapa é uma representação de dispersão, não um perímetro de queima.');
  } else if (r.level === 'alto') {
    add('2.1 Dois critérios da regra 30-30-30 estão atendidos. Há receptividade elevada do combustível fino e condições favoráveis à propagação rápida, com maior dificuldade de controle em áreas de vegetação contínua.');
    add('2.2 A pluma e o avanço preferencial da frente de fogo são projetados para ' + compass16(downwind) + ' (' + Math.round(downwind) + '°). O cone no mapa é uma representação de dispersão, não um perímetro de queima.');
  } else if (r.level === 'moderado') {
    add('2.1 Um ou mais indicadores de atenção estão presentes, sem configuração dos dois critérios simultâneos da regra 30-30-30. A propagação tende a ser moderada, porém pode evoluir rapidamente com aumento de vento ou queda de umidade.');
    add('2.2 A pluma e o avanço preferencial da frente de fogo são projetados para ' + compass16(downwind) + ' (' + Math.round(downwind) + '°).');
  } else {
    add('2.1 Não há configuração dos critérios críticos da regra 30-30-30. A probabilidade de ignição e propagação é reduzida, mas o monitoramento deve ser mantido.');
  }
  if (nearest) {
    add('2.4 Foco mais próximo: ' + formatDistance(nearest.distanceKm) + ' no setor ' + nearest.bearingLabel + ' (' + Math.round(nearest.bearing) + '°). Satélite: ' + (nearest.satellite || 'INPE') + '; FRP: ' + (nearest.frp !== null && nearest.frp !== undefined ? formatNumber(nearest.frp, 1) + ' MW' : 'não informado') + '; detecção: ' + (nearest.detectedAt ? formatEmission(nearest.detectedAt) : 'não informada') + '.');
  } else {
    add('2.4 Varredura de focos de calor: nenhum foco ativo nas últimas 48 h dentro do raio de ' + MONITOR_RADIUS_KM + ' km.');
  }
  add('2.5 A taxa de propagação não é convertida em km/h neste parecer: depende de carga de combustível, umidade, topografia e comportamento do vento local. O índice expressa perigo meteorológico, não previsão determinística de frente de fogo.');
  add('');
  add('3. AVALIAÇÃO QUANTITATIVA 30-30-30');
  add('3.1 Temperatura ≥ 30 °C: ' + (r.criteria.temp ? 'ATENDIDO' : 'NÃO ATENDIDO') + ' — ' + formatNumber(c.temp, 1) + ' °C.');
  add('3.2 Umidade relativa ≤ 30%: ' + (r.criteria.humidity ? 'ATENDIDO' : 'NÃO ATENDIDO') + ' — ' + formatInteger(c.humidity) + '%.');
  add('3.3 Vento efetivo ≥ 30 km/h: ' + (r.criteria.wind ? 'ATENDIDO' : 'NÃO ATENDIDO') + ' — ' + formatInteger(r.effectiveWind) + ' km/h (maior valor entre vento sustentado e rajada).');
  add('3.4 Critérios simultâneos: ' + r.extremeCount + '/3. Índice operacional calculado: ' + formatNumber(r.score, 0) + '/100. Classificação: ' + r.meta.label + '.');
  add('');
  add('4. AÇÕES PREVENTIVAS E DE PRONTIDÃO RECOMENDADAS');
  actionsFor(r.level).forEach(function (action, index) {
    add('4.' + (index + 1) + ' ' + action);
  });
  add('4.9 Registrar o nível de prontidão, horário de acionamento, recursos mobilizados e responsável em livro de ocorrência / Sala de Situação.');
  add('');
  add('5. COMUNICAÇÃO E PROTEÇÃO DA POPULAÇÃO');
  if (r.level === 'critico') {
    add('5.1 Emitir alerta por SMS, grupos de WhatsApp, rádio e carro de som para comunidades rurais e bairros de interface urbano-florestal.');
    add('5.2 Orientar a população a não usar fogo, não queimar resíduos e não soltar balões; manter vias de evacuação desobstruídas.');
    add('5.3 Pessoas com doenças respiratórias, idosos, crianças e gestantes devem permanecer em ambientes fechados e climatizados, com hidratação reforçada.');
    add('5.4 Preparar abrigos climatizados, pontos de distribuição de água e fluxo de atendimento para síndromes respiratórias e hipertermia.');
    add('5.5 Definir ponto de encontro, rota de fuga e critério de retirada preventiva para núcleos sob ameaça direta, em coordenação com a COMPDEC.');
  } else {
    add('5.1 Divulgar a classificação de risco e as restrições de uso do fogo nos canais oficiais.');
    add('5.2 Orientar hidratação, redução de exposição ao sol e atenção a grupos vulneráveis.');
    add('5.3 Manter canais de denúncia e acionamento (193 / 199) amplamente divulgados.');
  }
  add('');
  add('6. LIMITAÇÕES, FONTES E RESSALVAS');
  add('6.1 Este boletim é apoio à decisão e não substitui a avaliação presencial do comandante do incidente, o Plano de Contingência municipal nem os protocolos estaduais.');
  add('6.2 A camada INPE/BDQueimadas representa focos de calor detectados por satélite nas últimas 48 h; não delimita perímetro de incêndio e pode apresentar falsos positivos, omissões e atraso de processamento.');
  add('6.3 O cone de dispersão é uma estimativa geométrica baseada no vento de superfície. Não representa perímetro de queima nem área de evacuação obrigatória.');
  add('6.4 O índice 30-30-30 é um indicador operacional preventivo. Não substitui o IUF/FMA oficial nem laudo técnico de vistoria.');
  if (ctx.simulation) {
    add('6.5 CENÁRIO SINTÉTICO: temperaturas, umidade, vento e focos foram gerados internamente para treinamento. Não há correspondência com a situação real.');
  } else {
    add('6.5 Dados meteorológicos sujeitos a erro de modelo e latência de atualização; confirmar condições locais antes de qualquer decisão crítica.');
  }
  add('');
  add('7. ENCAMINHAMENTO');
  add('7.1 Encaminhar ao comandante do GBM, à Coordenadoria Municipal de Proteção e Defesa Civil (COMPDEC) e à Sala de Situação estadual.');
  add('7.2 Reavaliar este parecer a cada nova sincronização meteorológica ou imediatamente se houver mudança de vento, aumento de rajada, queda de umidade ou detecção de novo foco.');
  add('7.3 Em emergência real, acionar CBM 193 e Defesa Civil 199. Não aguardar atualização automática do painel.');
  add('');
  add('Documento gerado automaticamente pelo módulo de análise preventiva CLIMAXBR.');
  add('Emitido em ' + ctx.localNowText + ' HL / ' + ctx.zuluNowText + 'Z.');
  add('--- FIM DO BOLETIM ---');

  var bulletinText = lines.join('\n');
  var dispatch = buildDispatch({
    reference: ctx.reference,
    current: c,
    risk: r,
    location: loc,
    nearest: nearest,
    hotspots: hotspots,
    downwindDirection: downwind,
    simulation: ctx.simulation
  });
  return { text: bulletinText, dispatch: dispatch, reference: ctx.reference };
}

function buildGenericBulletin(ctx) {
  const c = ctx.current
  const r = ctx.risk
  const loc = ctx.location || {}
  const summary = ctx.summary || {}
  const hotspots = ctx.hotspots || []
  const nearest = hotspots.length ? hotspots[0] : null
  const timezone = ctx.timezone || 'America/Campo_Grande'
  const offset = offsetLabel(ctx.utcOffsetSeconds)
  const label = labelFor(ctx.riskId, r)
  const lines = []
  const add = (value) => { lines.push(value === undefined ? '' : value) }

  if (ctx.simulation) {
    add('!!! CENÁRIO SIMULADO — TREINAMENTO E TESTE DE CADEIA DE COMANDO !!!')
    add('DADOS SINTÉTICOS. NÃO UTILIZAR PARA DESPACHO OPERACIONAL REAL.')
    add('')
  }

  add('BOLETIM PREVENTIVO E PLANO DE AÇÃO OPERACIONAL')
  add('CLIMAXBR — SALA DE SITUAÇÃO / SISTEMA DE COMANDO DE INCIDENTES (SCI)')
  add('')
  add('BOLETIM Nº: ' + ctx.reference)
  add('CLASSIFICAÇÃO: USO OPERACIONAL — DEFESA CIVIL / CORPO DE BOMBEIROS MILITAR')
  add('MUNICÍPIO / PONTO: ' + String(loc.name).toUpperCase() + (loc.uf ? '/' + loc.uf : '') + (loc.state ? ' — ' + loc.state : ''))
  add('COORDENADAS: ' + dms(loc.lat, 'lat') + ' ' + dms(loc.lon, 'lon') + '  (' + formatCoordinate(loc.lat) + ', ' + formatCoordinate(loc.lon) + ')')
  add('ÁREA DE VIGILÂNCIA: RAIO DE ' + MONITOR_RADIUS_KM + ' KM')
  add('EMISSÃO: ' + ctx.localNowText + ' HL (' + offset + ')  |  ' + ctx.zuluNowText + 'Z')
  add('FUSO DE REFERÊNCIA: ' + timezone)
  add('FONTE: ' + (ctx.simulation ? 'CENÁRIO SIMULADO INTERNO' : 'OPEN-METEO'))
  add('')
  add('FENÔMENO: ' + label)
  add('CLASSIFICAÇÃO DE RISCO: ' + r.meta.label + ' (ÍNDICE ' + formatNumber(r.score, 0) + '/100)')
  add('')
  add('1. SITUAÇÃO METEOROLÓGICA ATUAL')
  add('1.1 Temperatura do ar: ' + formatNumber(c.temp, 1) + ' °C (sensação térmica ' + formatNumber(c.apparent, 1) + ' °C).')
  add('1.2 Umidade relativa: ' + formatInteger(c.humidity) + '%. Precipitação acumulada recente: ' + formatNumber(c.precip, 1) + ' mm.')
  add('1.3 Vento: ' + formatInteger(c.wind) + ' km/h de ' + compass16(c.windDir) + ' (' + Math.round(c.windDir) + '°), com rajadas de ' + formatInteger(c.gust) + ' km/h.')
  add('1.4 Cobertura de nuvens: ' + formatInteger(c.cloud) + '%. Condição: ' + c.description + '.')
  add('1.5 Tendência de 72 h: máxima de ' + formatNumber(summary.maxTemp, 1) + ' °C; mínima de umidade relativa de ' + formatInteger(summary.minHumidity) + '%; rajada máxima de ' + formatInteger(summary.maxGust) + ' km/h.')
  add('1.6 Janela de pico (indicador adicional de queimadas, regra 30-30-30): ' + (summary.peakTime ? formatEmission(summary.peakTime) : '--') + ', com classificação de queimadas ' + (summary.peakRisk ? summary.peakRisk.meta.label : '--') + '.')
  add('')
  add('2. DIAGNÓSTICO E COMPORTAMENTO PREVISTO')
  if (Array.isArray(r.narrative)) r.narrative.forEach((line) => add(line))
  if (nearest) add('Foco de calor mais próximo: ' + formatDistance(nearest.distanceKm) + ' no setor ' + nearest.bearingLabel + '.')
  add('')
  add('3. INDICADORES E CLASSIFICAÇÃO DE RISCO')
  const criteria = r.criteria || {}
  const keys = Object.keys(criteria)
  keys.forEach((key, index) => {
    add('3.' + (index + 1) + ' ' + (CRITERIA_LABELS[key] || key) + ': ' + (criteria[key] ? 'ATENDIDO' : 'NÃO ATENDIDO') + '.')
  })
  add('3.' + (keys.length + 1) + ' Índice operacional calculado: ' + formatNumber(r.score, 0) + '/100. Classificação: ' + r.meta.label + '.')
  add('')
  add('4. AÇÕES PREVENTIVAS E DE PRONTIDÃO RECOMENDADAS')
  const actions = Array.isArray(r.actions) ? r.actions : []
  actions.forEach((action, index) => add('4.' + (index + 1) + ' ' + action))
  add('4.' + (actions.length + 1) + ' Registrar o nível de prontidão, horário de acionamento, recursos mobilizados e responsável em livro de ocorrência / Sala de Situação.')
  add('')
  add('5. COMUNICAÇÃO E PROTEÇÃO DA POPULAÇÃO')
  add('5.1 Divulgar a classificação de risco e as ações recomendadas nos canais oficiais da Defesa Civil e do Corpo de Bombeiros Militar.')
  add('5.2 Orientar a população a seguir as recomendações oficiais, a evitar áreas de risco e a proteger os grupos vulneráveis.')
  add('5.3 Manter canais de denúncia e acionamento (193 / 199) amplamente divulgados.')
  add('')
  add('6. LIMITAÇÕES, FONTES E RESSALVAS')
  add('6.1 Este boletim é apoio à decisão e não substitui a avaliação presencial do comandante do incidente, o Plano de Contingência municipal nem os protocolos estaduais.')
  add('6.2 Os dados meteorológicos provêm de modelo numérico e podem apresentar erro, latência de atualização e divergência em relação às condições locais observadas.')
  add('6.3 O índice operacional é um indicador preventivo de apoio ao planejamento; não substitui laudo técnico, vistoria em campo nem os protocolos oficiais de monitoramento.')
  add('6.4 As estimativas de janela de pico e tendência consideram apenas os dados disponíveis na última sincronização e devem ser reavaliadas a cada nova leitura.')
  if (ctx.simulation) {
    add('6.5 CENÁRIO SINTÉTICO: temperaturas, umidade, vento e demais variáveis foram geradas internamente para treinamento. Não há correspondência com a situação real.')
  } else {
    add('6.5 Dados meteorológicos sujeitos a erro de modelo e latência de atualização; confirmar condições locais antes de qualquer decisão crítica.')
  }
  add('')
  add('7. ENCAMINHAMENTO')
  add('7.1 Encaminhar ao comandante do GBM, à Coordenadoria Municipal de Proteção e Defesa Civil (COMPDEC) e à Sala de Situação estadual.')
  add('7.2 Reavaliar este parecer a cada nova sincronização meteorológica ou imediatamente se houver mudança significativa das condições observadas.')
  add('7.3 Em emergência real, acionar CBM 193 e Defesa Civil 199. Não aguardar atualização automática do painel.')
  add('')
  add('Documento gerado automaticamente pelo módulo de análise preventiva CLIMAXBR.')
  add('Emitido em ' + ctx.localNowText + ' HL / ' + ctx.zuluNowText + 'Z.')
  add('--- FIM DO BOLETIM ---')

  return {
    text: lines.join('\n'),
    dispatch: buildGenericDispatch({
      reference: ctx.reference,
      current: c,
      risk: r,
      riskId: ctx.riskId,
      location: loc,
      hotspots,
      downwindDirection: ctx.downwindDirection,
      simulation: ctx.simulation
    }),
    reference: ctx.reference
  }
}

export function buildBulletin(ctx) {
  if (!ctx || !ctx.current || !ctx.risk) {
    return {
      text: 'BOLETIM PREVENTIVO E PLANO DE AÇÃO OPERACIONAL\nCLIMAXBR — SALA DE SITUAÇÃO\n\nAGUARDANDO TELEMETRIA METEOROLÓGICA\n\nNão há dados válidos para emitir parecer. Verifique a conexão com a API Open-Meteo, aguarde a sincronização ou ative o cenário crítico simulado para treinamento.\n\nEm emergência real, acione imediatamente o CBM (193) e a Defesa Civil (199).',
      dispatch: '*** CLIMAXBR ***\nSEM TELEMETRIA VÁLIDA. VERIFICAR CONEXÃO E SINCronizar ANTES DE QUALQUER DESPACHO.',
      reference: ctx ? ctx.reference : undefined
    }
  }
  const riskId = ctx.riskId || ctx.risk.id
  return riskId === 'fire' ? buildFireBulletin(ctx) : buildGenericBulletin(ctx)
}
