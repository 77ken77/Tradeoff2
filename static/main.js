/* Main client-side logic for Tradeoff Analysis */

const DESIGNS = ["Rocker", "Twin", "Ebb"];
const THEME_KEY = 'tradeoff_theme';

const SIG_FIGS = 3; // global significant figures setting
function formatSig(value, sig=SIG_FIGS) {
  if (!isFinite(value) || value === 0) return '0';
  let str = Number(value).toPrecision(sig);
  // Convert scientific notation to plain if within a readable range
  if (str.includes('e')) {
    const num = Number(value);
    if (Math.abs(num) >= 0.001 && Math.abs(num) < 1e5) {
      const decimals = Math.max(0, sig - Math.floor(Math.log10(Math.abs(num))) - 1);
      str = num.toFixed(decimals);
    }
  }
  if (str.includes('.')) {
    str = str.replace(/\.0+$/,'').replace(/(\.[0-9]*[1-9])0+$/,'$1');
  }
  return str;
}

const TABLE_CONFIGS = {
  economic: {
    label: "Economic",
    headers: ["Item", "Quantity", "Unit Price", "Cost", ""],
    calcRow: (row) => {
      const qty = parseFloat(row[1].value) || 0;
      const price = parseFloat(row[2].value) || 0;
      row[3].textContent = formatSig(qty * price);
    },
    footer: (rows) => {
      const total = rows.reduce((sum, r) => sum + (parseFloat(r[3].textContent) || 0), 0);
      return `Total Cost: ${formatSig(total)}`;
    }
  },
  power: {
    label: "Power (Efficiency)",
    headers: ["Component", "Quantity", "Volts", "Amps", "Watts", ""],
    calcRow: (row) => {
      const qty = parseFloat(row[1].value) || 0;
      const volts = parseFloat(row[2].value) || 0;
      const amps = parseFloat(row[3].value) || 0;
      row[4].textContent = formatSig(qty * volts * amps);
    },
    footer: (rows) => {
      const total = rows.reduce((sum, r) => sum + (parseFloat(r[4].textContent) || 0), 0);
      return `Total Power: ${formatSig(total)} W`;
    }
  },
  risk: {
    label: "Risk",
    headers: ["Component", "Life Expectancy", ""],
    calcRow: () => {},
    footer: (rows) => {
      if (!rows.length) return "No data";
      const lifes = rows.map(r => parseFloat(r[1].value) || 0).filter(v => v > 0);
      const totalLife = lifes.reduce((a,b)=>a+b,0);
      const count = lifes.length;
      const tMax = count ? totalLife / count : 0;
      const minLife = lifes.length ? Math.min(...lifes) : 0;
      const failureRate = minLife ? (tMax / minLife) : 0;
      return `Total Life: ${formatSig(totalLife)} | Components: ${count} | TMax: ${formatSig(tMax)} | Failure Rate: ${formatSig(failureRate)}`;
    }
  },
  safety: {
    label: "Safety",
    headers: ["Component", "Maximum Operating Temperature", ""],
    calcRow: () => {},
    footer: (rows) => {
      const temps = rows.map(r => parseFloat(r[1].value) || 0).filter(v => v>0);
      const avg = temps.length ? temps.reduce((a,b)=>a+b,0)/temps.length : 0;
      return `Average Operating Temp: ${formatSig(avg)}`;
    }
  },
  mobility: {
    label: "Mobility",
    headers: ["Component", "Quantity", "Weight", "",],
    calcRow: () => {},
    footer: (rows) => {
      const total = rows.reduce((sum, r) => {
        const qty = parseFloat(r[1].value) || 0;
        const w = parseFloat(r[2].value) || 0;
        return sum + qty * w;
      }, 0);
      return `Total Weight: ${formatSig(total)}`;
    }
  }
};

const STORAGE_KEY = 'tradeoff_data_v1';

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
}
function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function initialState() {
  const st = {};
  DESIGNS.forEach(d => { st[d] = { economic: [], power: [], risk: [], safety: [], mobility: [] }; });
  return st;
}

let appState = Object.assign(initialState(), loadState());

function buildUI() {
  const container = document.getElementById('designColumns');
  container.innerHTML = '';
  DESIGNS.forEach(design => {
    const tmpl = document.getElementById('designColumnTemplate').content.cloneNode(true);
    const col = tmpl.querySelector('.design-column');
    col.dataset.design = design;
    col.querySelector('.design-title').textContent = design;

    const accordion = col.querySelector('.accordion');
    accordion.id = `acc-${design}`;

    Object.entries(TABLE_CONFIGS).forEach(([key, cfg], idx) => {
      const cardTmpl = document.getElementById('cardTemplate').content.cloneNode(true);
      const card = cardTmpl.querySelector('.card');
      const collapse = card.querySelector('.collapse');
      const collapseId = `${design}-${key}`;
      collapse.id = collapseId;
      card.querySelector('.collapse-toggle').textContent = cfg.label;
      card.querySelector('.collapse-toggle').setAttribute('data-bs-toggle', 'collapse');
      card.querySelector('.collapse-toggle').setAttribute('data-bs-target', `#${collapseId}`);

      const thead = card.querySelector('thead');
      const headerRow = document.createElement('tr');
      cfg.headers.forEach(h => {
        const th = document.createElement('th'); th.textContent = h; headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);

      const tbody = card.querySelector('tbody');
      (appState[design][key] || []).forEach(rowData => tbody.appendChild(makeRow(design, key, cfg, rowData)));

      const tfoot = card.querySelector('tfoot');
      updateFooter(design, key, cfg, tfoot, tbody);

      card.querySelector('.add-row').addEventListener('click', () => {
        tbody.appendChild(makeRow(design, key, cfg));
        persistTable(design, key, tbody, cfg);
      });
      card.querySelector('.reset-table').addEventListener('click', () => {
        tbody.innerHTML='';
        persistTable(design, key, tbody, cfg);
      });

      accordion.appendChild(card);
    });

    container.appendChild(col);
  });
  updateSummaryBar();
}

function makeRow(design, tableKey, cfg, data=[]) {
  const tr = document.createElement('tr');
  const cellCount = cfg.headers.length;
  cfg.headers.forEach((header, i) => {
    const td = document.createElement('td');
    if (header === '' && i === cellCount-1) {
      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-sm btn-danger delete-row-btn';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        tr.remove();
        persistTable(design, tableKey, tr.parentElement, cfg);
      });
      td.appendChild(delBtn);
    } else if (header === 'Cost' || header === 'Watts') {
      td.textContent = '0.00';
    } else {
      const input = document.createElement('input');
      input.type = 'text';
      input.value = data[i] ?? '';
      input.addEventListener('input', () => {
        if (cfg.calcRow) cfg.calcRow(Array.from(tr.children).map(c => c.querySelector('input')||c));
        persistTable(design, tableKey, tr.parentElement, cfg);
      });
      td.appendChild(input);
    }
    tr.appendChild(td);
  });
  if (cfg.calcRow) cfg.calcRow(Array.from(tr.children).map(c => c.querySelector('input')||c));
  return tr;
}

function persistTable(design, tableKey, tbody, cfg) {
  const rows = Array.from(tbody.querySelectorAll('tr')).map(tr => {
    return Array.from(tr.children).map(td => {
      const input = td.querySelector('input');
      return input ? input.value : td.textContent;
    });
  });
  appState[design][tableKey] = rows;
  saveState(appState);
  const tfoot = tbody.parentElement.querySelector('tfoot');
  updateFooter(design, tableKey, cfg, tfoot, tbody);
  updateSummaryBar();
}

function updateFooter(design, tableKey, cfg, tfoot, tbody) {
  tfoot.innerHTML = '';
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = cfg.headers.length;
  const rows = Array.from(tbody.querySelectorAll('tr')).map(tr => Array.from(tr.children).map(c => c.querySelector('input')||c));
  if (cfg.calcRow) rows.forEach(r => cfg.calcRow(r));
  td.textContent = cfg.footer(rows);
  tr.appendChild(td);
  tfoot.appendChild(tr);
}

function exportJSON() {
  const dataStr = JSON.stringify(appState, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'tradeoff_data.json'; a.click();
  URL.revokeObjectURL(url);
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!DESIGNS.every(d => d in data)) throw new Error('Missing design keys');
      appState = Object.assign(initialState(), data);
      saveState(appState);
      buildUI();
    } catch (err) {
      alert('Import failed: ' + err.message);
    }
  };
  reader.readAsText(file);
}

function resetAll() {
  if (!confirm('Reset ALL data for all designs?')) return;
  appState = initialState();
  saveState(appState);
  buildUI();
}

function updateSummaryBar() {
  // Optional enhancement: show Economic Total Cost + Power + Weight per design
  const summary = document.getElementById('summaryBar');
  const content = document.getElementById('summaryContent');
  content.innerHTML = '';
  DESIGNS.forEach(design => {
  const econTotal = formatSig(calcEconomicTotal(design));
  const powerTotal = formatSig(calcPowerTotal(design));
  const weightTotal = formatSig(calcWeightTotal(design));
    const col = document.createElement('div');
    col.className = 'col-12 col-md-4';
    col.innerHTML = `<div class="border rounded p-2 h-100"><strong>${design}</strong><br>Cost: ${econTotal}<br>Power: ${powerTotal} W<br>Weight: ${weightTotal}</div>`;
    content.appendChild(col);
  });
  summary.classList.toggle('d-none', false);
}

function calcEconomicTotal(design) {
  return (appState[design].economic || []).reduce((sum,row)=> sum + (parseFloat(row[3])||0),0);
}
function calcPowerTotal(design) {
  return (appState[design].power || []).reduce((sum,row)=> sum + (parseFloat(row[4])||0),0);
}
function calcWeightTotal(design) {
  return (appState[design].mobility || []).reduce((sum,row)=> {
    const qty = parseFloat(row[1])||0; const w = parseFloat(row[2])||0; return sum + qty*w; },0);
}

// Event wiring
window.addEventListener('DOMContentLoaded', () => {
  buildUI();
  document.getElementById('exportBtn').addEventListener('click', exportJSON);
  document.getElementById('importFile').addEventListener('change', (e) => {
    if (e.target.files.length) importJSON(e.target.files[0]);
    e.target.value = '';
  });
  document.getElementById('resetAllBtn').addEventListener('click', resetAll);
  initTheme();
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
});

// THEME HANDLING
function initTheme() {
  const stored = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(stored);
}
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-bs-theme') || 'light';
  const next = current === 'light' ? 'dark' : 'light';
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
}
function applyTheme(theme) {
  document.documentElement.setAttribute('data-bs-theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    const isDark = theme === 'dark';
    btn.textContent = isDark ? '☀️' : '🌙';
    btn.classList.toggle('btn-outline-dark', !isDark);
    btn.classList.toggle('btn-outline-light', isDark);
    btn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  }
  // Optional body class for any custom overrides
  document.body.classList.toggle('theme-dark', theme === 'dark');
}
