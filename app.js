/* ============================================================
   IBGE Insights — app.js
   Fetches live IBGE API v3 data and renders all charts/tables
   ============================================================ */

// ── CONSTANTS ──────────────────────────────────────────────
const API_BASE = 'https://servicodados.ibge.gov.br/api/v3/agregados';

const REGION_COLORS = {
  'Norte':       '#38bdf8',
  'Nordeste':    '#818cf8',
  'Sudeste':     '#34d399',
  'Sul':         '#fb923c',
  'Centro-Oeste':'#f472b6',
};

const STATE_REGIONS = {
  '11':'Norte','12':'Norte','13':'Norte','14':'Norte','15':'Norte',
  '16':'Norte','17':'Norte',
  '21':'Nordeste','22':'Nordeste','23':'Nordeste','24':'Nordeste',
  '25':'Nordeste','26':'Nordeste','27':'Nordeste','28':'Nordeste','29':'Nordeste',
  '31':'Sudeste','32':'Sudeste','33':'Sudeste','35':'Sudeste',
  '41':'Sul','42':'Sul','43':'Sul',
  '50':'Centro-Oeste','51':'Centro-Oeste','52':'Centro-Oeste','53':'Centro-Oeste',
};

const REGION_ORDER = ['Norte','Nordeste','Sudeste','Sul','Centro-Oeste'];

// ── GLOBAL STATE ────────────────────────────────────────────
let statesData = [];
let regionTotals = {};
let regionDetailChart = null;
let sortState = { col: 'rank', dir: 'asc' };

// ── CHART.JS GLOBAL DEFAULTS ────────────────────────────────
Chart.defaults.color = '#8ba3c7';
Chart.defaults.borderColor = 'rgba(255,255,255,0.07)';
Chart.defaults.font.family = "'Outfit', system-ui, sans-serif";
Chart.defaults.font.size = 12;

// ── UTILITIES ───────────────────────────────────────────────
function fmt(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2).replace('.', ',') + ' mi';
  if (n >= 1_000) return (n / 1_000).toFixed(0) + ' mil';
  return n.toLocaleString('pt-BR');
}

function fmtFull(n) {
  return Number(n).toLocaleString('pt-BR');
}

function pct(part, total) {
  return ((part / total) * 100).toFixed(2) + '%';
}

function setDataStatus(state, label) {
  const dot = document.getElementById('data-status');
  const lbl = document.getElementById('data-label');
  dot.className = 'status-dot ' + state;
  lbl.textContent = label;
}

// ── COUNTER ANIMATION ────────────────────────────────────────
function animateCounter(el, target, duration = 2000) {
  const start = performance.now();
  const startVal = 0;
  const format = n => Number(Math.round(n)).toLocaleString('pt-BR');

  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = format(startVal + (target - startVal) * ease);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ── INTERSECTION OBSERVER (reveal) ───────────────────────────
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  els.forEach(el => io.observe(el));
}

// ── CHART: REGION BAR ────────────────────────────────────────
function renderRegionBar(regions) {
  const labels = REGION_ORDER;
  const data = labels.map(r => regions[r] || 0);
  const colors = labels.map(r => REGION_COLORS[r]);

  new Chart(document.getElementById('regionBarChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'População (Censo 2022)',
        data,
        backgroundColor: colors.map(c => c + '33'),
        borderColor: colors,
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ' ' + fmtFull(ctx.raw) + ' pessoas',
          },
          backgroundColor: '#161f2e',
          borderColor: 'rgba(56,189,248,0.3)',
          borderWidth: 1,
          titleColor: '#f0f6ff',
          bodyColor: '#8ba3c7',
          padding: 12,
          cornerRadius: 8,
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { weight: '600', size: 11 } },
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: {
            callback: v => fmt(v),
          },
        }
      },
      animation: { duration: 900, easing: 'easeOutQuart' },
    }
  });
}

// ── CHART: REGION DONUT ──────────────────────────────────────
function renderRegionDonut(regions, totalBR) {
  const labels = REGION_ORDER;
  const data = labels.map(r => regions[r] || 0);
  const colors = labels.map(r => REGION_COLORS[r]);

  new Chart(document.getElementById('regionDonutChart'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors.map(c => c + '44'),
        borderColor: colors,
        borderWidth: 2,
        hoverBorderWidth: 3,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ' ' + pct(ctx.raw, totalBR) + ' — ' + fmt(ctx.raw),
          },
          backgroundColor: '#161f2e',
          borderColor: 'rgba(56,189,248,0.3)',
          borderWidth: 1,
          titleColor: '#f0f6ff',
          bodyColor: '#8ba3c7',
          padding: 12,
          cornerRadius: 8,
        }
      },
      animation: { animateRotate: true, duration: 1000 },
    }
  });

  // Build custom legend
  const legend = document.getElementById('donut-legend');
  labels.forEach((label, i) => {
    const item = document.createElement('div');
    item.className = 'legend-item';
    item.innerHTML = `
      <span class="legend-dot" style="background:${colors[i]}"></span>
      <span>${label} — <strong style="color:var(--text-primary)">${pct(data[i], totalBR)}</strong></span>
    `;
    legend.appendChild(item);
  });
}

// ── CHART: STATES BAR (horizontal) ───────────────────────────
function renderStatesBar(states) {
  const sorted = [...states].sort((a, b) => b.pop - a.pop);
  const labels = sorted.map(s => s.nome);
  const data = sorted.map(s => s.pop);
  const colors = sorted.map(s => REGION_COLORS[s.regiao] || '#38bdf8');

  new Chart(document.getElementById('statesBarChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'População',
        data,
        backgroundColor: colors.map(c => c + '33'),
        borderColor: colors,
        borderWidth: 1.5,
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ' ' + fmtFull(ctx.raw) + ' pessoas',
            afterLabel: ctx => ' ' + sorted[ctx.dataIndex].regiao,
          },
          backgroundColor: '#161f2e',
          borderColor: 'rgba(56,189,248,0.3)',
          borderWidth: 1,
          titleColor: '#f0f6ff',
          bodyColor: '#8ba3c7',
          padding: 12,
          cornerRadius: 8,
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { callback: v => fmt(v) },
        },
        y: {
          grid: { display: false },
          ticks: { font: { size: 10, weight: '500' } },
        }
      },
      animation: { duration: 1000, easing: 'easeOutQuart' },
    }
  });
}

// ── TOP 5 LIST ───────────────────────────────────────────────
function renderTop5(states) {
  const sorted = [...states].sort((a, b) => b.pop - a.pop).slice(0, 5);
  const list = document.getElementById('top5-list');

  sorted.forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'top5-item';
    item.setAttribute('role', 'listitem');
    item.innerHTML = `
      <span class="top5-rank">#${i + 1}</span>
      <div>
        <div class="top5-name">${s.nome}</div>
        <div class="top5-sub" style="color:${REGION_COLORS[s.regiao]}">${s.regiao}</div>
      </div>
      <div class="top5-pop">${fmt(s.pop)}</div>
    `;
    list.appendChild(item);
  });
}

// ── KPI CARDS ────────────────────────────────────────────────
function renderKPIs(regions, totalBR) {
  const row = document.getElementById('region-kpis');

  REGION_ORDER.forEach(r => {
    const pop = regions[r] || 0;
    const color = REGION_COLORS[r];
    const card = document.createElement('div');
    card.className = 'kpi-card';
    card.innerHTML = `
      <span class="kpi-region-tag" style="color:${color}; border-color:${color}40;">
        <span style="width:6px;height:6px;border-radius:50%;background:${color};display:inline-block;"></span>
        ${r}
      </span>
      <span class="kpi-value" style="color:${color}">${fmt(pop)}</span>
      <span class="kpi-label">habitantes</span>
      <span class="kpi-pct">${pct(pop, totalBR)} do Brasil</span>
    `;
    row.appendChild(card);
  });
}

// ── REGION DETAIL CHART ───────────────────────────────────────
function renderRegionDetail(regionName, states) {
  const filtered = states.filter(s => s.regiao === regionName).sort((a, b) => b.pop - a.pop);
  const color = REGION_COLORS[regionName];
  const total = filtered.reduce((acc, s) => acc + s.pop, 0);

  if (regionDetailChart) regionDetailChart.destroy();

  regionDetailChart = new Chart(document.getElementById('regionDetailChart'), {
    type: 'bar',
    data: {
      labels: filtered.map(s => s.nome),
      datasets: [{
        label: 'População',
        data: filtered.map(s => s.pop),
        backgroundColor: color + '33',
        borderColor: color,
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ' ' + fmtFull(ctx.raw) + ' pessoas',
            afterLabel: ctx => ' ' + pct(ctx.raw, total) + ' da região',
          },
          backgroundColor: '#161f2e',
          borderColor: color + '55',
          borderWidth: 1,
          titleColor: '#f0f6ff',
          bodyColor: '#8ba3c7',
          padding: 12,
          cornerRadius: 8,
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { weight: '600', size: 10 } } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { callback: v => fmt(v) },
        }
      },
      animation: { duration: 600, easing: 'easeOutQuart' },
    }
  });

  // Render meta panel
  const meta = document.getElementById('region-meta');
  const largest = filtered[0];
  const smallest = filtered[filtered.length - 1];
  meta.innerHTML = `
    <h4 class="meta-title" style="color:${color}">Região ${regionName}</h4>
    <div class="meta-stat">
      <span class="meta-stat-label">Total da região</span>
      <span class="meta-stat-value">${fmtFull(total)}</span>
    </div>
    <div class="meta-stat">
      <span class="meta-stat-label">Nº de estados</span>
      <span class="meta-stat-value">${filtered.length}</span>
    </div>
    <div class="meta-stat">
      <span class="meta-stat-label">Maior estado</span>
      <span class="meta-stat-value">${largest.nome}</span>
    </div>
    <div class="meta-stat">
      <span class="meta-stat-label">Pop. do maior</span>
      <span class="meta-stat-value">${fmt(largest.pop)}</span>
    </div>
    <div class="meta-stat">
      <span class="meta-stat-label">Menor estado</span>
      <span class="meta-stat-value">${smallest.nome}</span>
    </div>
    <div class="meta-stat">
      <span class="meta-stat-label">Pop. do menor</span>
      <span class="meta-stat-value">${fmt(smallest.pop)}</span>
    </div>
    <div class="meta-stat">
      <span class="meta-stat-label">Média por estado</span>
      <span class="meta-stat-value">${fmt(Math.round(total / filtered.length))}</span>
    </div>
  `;
}

// ── BUBBLE CHART (distribution) ──────────────────────────────
function renderBubble(states, totalBR) {
  const sorted = [...states].sort((a, b) => b.pop - a.pop);

  const datasets = REGION_ORDER.map(r => ({
    label: r,
    data: sorted.filter(s => s.regiao === r).map((s, i) => ({
      x: Math.random() * 80 + 10,
      y: Math.random() * 60 + 20,
      r: Math.sqrt(s.pop / totalBR) * 120,
      nome: s.nome,
      pop: s.pop,
    })),
    backgroundColor: REGION_COLORS[r] + '55',
    borderColor: REGION_COLORS[r],
    borderWidth: 1.5,
  }));

  new Chart(document.getElementById('bubbleChart'), {
    type: 'bubble',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { usePointStyle: true, padding: 20, font: { size: 11 } }
        },
        tooltip: {
          callbacks: {
            label: ctx => {
              const d = ctx.raw;
              return ` ${d.nome}: ${fmtFull(d.pop)} pessoas`;
            }
          },
          backgroundColor: '#161f2e',
          borderColor: 'rgba(56,189,248,0.3)',
          borderWidth: 1,
          titleColor: '#f0f6ff',
          bodyColor: '#8ba3c7',
          padding: 12,
          cornerRadius: 8,
        }
      },
      scales: {
        x: {
          display: false,
          min: 0, max: 100,
        },
        y: {
          display: false,
          min: 0, max: 100,
        }
      },
      animation: { duration: 1200, easing: 'easeOutElastic' },
    }
  });
}

// ── INSIGHTS ─────────────────────────────────────────────────
function renderInsights(states, regions, totalBR) {
  const sorted = [...states].sort((a, b) => b.pop - a.pop);
  const biggest = sorted[0];
  const smallest = sorted[sorted.length - 1];
  const topRegion = REGION_ORDER.reduce((a, b) => (regions[a] || 0) > (regions[b] || 0) ? a : b);
  const spRatio = ((biggest.pop / totalBR) * 100).toFixed(1);
  const sudestePct = ((regions['Sudeste'] || 0) / totalBR * 100).toFixed(1);
  const nortePct = ((regions['Norte'] || 0) / totalBR * 100).toFixed(1);

  const insights = [
    {
      icon: '🗺️',
      title: 'Concentração no Sudeste',
      body: `A região Sudeste concentra <strong>${sudestePct}%</strong> da população total do Brasil — mais que o dobro da segunda região mais populosa.`,
      highlight: sudestePct + '%',
    },
    {
      icon: '🏙️',
      title: 'Estado mais populoso',
      body: `<strong>São Paulo</strong> sozinho representa <strong>${spRatio}%</strong> de toda a população brasileira, tornando-se o estado mais populoso da América do Sul.`,
      highlight: fmt(biggest.pop),
    },
    {
      icon: '🌿',
      title: 'Norte: menor densidade',
      body: `A região Norte tem apenas <strong>${nortePct}%</strong> da população nacional, apesar de ocupar a maior área territorial do país — quase 45% do território.`,
      highlight: nortePct + '%',
    },
    {
      icon: '📊',
      title: 'Menor estado',
      body: `<strong>Roraima</strong> é o estado menos populoso com apenas <strong>${fmt(smallest.pop)}</strong> habitantes — menos de 1% da população total do Brasil.`,
      highlight: fmt(smallest.pop),
    },
    {
      icon: '🇧🇷',
      title: 'Brasil em 2022',
      body: `O Censo 2022 registrou <strong>${fmtFull(totalBR)}</strong> habitantes — a maior contagem da história do país, refletindo décadas de crescimento demográfico.`,
      highlight: fmt(totalBR),
    },
    {
      icon: '⚖️',
      title: 'Disparidade regional',
      body: `O Nordeste tem <strong>9 estados</strong> e representa quase <strong>27%</strong> da população, enquanto o Centro-Oeste, com 4 UFs, tem apenas 8% — revelando enorme desigualdade distributiva.`,
      highlight: '27%',
    },
  ];

  const grid = document.getElementById('insights-grid');
  insights.forEach(ins => {
    const card = document.createElement('div');
    card.className = 'insight-card reveal';
    card.innerHTML = `
      <div class="insight-icon">${ins.icon}</div>
      <div class="insight-title">${ins.title}</div>
      <p class="insight-body">${ins.body}</p>
      <span class="insight-highlight">${ins.highlight}</span>
    `;
    grid.appendChild(card);
  });
}

// ── TABLE ─────────────────────────────────────────────────────
function renderTable(states, totalBR) {
  let currentStates = [...states].sort((a, b) => b.pop - a.pop).map((s, i) => ({...s, rank: i + 1}));
  let filtered = [...currentStates];

  const tbody = document.getElementById('table-body');
  const search = document.getElementById('table-search');
  const count = document.getElementById('table-count');

  function renderRows(data) {
    tbody.innerHTML = '';
    count.textContent = `${data.length} de ${currentStates.length} estados`;
    data.forEach(s => {
      const sharePct = (s.pop / totalBR * 100).toFixed(2);
      const color = REGION_COLORS[s.regiao];
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="td-rank">${s.rank}</td>
        <td class="td-name">${s.nome}</td>
        <td>
          <span class="td-region-badge" style="color:${color};border-color:${color}40;">
            ${s.regiao}
          </span>
        </td>
        <td class="td-pop">${fmtFull(s.pop)}</td>
        <td class="td-share">
          <div class="share-bar-wrap">
            <div class="share-bar-bg">
              <div class="share-bar-fill" style="width:${Math.min(sharePct / 22 * 100, 100)}%;background:${color}"></div>
            </div>
            <span style="white-space:nowrap">${sharePct}%</span>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Search
  search.addEventListener('input', () => {
    const q = search.value.toLowerCase();
    filtered = currentStates.filter(s =>
      s.nome.toLowerCase().includes(q) || s.regiao.toLowerCase().includes(q)
    );
    renderRows(filtered);
  });

  // Sort
  const headers = document.querySelectorAll('.sortable');
  headers.forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (sortState.col === col) {
        sortState.dir = sortState.dir === 'asc' ? 'desc' : 'asc';
      } else {
        sortState.col = col;
        sortState.dir = 'asc';
      }
      headers.forEach(h => h.classList.remove('sorted'));
      th.classList.add('sorted');
      th.querySelector('.sort-icon').textContent = sortState.dir === 'asc' ? '↑' : '↓';

      filtered.sort((a, b) => {
        let av = col === 'pop' ? a.pop : col === 'rank' ? a.rank : (a[col] || '');
        let bv = col === 'pop' ? b.pop : col === 'rank' ? b.rank : (b[col] || '');
        if (typeof av === 'string') av = av.toLowerCase(), bv = bv.toLowerCase();
        return sortState.dir === 'asc' ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
      });
      renderRows(filtered);
    });
  });

  renderRows(filtered);
}

// ── REGION TABS ───────────────────────────────────────────────
function initRegionTabs(states) {
  const tabs = document.querySelectorAll('.rtab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      renderRegionDetail(tab.dataset.region, states);
    });
  });
  // Initial render
  renderRegionDetail('Norte', states);
}

// ── HERO COUNTER ──────────────────────────────────────────────
function initHeroCounter(total) {
  const el = document.querySelector('.hstat-value[data-target]');
  if (!el) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        animateCounter(el, total, 2500);
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });
  io.observe(el);
}

// ── FETCH DATA ────────────────────────────────────────────────
async function fetchStatesPopulation() {
  const url = `${API_BASE}/4709/periodos/2022/variaveis/93?localidades=N3[all]`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json[0].resultados[0].series;
}

async function fetchRegionsPopulation() {
  const url = `${API_BASE}/4709/periodos/2022/variaveis/93?localidades=N2[all]`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json[0].resultados[0].series;
}

// ── MAIN ──────────────────────────────────────────────────────
async function init() {
  setDataStatus('loading', 'Buscando dados…');

  try {
    const [stateSeries, regionSeries] = await Promise.all([
      fetchStatesPopulation(),
      fetchRegionsPopulation(),
    ]);

    // Parse states
    statesData = stateSeries.map(s => ({
      id: s.localidade.id,
      nome: s.localidade.nome,
      pop: parseInt(s.serie['2022'], 10),
      regiao: STATE_REGIONS[s.localidade.id] || 'Desconhecido',
    }));

    // Parse regions
    const regionMap = {};
    regionSeries.forEach(r => {
      const name = r.localidade.nome;
      regionMap[name] = parseInt(r.serie['2022'], 10);
    });
    regionTotals = regionMap;

    const totalBR = statesData.reduce((acc, s) => acc + s.pop, 0);

    setDataStatus('ok', 'Dados ao vivo · 2022');

    // Render all components
    initHeroCounter(totalBR);
    renderRegionBar(regionMap);
    renderRegionDonut(regionMap, totalBR);
    renderKPIs(regionMap, totalBR);
    renderStatesBar(statesData);
    renderTop5(statesData);
    initRegionTabs(statesData);
    renderInsights(statesData, regionMap, totalBR);
    renderBubble(statesData, totalBR);
    renderTable(statesData, totalBR);
    initReveal();

  } catch (err) {
    console.error('IBGE API error:', err);
    setDataStatus('error', 'Erro na API');

    // Graceful fallback notice
    document.querySelectorAll('canvas').forEach(c => {
      const parent = c.parentElement;
      const msg = document.createElement('p');
      msg.style.cssText = 'color:#f87171;font-size:0.8rem;padding:1rem;text-align:center;';
      msg.textContent = 'Não foi possível conectar à API do IBGE. Verifique sua conexão.';
      parent.appendChild(msg);
    });
  }
}

// ── BOOT ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
