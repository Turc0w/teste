// =====================================================
// COMÉRCIO MEDIEVAL — game.js (v2.5 — Vilarejo Base)
// =====================================================

const canvas = document.getElementById('mapa');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedURL = params.get('seed');
const SEED = seedURL ? parseInt(seedURL, 10) : Math.floor(Math.random() * 1000000);

window.novoMapa = () => {
  const novaSeed = Math.floor(Math.random() * 1000000);
  window.location.replace(window.location.pathname + '?seed=' + novaSeed);
};

const MERCADORIAS = {
  trigo:      { nome: '🌾 Trigo',      peso: 1, precoBase: 2 },
  tecido:     { nome: '🧵 Tecido',     peso: 1, precoBase: 4 },
  especiaria: { nome: '🌶️ Especiaria', peso: 1, precoBase: 10 },
};

const MERCADO = {
  estoqueBase: 50, estoqueMax: 100, fatorMin: 0.2, fatorMax: 5.0, spreadVenda: 0.8, reposicaoPorDia: 0.2,
};

const ENERGIA = {
  max: 100, custoEstrada: 1, custoGrama: 3, custoDescanso: 10, ganhoDescanso: 25, ganhoAcampamento: 25,
};

const GRID = { tileW: 40, tileH: 20, offsetX: canvas.width / 2, offsetY: 40 };
const TILE = { GRAMA: 0, ROCHA: 1, RIO: 2, ESTRADA: 3, PONTE: 4 };
const terreno = {};

// ===== GERAÇÃO =====
function hash(i, j, sal = 0) {
  let h = (i * 73856093) ^ (j * 19349663) ^ (sal * 83492791) ^ SEED;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

function pixelParaGrid(px, py) {
  const dx = px - GRID.offsetX, dy = py - GRID.offsetY;
  const i = Math.round((dx / (GRID.tileW / 2) + dy / (GRID.tileH / 2)) / 2);
  const j = Math.round((dy / (GRID.tileH / 2) - dx / (GRID.tileW / 2)) / 2);
  return { i, j };
}

function gerarRios() {
  const numRios = 1 + Math.floor(hash(0, 0, 50) * 3);
  const rios = [];
  for (let k = 0; k < numRios; k++) {
    const offset = -20 + hash(0, 0, 100 + k) * 40;
    const amp = 3 + hash(0, 0, 110 + k) * 8;
    const freq = 0.2 + hash(0, 0, 120 + k) * 0.4;
    const inc = -0.2 + hash(0, 0, 130 + k) * 0.5;
    rios.push((i) => Math.round(offset + amp * Math.sin(i * freq + k * 1.5) + i * inc));
  }
  return rios;
}

function marcarEstrada(i, j) {
  if (!terreno[i] || terreno[i][j] === undefined) return;
  const atual = terreno[i][j];
  if (atual === TILE.RIO) terreno[i][j] = TILE.PONTE;
  else terreno[i][j] = TILE.ESTRADA;
}

function criarEstrada(pA, pB) {
  const passos = 180;
  const wobAmpX = 3 + hash(pA.x, pA.y, 150) * 7;
  const wobAmpY = 3 + hash(pA.x, pA.y, 151) * 6;
  const freq = 2 + hash(pA.x, pA.y, 152) * 4;
  for (let t = 0; t <= passos; t++) {
    const k = t / passos;
    const px = pA.x + (pB.x - pA.x) * k + Math.sin(k * Math.PI * freq) * wobAmpX;
    const py = pA.y + (pB.y - pA.y) * k + Math.cos(k * Math.PI * (freq - 1)) * wobAmpY;
    const { i, j } = pixelParaGrid(px, py);
    marcarEstrada(i, j); marcarEstrada(i + 1, j);
  }
}

function gerarTerreno() {
  const I_MIN = -30, I_MAX = 60, J_MIN = -30, J_MAX = 60;
  for (let i = I_MIN; i <= I_MAX; i++) {
    terreno[i] = {};
    for (let j = J_MIN; j <= J_MAX; j++) terreno[i][j] = TILE.GRAMA;
  }
  const rios = gerarRios();
  for (let i = I_MIN; i <= I_MAX; i++) {
    for (const rio of rios) {
      const jCentro = rio(i);
      for (let d = -3; d <= 4; d++) {
        const j = jCentro + d;
        if (terreno[i] && terreno[i][j] !== undefined) terreno[i][j] = TILE.RIO;
      }
    }
  }
  const densidade = 0.90 + hash(0, 0, 60) * 0.08;
  for (let i = I_MIN; i <= I_MAX; i++) {
    for (let j = J_MIN; j <= J_MAX; j++) {
      if (terreno[i][j] !== TILE.GRAMA) continue;
      if (hash(i, j, 7) > densidade) {
        const tam = 1 + Math.floor(hash(i, j, 11) * 4);
        for (let k = 0; k < tam; k++) {
          const di = Math.floor(hash(i, j, 20 + k) * 3) - 1;
          const dj = Math.floor(hash(i, j, 30 + k) * 3) - 1;
          const ni = i + di, nj = j + dj;
          if (terreno[ni] && terreno[ni][nj] === TILE.GRAMA) terreno[ni][nj] = TILE.ROCHA;
        }
      }
    }
  }
}

function gerarEstradas() {
  const pontos = estado.cidades.map(c => ({ x: c.x, y: c.y }));
  for (let a = 0; a < pontos.length; a++) {
    for (let b = a + 1; b < pontos.length; b++) criarEstrada(pontos[a], pontos[b]);
  }
}

function limparAreasIniciais() {
  const pontosLivres = [...estado.cidades.map(c => pixelParaGrid(c.x, c.y)), pixelParaGrid(estado.caravana.x, estado.caravana.y), pixelParaGrid(estado.base.x, estado.base.y)];
  for (const p of pontosLivres) {
    for (let di = -4; di <= 4; di++) {
      for (let dj = -4; dj <= 4; dj++) {
        const i = p.i + di, j = p.j + dj;
        if (terreno[i] && terreno[i][j] !== undefined) {
          if (terreno[i][j] === TILE.ROCHA || terreno[i][j] === TILE.RIO) terreno[i][j] = TILE.GRAMA;
        }
      }
    }
  }
}

function tipoTileEm(px, py) {
  const { i, j } = pixelParaGrid(px, py);
  return terreno[i]?.[j] ?? TILE.GRAMA;
}

function tileBloqueado(t) { return t === TILE.ROCHA || t === TILE.RIO; }
function custoEnergiaTile(t) {
  if (t === TILE.ESTRADA || t === TILE.PONTE) return ENERGIA.custoEstrada;
  if (t === TILE.GRAMA) return ENERGIA.custoGrama;
  return Infinity;
}
function posicaoBloqueada(px, py) { return tileBloqueado(tipoTileEm(px, py)); }

// ===== ESTADO =====
const estado = {
  ouro: 100, cargaMax: 20, energia: ENERGIA.max, dia: 1,
  caravana: { x: 400, y: 250, velocidade: 2.5, direcao: 1, bloqueada: false, distanciaAcumulada: 0 },
  cidades: [], base: null, inventario: {}, cidadeAtual: null, teclas: {}, modalAberto: false, avisoEnergiaMostrado: false, particulas: [],
  distanciaPerigo: 0,
};

const TIPOS_CIDADE = ['vila', 'porto', 'feira', 'castelo'];
function criarCidade(nome, x, y, cor, tipo) {
  const mercado = {};
  for (const id of Object.keys(MERCADORIAS)) mercado[id] = { estoque: MERCADO.estoqueBase };
  return { nome, x, y, cor, tipo, mercado };
}

const posZonas = [{x: 0.15, y: 0.2}, {x: 0.8, y: 0.2}, {x: 0.5, y: 0.8}, {x: 0.2, y: 0.8}, {x: 0.8, y: 0.7}];
posZonas.sort(() => hash(0, 0, 200) - 0.5);

for(let k=0; k<3; k++){
    const zona = posZonas[k];
    const x = zona.x * canvas.width + (hash(0,0,210+k)-0.5)*100;
    const y = zona.y * canvas.height + (hash(0,0,220+k)-0.5)*100;
    const tipo = TIPOS_CIDADE[Math.floor(hash(0,0,230+k)*TIPOS_CIDADE.length)];
    const cores = { vila: '#d97706', porto: '#0891b2', feira: '#b91c1c', castelo: '#7c3aed' };
    estado.cidades.push(criarCidade(['Vilarejo do Norte', 'Porto Sul', 'Feira Central'][k], x, y, cores[tipo], tipo));
}

// Criação do Vilarejo Base (na 4ª zona)
const baseZona = posZonas[3];
estado.base = {
  nome: 'Vilarejo Base', x: baseZona.x * canvas.width + (hash(0,0,300)-0.5)*100, y: baseZona.y * canvas.height + (hash(0,0,301)-0.5)*100,
  cor: '#4b5563', tipo: 'base'
};

function aplicarPerfilCidades() {
  for(const c of estado.cidades) {
    if (c.tipo === 'vila') { c.mercado.trigo.estoque = 100; c.mercado.especiaria.estoque = 15; }
    else if (c.tipo === 'porto') { c.mercado.tecido.estoque = 100; c.mercado.trigo.estoque = 20; }
    else if (c.tipo === 'feira') { c.mercado.especiaria.estoque = 30; }
    else { c.mercado.especiaria.estoque = 80; c.mercado.trigo.estoque = 30; }
  }
}
aplicarPerfilCidades();

gerarTerreno();
gerarEstradas();
limparAreasIniciais();

// ===== EVENTOS =====
const ouvintes = {};
function ao(evento, cb) { (ouvintes[evento] ??= []).push(cb); }
function emitir(evento, dados) { (ouvintes[evento] ?? []).forEach(cb => cb(dados)); }

function precoCompra(cidade, id) {
  const base = MERCADORIAS[id].precoBase, est = Math.max(1, cidade.mercado[id].estoque);
  let f = Math.max(MERCADO.fatorMin, Math.min(MERCADO.fatorMax, MERCADO.estoqueBase / est));
  return Math.max(1, Math.round(base * f));
}
function precoVenda(cidade, id) { return Math.max(1, Math.floor(precoCompra(cidade, id) * MERCADO.spreadVenda)); }

// ===== LÓGICA DE COMBATE =====
window.resolverCombate = (acao) => {
  const elAviso = document.getElementById('combate-aviso');
  elAviso.innerHTML = "Processando...";
  
  setTimeout(() => {
    let texto = "";
    if (acao === 'subornar') {
      const custo = 15 + Math.floor(Math.random() * 15);
      estado.ouro = Math.max(0, estado.ouro - custo);
      texto = `Você pagou ${custo} 💰. Eles te deixaram passar.`;
    } else if (acao === 'lutar') {
      const chance = 0.6;
      if (Math.random() < chance) {
        const loot = 20 + Math.floor(Math.random() * 30);
        estado.ouro += loot;
        texto = `Você venceu a luta! Saqueou ${loot} 💰 dos bandidos.`;
      } else {
        const perda = Math.min(estado.ouro, 10 + Math.floor(Math.random() * 20));
        estado.ouro -= perda;
        estado.energia = Math.max(0, estado.energia - 20);
        texto = `Você perdeu a luta e levou uma surra. Perdeu ${perda} 💰 e 20 ⚡.`;
      }
    } else if (acao === 'fugir') {
      const chance = 0.7;
      if (Math.random() < chance) {
        estado.energia = Math.max(0, estado.energia - 20);
        texto = `Você conseguiu fugir na correria, mas gastou 20 ⚡.`;
      } else {
        const perdaItens = [];
        for (const [id, item] of Object.entries(estado.inventario)) {
            if (item.qtd > 0) {
                const qtdPerdida = Math.ceil(item.qtd * 0.2);
                item.qtd -= qtdPerdida;
                if (item.qtd <= 0) delete estado.inventario[id];
                perdaItens.push(`${qtdPerdida}x ${MERCADORIAS[id].nome}`);
            }
        }
        texto = perdaItens.length > 0 ? `Você falhou em fugir! Eles levaram: ${perdaItens.join(', ')}.` : `Você falhou em fugir, mas não tinha nada para levar.`;
      }
    }
    
    elAviso.innerHTML = texto;
    atualizarHud(); renderizarInventario(); if (estado.cidadeAtual) renderizarMercado(estado.cidadeAtual);
    
    setTimeout(() => {
      document.getElementById('modal-combate').classList.add('hidden');
      estado.modalAberto = false; estado.teclas = {}; estado.distanciaPerigo = 0; window.focus();
    }, 3000);
  }, 1000);
};

function tentarIniciarCombate() {
  if (estado.modalAberto) return;
  estado.modalAberto = true; estado.teclas = {};
  document.getElementById('combate-aviso').innerHTML = "";
  document.getElementById('modal-combate').classList.remove('hidden');
}

// ===== EVENTOS DE ACAMPAMENTO =====
const EVENTOS_ACAMPAMENTO = [
  { id: 'noite', titulo: '🌧️ Noite horrível', descricao: 'Quase não descansou.', aplicar() { return { ganhoEnergia: 20, efeitos: ['+20 ⚡'] }; } },
  { id: 'bandidos', titulo: '🗡️ Bandidos', descricao: 'Levaram seu dinheiro.', aplicar(e) { const r = Math.min(10, e.ouro); e.ouro -= r; return { ganhoEnergia: 25, efeitos: [`-${r} 💰`, '+25 ⚡'] }; } },
  { id: 'lobos', titulo: '🐺 Lobos', descricao: 'Comeram seus estoques.', aplicar(e) { const ef = []; for (const [id, it] of Object.entries(e.inventario)) { const p = Math.ceil(it.qtd * 0.1); it.qtd -= p; if (it.qtd <= 0) delete e.inventario[id]; ef.push(`-${p} ${MERCADORIAS[id].nome}`); } ef.push('+25 ⚡'); return { ganhoEnergia: 25, efeitos: ef }; } }
];

function executarEventoAcampamento() {
  const ev = EVENTOS_ACAMPAMENTO[Math.floor(Math.random() * EVENTOS_ACAMPAMENTO.length)];
  const res = ev.aplicar(estado);
  estado.energia = Math.min(ENERGIA.max, estado.energia + res.ganhoEnergia);
  atualizarHud(); renderizarInventario(); if (estado.cidadeAtual) renderizarMercado(estado.cidadeAtual);
  document.getElementById('modal-titulo').textContent = ev.titulo;
  document.getElementById('modal-descricao').textContent = ev.descricao;
  document.getElementById('modal-efeitos').innerHTML = res.efeitos.map(e => `<li>• ${e}</li>`).join('');
  document.getElementById('modal-evento').classList.remove('hidden');
  estado.modalAberto = true;
}

window.fecharModal = () => {
  estado.modalAberto = false; estado.teclas = {};
  document.getElementById('modal-evento').classList.add('hidden');
  window.focus();
};

// ===== ARTE =====
function ajustarLuz(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 0xff) + d));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + d));
  const b = Math.max(0, Math.min(255, (n & 0xff) + d));
  return `rgb(${r},${g},${b})`;
}

function criarFumaca(x, y) { estado.particulas.push({ tipo: 'fumaca', x: x + (Math.random() - 0.5) * 4, y, vy: -0.4 - Math.random() * 0.3, vx: (Math.random() - 0.5) * 0.2, vida: 1.0, tamanho: 4 + Math.random() * 3 }); }
function criarPoeira(x, y) { estado.particulas.push({ tipo: 'poeira', x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 3, vy: -0.1 - Math.random() * 0.2, vx: (Math.random() - 0.5) * 0.4, vida: 0.6, tamanho: 2 + Math.random() * 2 }); }
function atualizarParticulas(dt) {
  for (let i = estado.particulas.length - 1; i >= 0; i--) {
    const p = estado.particulas[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= 0.012 * dt;
    if (p.vida <= 0) estado.particulas.splice(i, 1);
  }
}
function desenharParticulas() {
  for (const p of estado.particulas) {
    const alpha = Math.max(0, p.vida);
    if (p.tipo === 'fumaca') { ctx.fillStyle = `rgba(180,180,180,${alpha * 0.5})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.tamanho * (2 - p.vida), 0, Math.PI * 2); ctx.fill(); }
    else if (p.tipo === 'poeira') { ctx.fillStyle = `rgba(180,150,110,${alpha * 0.6})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.tamanho, 0, Math.PI * 2); ctx.fill(); }
  }
}

function desenharFundo() {
  const W = canvas.width, H = canvas.height;
  const grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#3d5a3d'); grad.addColorStop(0.5, '#2f4a2f'); grad.addColorStop(1, '#1e3a1e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  const { tileW, tileH, offsetX, offsetY } = GRID;
  const t = Date.now() / 1000;

  for (let i = -30; i <= 60; i++) {
    for (let j = -30; j <= 60; j++) {
      const cx = offsetX + (i - j) * (tileW / 2), cy = offsetY + (i + j) * (tileH / 2);
      if (cx < -tileW || cx > W + tileW || cy < -tileH || cy > H + tileH) continue;
      const tipo = terreno[i][j];
      let cor;
      if (tipo === TILE.RIO) { const g2 = ctx.createLinearGradient(cx, cy - tileH / 2, cx, cy + tileH / 2); g2.addColorStop(0, '#25608a'); g2.addColorStop(1, '#1a4560'); cor = g2; }
      else if (tipo === TILE.PONTE) cor = '#c9955a';
      else if (tipo === TILE.ESTRADA) cor = hash(i, j, 50) > 0.5 ? '#b39878' : '#a89070';
      else if (tipo === TILE.ROCHA) cor = '#6a6255';
      else { const v = hash(i, j, 3); cor = v > 0.9 ? '#3f6440' : v > 0.7 ? '#3a5e3a' : v > 0.4 ? '#355a36' : v > 0.2 ? '#2f5230' : '#2b4d2c'; }

      ctx.fillStyle = cor;
      ctx.beginPath(); ctx.moveTo(cx, cy - tileH / 2); ctx.lineTo(cx + tileW / 2, cy); ctx.lineTo(cx, cy + tileH / 2); ctx.lineTo(cx - tileW / 2, cy); ctx.closePath(); ctx.fill();

      let corBorda = 'rgba(0,0,0,0.08)';
      if (tipo === TILE.RIO) corBorda = 'rgba(100, 180, 220, 0.2)';
      else if (tipo === TILE.PONTE) corBorda = 'rgba(60, 25, 5, 0.7)';
      else if (tipo === TILE.ESTRADA) corBorda = 'rgba(80, 60, 30, 0.25)';
      else if (tipo === TILE.ROCHA) corBorda = 'rgba(0,0,0,0.3)';
      ctx.strokeStyle = corBorda; ctx.lineWidth = tipo === TILE.PONTE ? 1.5 : 1; ctx.stroke();

      if (tipo === TILE.RIO) desenharAgua(cx, cy, tileW, tileH, i, j, t);
      else if (tipo === TILE.ROCHA) desenharRocha(cx, cy, i, j);
      else if (tipo === TILE.PONTE) desenharPonte(cx, cy, tileW, tileH);
      else if (tipo === TILE.ESTRADA) desenharEstrada(cx, cy, i, j);
      else if (tipo === TILE.GRAMA) desenharGrama(cx, cy, i, j);
    }
  }
}

function desenharAgua(cx, cy, tileW, tileH, i, j, t) {
  const onda1 = Math.sin(t * 1.5 + i * 0.8 + j * 0.6) * 1.2;
  const onda2 = Math.sin(t * 2.2 + i * 0.5 - j * 0.7) * 0.8;
  ctx.strokeStyle = 'rgba(160, 220, 255, 0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - 8, cy + onda1); ctx.quadraticCurveTo(cx - 3, cy + onda1 - 2, cx + 2, cy + onda1); ctx.quadraticCurveTo(cx + 5, cy + onda1 + 2, cx + 8, cy + onda1); ctx.stroke();
  if (hash(i, j, 99) > 0.7) { const brilho = 0.5 + 0.5 * Math.sin(t * 3 + i + j); ctx.fillStyle = `rgba(255, 255, 220, ${brilho * 0.4})`; ctx.beginPath(); ctx.arc(cx + onda2 * 3, cy + onda2, 1.2, 0, Math.PI * 2); ctx.fill(); }
}
function desenharRocha(cx, cy, i, j) {
  desenharBloco(cx, cy + 3, 7, 4, 5, '#6b6357'); desenharBloco(cx - 4, cy, 5, 3, 4, '#7a7267');
  if (hash(i, j, 88) > 0.5) desenharBloco(cx + 5, cy + 1, 3, 2, 3, '#5e574c');
  ctx.fillStyle = 'rgba(90, 120, 60, 0.3)'; ctx.beginPath(); ctx.ellipse(cx, cy - 2, 3, 1.5, 0, 0, Math.PI * 2); ctx.fill();
}
function desenharPonte(cx, cy, tileW, tileH) {
  ctx.strokeStyle = 'rgba(40, 20, 5, 0.7)'; ctx.lineWidth = 1.2;
  for (let k = -12; k <= 12; k += 5) { ctx.beginPath(); ctx.moveTo(cx + k, cy - tileH / 3); ctx.lineTo(cx + k, cy + tileH / 3); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(40, 20, 5, 0.6)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(cx - tileW / 2, cy - tileH / 6); ctx.lineTo(cx, cy - tileH / 2 + tileH / 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - tileW / 2, cy + tileH / 6); ctx.lineTo(cx, cy + tileH / 2 - tileH / 6); ctx.stroke();
  ctx.fillStyle = 'rgba(60, 30, 10, 0.5)'; ctx.fillRect(cx - 1, cy - 3, 2, 6);
}
function desenharEstrada(cx, cy, i, j) {
  if (hash(i, j, 42) > 0.5) { ctx.fillStyle = 'rgba(80, 60, 30, 0.4)'; ctx.beginPath(); ctx.arc(cx + (hash(i, j, 43) - 0.5) * 12, cy + (hash(i, j, 44) - 0.5) * 6, 1.2, 0, Math.PI * 2); ctx.fill(); }
  if (hash(i, j, 45) > 0.7) { ctx.fillStyle = 'rgba(120, 90, 50, 0.3)'; ctx.beginPath(); ctx.arc(cx + (hash(i, j, 46) - 0.5) * 14, cy + (hash(i, j, 47) - 0.5) * 7, 0.8, 0, Math.PI * 2); ctx.fill(); }
}
function desenharGrama(cx, cy, i, j) {
  const numTufos = hash(i, j, 60) > 0.5 ? 2 : 1;
  for (let k = 0; k < numTufos; k++) {
    const h1 = hash(i, j, 61 + k), h2 = hash(i, j, 71 + k), tx = cx + (h1 - 0.5) * 16, ty = cy + (h2 - 0.5) * 8;
    ctx.strokeStyle = 'rgba(60, 100, 50, 0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 1, ty - 2); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 3); ctx.moveTo(tx, ty); ctx.lineTo(tx + 1, ty - 2); ctx.stroke();
  }
  if (hash(i, j, 80) > 0.92) { const fx = cx + (hash(i, j, 81) - 0.5) * 16, fy = cy + (hash(i, j, 82) - 0.5) * 8; ctx.fillStyle = hash(i, j, 83) > 0.5 ? '#fbbf24' : '#f472b6'; ctx.beginPath(); ctx.arc(fx, fy, 1.2, 0, Math.PI * 2); ctx.fill(); }
}

function desenharBloco(x, y, w, d, h, cor, opcoes = {}) {
  const { telhado = null, sombra = false } = opcoes;
  if (sombra) { ctx.save(); ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4; }
  const bx0 = x - w, by0 = y, bx1 = x, by1 = y + d, bx2 = x + w, by2 = y, bx3 = x, by3 = y - d;
  const tx0 = bx0, ty0 = by0 - h, tx1 = bx1, ty1 = by1 - h, tx2 = bx2, ty2 = by2 - h, tx3 = bx3, ty3 = by3 - h;
  ctx.fillStyle = ajustarLuz(cor, -40); ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.lineTo(tx1, ty1); ctx.lineTo(tx0, ty0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ajustarLuz(cor, -10); ctx.beginPath(); ctx.moveTo(bx1, by1); ctx.lineTo(bx2, by2); ctx.lineTo(tx2, ty2); ctx.lineTo(tx1, ty1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ajustarLuz(cor, 30); ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.lineTo(tx3, ty3); ctx.closePath(); ctx.fill();
  if (sombra) ctx.restore();
  if (telhado) {
    const picoX = x, picoY = y - h - d * 0.9;
    ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(tx1, ty1); ctx.lineTo(picoX, picoY); ctx.closePath(); ctx.fillStyle = ajustarLuz(telhado, -30); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.lineTo(picoX, picoY); ctx.closePath(); ctx.fillStyle = ajustarLuz(telhado, 10); ctx.fill();
    ctx.strokeStyle = ajustarLuz(telhado, -50); ctx.lineWidth = 0.8;
    for (let k = 0.2; k < 0.9; k += 0.2) {
      const lx1 = tx0 + (picoX - tx0) * k, ly1 = ty0 + (picoY - ty0) * k, lx2 = tx1 + (picoX - tx1) * k, ly2 = ty1 + (picoY - ty1) * k;
      ctx.beginPath(); ctx.moveTo(lx1, ly1); ctx.lineTo(lx2, ly2); ctx.stroke();
    }
  }
}

function desenharCidade(cidade) {
  const { x, y, cor, tipo } = cidade;
  ctx.save(); ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'; ctx.shadowBlur = 15; ctx.shadowOffsetY = 6; ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 22, 58, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  if (tipo === 'base') {
    desenharBloco(x, y, 40, 20, 40, cor, { telhado: '#1e3a5f', sombra: true });
    desenharBloco(x - 30, y - 6, 16, 10, 30, ajustarLuz(cor, -10), { telhado: '#1e3a5f', sombra: true });
    desenharBloco(x + 30, y - 6, 16, 10, 30, ajustarLuz(cor, -10), { telhado: '#1e3a5f', sombra: true });
    const flagX = x; const flagY = y - 40 - 20 * 0.9 - 4;
    ctx.strokeStyle = '#3f2a15'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(flagX, flagY); ctx.lineTo(flagX, flagY - 25); ctx.stroke();
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.moveTo(flagX, flagY - 25); ctx.lineTo(flagX + 18, flagY - 20); ctx.lineTo(flagX, flagY - 15); ctx.closePath(); ctx.fill();
  } else if (tipo === 'vila') {
    desenharBloco(x, y, 30, 16, 32, cor, { telhado: '#b8860b', sombra: true });
    desenharBloco(x - 26, y - 8, 18, 10, 22, ajustarLuz(cor, -15), { telhado: '#a67c00', sombra: true });
    desenharBloco(x + 22, y - 6, 14, 9, 20, ajustarLuz(cor, -25), { telhado: '#8b6914', sombra: true });
    desenharChamine(x + 6, y - 30, 3, 8);
  } else if (tipo === 'porto') {
    desenharBloco(x, y, 42, 18, 28, cor, { telhado: '#1e3a5f', sombra: true });
    desenharBloco(x - 30, y - 4, 16, 10, 24, ajustarLuz(cor, -20), { telhado: '#1e3a5f', sombra: true });
    desenharBloco(x + 28, y - 6, 8, 6, 50, ajustarLuz(cor, -10), { telhado: '#dc2626', sombra: true });
    ctx.fillStyle = 'rgba(255, 230, 100, 0.7)'; ctx.beginPath(); ctx.arc(x + 28, y - 6 - 50 - 8 * 0.9 - 4, 3, 0, Math.PI * 2); ctx.fill();
    desenharChamine(x + 10, y - 28, 4, 10);
  } else if (tipo === 'feira') {
    desenharBloco(x, y, 36, 18, 40, cor, { telhado: '#7f1d1d', sombra: true });
    desenharBloco(x - 26, y - 8, 18, 10, 24, ajustarLuz(cor, -15), { telhado: '#7f1d1d', sombra: true });
    desenharBloco(x + 24, y - 6, 12, 8, 18, ajustarLuz(cor, -20), { telhado: '#7f1d1d', sombra: true });
    ctx.fillStyle = 'rgba(255, 220, 100, 0.7)'; for (let k = 0; k < 3; k++) ctx.fillRect(x - 10 + k * 10, y - 10 + (k % 2) * 4, 2, 3);
    desenharChamine(x + 8, y - 38, 4, 12);
  } else {
    desenharBloco(x, y, 44, 20, 46, cor, { telhado: '#4c1d95', sombra: true });
    desenharBloco(x - 32, y - 6, 16, 10, 32, ajustarLuz(cor, -15), { telhado: '#4c1d95', sombra: true });
    desenharBloco(x + 30, y - 6, 14, 10, 36, ajustarLuz(cor, -20), { telhado: '#4c1d95', sombra: true });
    for (let k = -16; k <= 16; k += 8) desenharBloco(x + k, y - 46, 3, 3, 4, ajustarLuz(cor, -10));
    desenharChamine(x + 15, y - 50, 4, 14);
  }

  const flagX = x + 22, flagY = y - 50;
  ctx.strokeStyle = '#3f2a15'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(flagX, flagY); ctx.lineTo(flagX, flagY - 22); ctx.stroke();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(flagX, flagY - 22); ctx.lineTo(flagX + 16, flagY - 17); ctx.lineTo(flagX, flagY - 12); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 3;
  ctx.strokeText(cidade.nome, x, y + 46); ctx.fillText(cidade.nome, x, y + 46);
}

function desenharChamine(x, y, w, h) {
  desenharBloco(x, y, w, w * 0.6, h, '#5c4033'); if (Math.random() < 0.15) criarFumaca(x, y - h - 4);
}

function desenharCaravana() {
  const { x, y, direcao, bloqueada } = estado.caravana;
  const andando = (estado.teclas.w || estado.teclas.a || estado.teclas.s || estado.teclas.d);

  ctx.save(); ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4; ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 8, 22, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  if (andando && Math.random() < 0.3) criarPoeira(x - direcao * 15, y + 4);

  ctx.save(); ctx.translate(x, y); ctx.scale(direcao, 1);
  const bob = andando ? Math.sin(Date.now() / 120) * 1.5 : 0; ctx.translate(0, bob);

  desenharBloco(0, 0, 14, 8, 10, '#8b5a2b');
  ctx.strokeStyle = 'rgba(60, 35, 15, 0.5)'; ctx.lineWidth = 0.8; for (let k = -10; k <= 10; k += 4) { ctx.beginPath(); ctx.moveTo(k, -8); ctx.lineTo(k, -1); ctx.stroke(); }

  ctx.fillStyle = '#e8d5b0'; ctx.beginPath(); ctx.moveTo(-12, -12); ctx.quadraticCurveTo(0, -26, 12, -12); ctx.lineTo(12, -8); ctx.lineTo(-12, -8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140, 120, 80, 0.6)'; ctx.lineWidth = 0.8; for (let k = -8; k <= 8; k += 4) { ctx.beginPath(); ctx.moveTo(k, -10); ctx.lineTo(k, -8); ctx.stroke(); }

  ctx.fillStyle = '#3f2a15'; ctx.beginPath(); ctx.arc(-6, 4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6b4a25'; ctx.lineWidth = 0.8; for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 4) { const rx = -6 + Math.cos(ang) * 4, ry = 4 + Math.sin(ang) * 4; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(rx, ry); ctx.stroke(); }
  ctx.fillStyle = '#2a1a08'; ctx.beginPath(); ctx.arc(-6, 4, 1.5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#a0826b'; ctx.fillRect(10, -6, 12, 6); ctx.fillRect(20, -10, 6, 6);
  const pernaOffset = andando ? Math.sin(Date.now() / 100) * 2 : 0;
  ctx.fillStyle = '#8b6b5a'; ctx.fillRect(11, 0, 2, 5 + pernaOffset); ctx.fillRect(18, 0, 2, 5 - pernaOffset);

  ctx.restore();

  if (bloqueada) {
    const t = Date.now() / 300, alpha = 0.5 + 0.5 * Math.sin(t);
    ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🚫', x, y - 30);
  }
}

function desenhar() {
  desenharFundo();
  desenharCidade(estado.base);
  const cidadesOrdenadas = [...estado.cidades].sort((a, b) => a.y - b.y);
  for (const c of cidadesOrdenadas) desenharCidade(c);
  desenharCaravana();
  desenharParticulas();
}

// ===== HUD E UI =====
function calcularCarga() {
  let total = 0; for (const [id, item] of Object.entries(estado.inventario)) total += item.qtd * MERCADORIAS[id].peso; return total;
}

function atualizarHud() {
  document.getElementById('ouro').textContent = estado.ouro;
  document.getElementById('carga').textContent = calcularCarga();
  document.getElementById('cargaMax').textContent = estado.cargaMax;
  document.getElementById('energia').textContent = estado.energia;
  document.getElementById('dia').textContent = estado.dia;
}

function renderizarInventario() {
  const el = document.getElementById('inventario');
  const entradas = Object.entries(estado.inventario).filter(([, item]) => item.qtd > 0);
  if (entradas.length === 0) { el.innerHTML = `<h3 class="text-sm font-bold text-amber-300 mb-2">🎒 Inventário</h3><p class="text-xs text-stone-500 italic">Vazio. Compre mercadorias nas cidades.</p>`; return; }
  let linhas = '';
  for (const [id, item] of entradas) {
    const custoMedio = item.custoTotal / item.qtd;
    linhas += `<tr class="hover:bg-stone-700/30"><td class="px-2 py-1.5 border-b border-stone-700/50">${MERCADORIAS[id].nome}</td><td class="px-2 py-1.5 border-b border-stone-700/50 text-center text-amber-200">${item.qtd}</td><td class="px-2 py-1.5 border-b border-stone-700/50 text-right text-stone-400">${custoMedio.toFixed(1)} 💰</td></tr>`;
  }
  el.innerHTML = `<h3 class="text-sm font-bold text-amber-300 mb-2">🎒 Inventário</h3><table class="w-full text-xs"><thead><tr><th class="text-left px-2 pb-1 text-stone-400 font-normal">Item</th><th class="text-center px-2 pb-1 text-stone-400 font-normal">Qtd</th><th class="text-right px-2 pb-1 text-stone-400 font-normal">Custo médio</th></tr></thead><tbody>${linhas}</tbody></table>`;
}

function renderizarMercadoVazio() {
  const el = document.getElementById('mercado');
  el.innerHTML = `
    <h3 class="text-lg font-bold text-amber-300 mb-3">🏪 Mercado</h3>
    <p class="text-sm text-stone-400 italic mb-3">Aproxime-se de uma cidade para negociar.</p>
    <button onclick="acampar()" class="w-full bg-indigo-700 hover:bg-indigo-600 text-white text-sm py-2 rounded transition mb-4">🏕️ Acampar (ganha energia, mas algo pode acontecer…)</button>
    <div class="border-t border-stone-700 pt-3 text-xs text-stone-400 space-y-1">
      <p>🎮 Use <b class="text-amber-300">WASD</b> para mover</p>
      <p>🛤️ Andar em <b class="text-amber-300">estrada</b>: −${ENERGIA.custoEstrada} ⚡/tile</p>
      <p>🌿 Andar em <b class="text-emerald-300">grama</b>: −${ENERGIA.custoGrama} ⚡/tile</p>
      <p>🚫 Rocha ou rio: bloqueado</p>
    </div>`;
}

function renderizarMercado(cidade) {
  const el = document.getElementById('mercado');
  
  if (cidade && cidade.tipo === 'base') {
    el.innerHTML = `
      <h3 class="text-lg font-bold text-amber-300 mb-1">🏠 ${cidade.nome}</h3>
      <p class="text-xs text-stone-500 mb-3">Seu lar seguro. Aqui você pode descansar e planejar.</p>
      <div class="border-t border-stone-700 pt-3 mb-3">
        <p class="text-xs text-stone-400 mb-2">🛏️ Descanso gratuito:</p>
        <button onclick="descansarBase()" class="w-full bg-emerald-700 hover:bg-emerald-600 text-white text-sm py-2 rounded transition">
          Dormir na Base (restaura 100% ⚡)
        </button>
      </div>
      <div class="border-t border-stone-700 pt-3">
        <p class="text-xs text-stone-400 mb-2">🛠️ Oficina (Em breve):</p>
        <button class="w-full bg-stone-700 text-stone-400 text-sm py-2 rounded cursor-not-allowed" disabled>
          Crafting em breve...
        </button>
      </div>
    `;
    return;
  }

  const th = 'text-left px-2 py-2 text-amber-300 border-b border-amber-900/60';
  const td = 'px-2 py-2 border-b border-stone-700/50';
  const btnComprar = 'bg-emerald-700 hover:bg-emerald-600 text-white text-xs px-2 py-1 rounded transition';
  const btnVender  = 'bg-rose-700 hover:bg-rose-600 text-white text-xs px-2 py-1 rounded transition';
  let linhas = '';
  for (const id of Object.keys(MERCADORIAS)) {
    const estoque = cidade.mercado[id].estoque, pc = precoCompra(cidade, id), pv = precoVenda(cidade, id);
    const qtdNaMochila = estado.inventario[id]?.qtd || 0;
    const ratio = estoque / MERCADO.estoqueBase;
    const corEstoque = ratio > 1.2 ? 'text-emerald-400' : ratio > 0.6 ? 'text-amber-300' : 'text-rose-400';
    linhas += `<tr class="hover:bg-stone-700/30"><td class="${td}">${MERCADORIAS[id].nome}</td><td class="${td} text-amber-200">${pc}💰</td><td class="${td} text-rose-300">${pv}💰</td><td class="${td} text-center ${corEstoque}">${estoque}</td><td class="${td} text-center text-stone-400">${qtdNaMochila}</td><td class="${td}"><div class="flex gap-1"><button class="${btnComprar}" onclick="comprar('${id}')">+</button><button class="${btnVender}" onclick="vender('${id}')">−</button></div></td></tr>`;
  }
  el.innerHTML = `
    <h3 class="text-lg font-bold text-amber-300 mb-1">🏰 ${cidade.nome}</h3>
    <p class="text-xs text-stone-500 mb-3">Dia ${estado.dia} — preços flutuam com o estoque</p>
    <table class="w-full text-xs mb-4"><thead><tr><th class="${th}">Item</th><th class="${th}">Compra</th><th class="${th}">Venda</th><th class="${th} text-center">Estoque</th><th class="${th} text-center">Qtd</th><th class="${th}">Ação</th></tr></thead><tbody>${linhas}</tbody></table>
    <div class="border-t border-stone-700 pt-3 mb-3"><p class="text-xs text-stone-400 mb-2">⚡ Descanse na cidade (passa 1 dia, repõe estoques):</p><button onclick="descansar()" class="w-full bg-cyan-700 hover:bg-cyan-600 text-white text-sm py-2 rounded transition">Descansar (+${ENERGIA.ganhoDescanso} ⚡ por ${ENERGIA.custoDescanso} 💰)</button></div>
    <div class="border-t border-stone-700 pt-3"><p class="text-xs text-stone-400 mb-2">🏕️ Acampar no mato (grátis, mas arriscado):</p><button onclick="acampar()" class="w-full bg-indigo-700 hover:bg-indigo-600 text-white text-sm py-2 rounded transition">🏕️ Acampar</button></div>`;
}

window.comprar = (id) => {
  const cidade = estado.cidadeAtual; if (!cidade || cidade.tipo === 'base') return;
  const preco = precoCompra(cidade, id), cargaAtual = calcularCarga(), estoqueDisponivel = cidade.mercado[id].estoque;
  if (estoqueDisponivel <= 1) return alert('Estoque esgotado nesta cidade!');
  if (estado.ouro < preco) return alert('Ouro insuficiente!');
  if (cargaAtual + MERCADORIAS[id].peso > estado.cargaMax) return alert('Caravana cheia!');
  estado.ouro -= preco; cidade.mercado[id].estoque -= 1;
  const item = estado.inventario[id] || { qtd: 0, custoTotal: 0 };
  item.qtd += 1; item.custoTotal += preco; estado.inventario[id] = item;
  emitir('aoComprar', { cidade, mercadoria: id, preco });
  atualizarHud(); renderizarInventario(); renderizarMercado(cidade);
};

window.vender = (id) => {
  const cidade = estado.cidadeAtual; if (!cidade || cidade.tipo === 'base') return;
  const item = estado.inventario[id]; if (!item || item.qtd <= 0) return;
  if (cidade.mercado[id].estoque >= MERCADO.estoqueMax) return alert('O mercado desta cidade está saturado deste item!');
  const preco = precoVenda(cidade, id), custoMedio = item.custoTotal / item.qtd;
  estado.ouro += preco; cidade.mercado[id].estoque += 1;
  item.custoTotal -= custoMedio; item.qtd -= 1;
  if (item.qtd <= 0) delete estado.inventario[id]; else if (item.custoTotal < 0) item.custoTotal = 0;
  emitir('aoVender', { cidade, mercadoria: id, preco, custoMedio });
  atualizarHud(); renderizarInventario(); renderizarMercado(cidade);
};

window.descansar = () => {
  const cidade = estado.cidadeAtual; if (!cidade) return;
  if (estado.energia >= ENERGIA.max) return alert('Energia já está cheia!');
  if (estado.ouro < ENERGIA.custoDescanso) return alert('Ouro insuficiente pra descansar!');
  estado.ouro -= ENERGIA.custoDescanso;
  estado.energia = Math.min(ENERGIA.max, estado.energia + ENERGIA.ganhoDescanso);
  estado.dia += 1; reporEstoques();
  emitir('aoDescansar', { cidade, energia: estado.energia, dia: estado.dia });
  emitir('aoPassarDia', { dia: estado.dia });
  atualizarHud(); renderizarMercado(cidade);
};

window.descansarBase = () => {
  if (estado.energia >= ENERGIA.max) return alert('Sua energia já está cheia!');
  estado.energia = ENERGIA.max;
  estado.dia += 1;
  reporEstoques();
  emitir('aoPassarDia', { dia: estado.dia });
  atualizarHud();
  renderizarMercado(estado.cidadeAtual);
  alert('Você dormiu no Vilarejo Base e recuperou toda a energia!');
};

window.acampar = () => {
  if (estado.modalAberto) return;
  if (estado.energia >= ENERGIA.max) return alert('Sua energia já está cheia!');
  estado.dia += 1; reporEstoques(); emitir('aoPassarDia', { dia: estado.dia });
  executarEventoAcampamento();
};

function reporEstoques() {
  for (const cidade of estado.cidades) {
    for (const id of Object.keys(MERCADORIAS)) {
      const slot = cidade.mercado[id], base = MERCADO.estoqueBase;
      if (slot.estoque < base) { const falta = base - slot.estoque; slot.estoque += Math.ceil(falta * MERCADO.reposicaoPorDia); if (slot.estoque > base) slot.estoque = base; }
      else if (slot.estoque > base) { const excesso = slot.estoque - base; slot.estoque -= Math.ceil(excesso * MERCADO.reposicaoPorDia); if (slot.estoque < base) slot.estoque = base; }
    }
  }
}

function verificarCidadeAtual() {
  const dxBase = estado.caravana.x - estado.base.x, dyBase = estado.caravana.y - estado.base.y;
  if (Math.hypot(dxBase, dyBase) < 40) {
    if (estado.cidadeAtual !== estado.base) {
      estado.cidadeAtual = estado.base;
      renderizarMercado(estado.base);
    }
    return;
  }
  for (const cidade of estado.cidades) {
    const dx = estado.caravana.x - cidade.x, dy = estado.caravana.y - cidade.y;
    if (Math.hypot(dx, dy) < 32) {
      if (estado.cidadeAtual !== cidade) {
        estado.cidadeAtual = cidade;
        emitir('aoEntrarNaCidade', { cidade });
        renderizarMercado(cidade);
      }
      return;
    }
  }
  if (estado.cidadeAtual !== null) { estado.cidadeAtual = null; renderizarMercadoVazio(); }
}

function atualizarMovimento(dt) {
  if (estado.modalAberto) return;
  const c = estado.caravana, teclas = estado.teclas;
  let dx = (teclas.d ? 1 : 0) - (teclas.a ? 1 : 0);
  let dy = (teclas.s ? 1 : 0) - (teclas.w ? 1 : 0);
  if (dx === 0 && dy === 0) { verificarCidadeAtual(); return; }
  if (estado.energia <= 0) {
    if (!estado.avisoEnergiaMostrado) { alert('⚡ Você precisa descansar agora!'); estado.avisoEnergiaMostrado = true; }
    return;
  } else if (estado.avisoEnergiaMostrado) { estado.avisoEnergiaMostrado = false; }

  const len = Math.hypot(dx, dy); dx /= len; dy /= len;
  if (dx !== 0) c.direcao = dx > 0 ? 1 : -1;
  const passoX = dx * c.velocidade, passoY = dy * c.velocidade;
  let moveu = false, bloqueado = false;

  if (passoX !== 0) {
    const novoX = c.x + passoX;
    if (!posicaoBloqueada(novoX, c.y)) { c.x = novoX; c.distanciaAcumulada += Math.abs(passoX); moveu = true; } else bloqueado = true;
  }
  if (passoY !== 0) {
    const novoY = c.y + passoY;
    if (!posicaoBloqueada(c.x, novoY)) { c.y = novoY; c.distanciaAcumulada += Math.abs(passoY); moveu = true; } else bloqueado = true;
  }

  const UNIDADE_TILE = 40;
  while (c.distanciaAcumulada >= UNIDADE_TILE) {
    c.distanciaAcumulada -= UNIDADE_TILE;
    if (estado.energia <= 0) break;
    const tipoAtual = tipoTileEm(c.x, c.y);
    const custo = custoEnergiaTile(tipoAtual);
    if (estado.energia < custo) estado.energia = 0; else estado.energia -= custo;
    atualizarHud();
  }

  c.bloqueada = bloqueado && !moveu;
  if (c.bloqueada) {
    clearTimeout(c._bloqueioTimer);
    c._bloqueioTimer = setTimeout(() => { c.bloqueada = false; }, 300);
  }
  verificarCidadeAtual();

  const dxBase = estado.caravana.x - estado.base.x, dyBase = estado.caravana.y - estado.base.y;
  const naBase = Math.hypot(dxBase, dyBase) < 150;

  if (moveu && !naBase) {
    estado.distanciaPerigo += Math.hypot(passoX, passoY);
    if (estado.distanciaPerigo > 6000 && Math.random() < 0.02) {
      tentarIniciarCombate();
      estado.distanciaPerigo = 0;
    }
  }
}

let ultimoTempo = performance.now();
function loop(agora) {
  const dt = Math.min(50, agora - ultimoTempo) / 16.67;
  ultimoTempo = agora;
  if (estado.modalAberto) {
    const elE = document.getElementById('modal-evento');
    const elC = document.getElementById('modal-combate');
    if ((!elE || elE.classList.contains('hidden')) && (!elC || elC.classList.contains('hidden'))) {
      estado.modalAberto = false; estado.teclas = {};
    }
  }
  atualizarMovimento(dt); atualizarParticulas(dt); desenhar();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd'].includes(k)) { if (!estado.modalAberto) estado.teclas[k] = true; e.preventDefault(); }
  if (e.key === 'Escape' && estado.modalAberto) {
    if (!document.getElementById('modal-combate').classList.contains('hidden')) return;
    window.fecharModal();
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd'].includes(k)) { estado.teclas[k] = false; e.preventDefault(); }
});
window.addEventListener('blur', () => { estado.teclas = {}; });

desenhar();
atualizarHud();
renderizarMercadoVazio();
renderizarInventario();
requestAnimationFrame(loop);