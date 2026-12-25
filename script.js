const WA_NUMBER = '541139551160';

function initQuickGameSelector() {
  const select = document.getElementById('quickGameSelect');
  const btn = document.getElementById('quickGameBtn');
  if (!select || !btn) return;

  const updateLink = () => {
    const game = select.value;
    const msg = encodeURIComponent(`Hola EZE-LAR, quiero consultar por ${game}`);
    btn.href = `https://wa.me/${WA_NUMBER}?text=${msg}`;
  };

  select.addEventListener('change', updateLink);
  updateLink();
}

async function initOpenStatus() {
  const badge = document.getElementById('openStatusBadge');
  const textEl = document.getElementById('openStatusText');
  if (!badge || !textEl) return;

  try {
    await cargarFeriadosConfig();

    const now = new Date();
    const baParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const simFecha = getSimulatedFechaParam();
    const simHora = getSimulatedHoraParam();

    const todayStr =
      simFecha ||
      `${baParts.find((p) => p.type === 'day')?.value.padStart(2, '0')}/${baParts.find((p) => p.type === 'month')?.value.padStart(2, '0')}/${baParts.find((p) => p.type === 'year')?.value}`;
    const hour = simHora ? simHora.h : Number(baParts.find((p) => p.type === 'hour')?.value) % 24;

    const isFeriado = feriadosSinQuinielaSet.has(normalizarFechaStr(todayStr));
    const isSunday = esDomingoAR(todayStr);

    if (isFeriado) {
      badge.classList.add('is-closed');
      textEl.textContent = 'Feriado · Cerrado hoy';
    } else if (!isSunday && hour >= 9 && hour < 20) {
      badge.classList.remove('is-closed');
      textEl.textContent = 'Abierto ahora · Hasta las 20 hs';
    } else {
      badge.classList.add('is-closed');
      textEl.textContent = 'Horario: Lun a Sáb de 9 a 20 hs';
    }
  } catch {
    textEl.textContent = 'Abierto de 9 a 20 hs';
  }
}

function initCopyAddress() {
  const btn = document.getElementById('copyAddressBtn');
  if (!btn) return;

  const address = 'Alvear 1395, Ituzaingó, Provincia de Buenos Aires';
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address);
      const original = btn.textContent;
      btn.textContent = '✓ Dirección copiada';
      setTimeout(() => {
        btn.textContent = original;
      }, 2200);
    } catch {
      window.prompt('Copiá la dirección:', address);
    }
  });
}

async function initPozos() {
  try {
    const res = await fetch('pozos.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();

    const updatedEl = document.getElementById('pozosUpdated');
    if (updatedEl && data.actualizado) {
      updatedEl.textContent = `Pozos estimados vigentes al ${data.actualizado} (sujetos a confirmación oficial).`;
    }

    if (!data.pozos) return;
    document.querySelectorAll('[data-pozo-key]').forEach((box) => {
      const key = box.getAttribute('data-pozo-key');
      const info = data.pozos[key];
      if (!info) return;

      const amountEl = box.querySelector('.pozo-amount');
      const detailEl = box.querySelector('.pozo-detail');
      if (amountEl && info.monto) amountEl.textContent = info.monto;
      if (detailEl && info.detalle) detailEl.textContent = info.detalle;
    });
  } catch {
    // Si se abre como archivo local (file://), mantiene los valores por defecto del HTML.
  }
}

function formatSorteoLabel(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const clean = rawText.trim();
  const dateMatch = clean.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!dateMatch) return clean;

  const day = dateMatch[1].padStart(2, '0');
  const month = dateMatch[2].padStart(2, '0');
  const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
  const formattedDate = `${day}/${month}/${year}`;

  const sorteoMatch = clean.match(/Sorteo\s*N[°º]?\s*\d+/i);
  if (sorteoMatch) {
    const numOnly = sorteoMatch[0].replace(/Sorteo\s*N[°º]?\s*/i, '');
    return `Sorteo N° ${numOnly} · ${formattedDate}`;
  }

  return formattedDate;
}

function buildQuini6ModalidadesConExtra(modalidades) {
  if (!Array.isArray(modalidades) || modalidades.length === 0) return [];
  const list = modalidades.slice();
  const hasExtra = list.some((m) => /premio\s*extra/i.test(String(m?.nombre || '')));
  if (hasExtra) return list;

  const findByPattern = (re, fallbackIdx) =>
    list.find((m) => re.test(String(m?.nombre || ''))) || list[fallbackIdx] || null;

  const firstThree = [
    findByPattern(/tradicional/i, 0),
    findByPattern(/segunda/i, 1),
    findByPattern(/revancha/i, 2),
  ].filter(Boolean);

  const uniqueNums = Array.from(
    new Set(
      firstThree.flatMap((m) =>
        (Array.isArray(m.numeros) ? m.numeros : [])
          .map((n) => String(n).replace(/\D/g, ''))
          .filter(Boolean)
          .map((n) => n.padStart(2, '0'))
      )
    )
  ).sort((a, b) => Number(a) - Number(b));

  if (uniqueNums.length > 0) {
    list.push({
      nombre: 'Premio Extra',
      numeros: uniqueNums,
      estado: '6 aciertos (Tradicional + La Segunda + Revancha)',
      isExtra: true,
    });
  }
  return list;
}

function renderModalidades(containerId, modalidades) {
  const listEl = document.getElementById(containerId);
  if (!listEl || !Array.isArray(modalidades) || modalidades.length === 0) return;
  listEl.innerHTML = modalidades
    .map((m) => {
      const isExtra = Boolean(m.isExtra) || /premio\s*extra/i.test(String(m?.nombre || ''));
      const rowCls = isExtra ? 'quini-row quini-row--extra' : 'quini-row';
      const ballsCls = isExtra ? 'balls balls--extra' : 'balls';
      return `
        <div class="${rowCls}">
          <div class="quini-row__info">
            <strong>${m.nombre}</strong>
            <span>${m.estado || ''}</span>
          </div>
          <div class="${ballsCls}">
            ${(m.numeros || []).map((n) => `<span>${n}</span>`).join('')}
          </div>
        </div>
      `;
    })
    .join('');
}

const TURNO_LABELS = {
  previa: 'La Previa (10:15 hs)',
  primera: 'Primera (12:00 hs)',
  matutina: 'Matutina (15:00 hs)',
  vespertina: 'Vespertina (18:00 hs)',
  nocturna: 'Nocturna (21:00 hs)',
};

const TURNOS_CRONOLOGICOS = [
  { key: 'previa', nombre: 'La Previa', hora: '10:15 hs' },
  { key: 'primera', nombre: 'Primera', hora: '12:00 hs' },
  { key: 'matutina', nombre: 'Matutina', hora: '15:00 hs' },
  { key: 'vespertina', nombre: 'Vespertina', hora: '18:00 hs' },
  { key: 'nocturna', nombre: 'Nocturna', hora: '21:00 hs' },
];

const aciertosState = {
  fecha: null,
  filasHoy: [],
  favoritosData: null,
  horoscopoSignos: null,
};

function buildCabezasDelDia(filas) {
  if (!Array.isArray(filas) || filas.length === 0) return [];
  const cabezas = [];
  TURNOS_CRONOLOGICOS.forEach((turno, turnoOrder) => {
    filas.forEach((fila, lotOrder) => {
      const val = String(fila?.[turno.key] || '').trim();
      if (/^\d{4}$/.test(val)) {
        cabezas.push({
          cabeza: val,
          loteria: fila.loteria,
          turnoKey: turno.key,
          turnoNombre: turno.nombre,
          turnoHora: turno.hora,
          turnoOrder,
          lotOrder,
        });
      }
    });
  });
  return cabezas;
}

function formatHitTooltip(hits) {
  return hits
    .map((h) => {
      const extra = h.detalleMatch ? ` (${h.detalleMatch})` : '';
      return `salió ${h.cabeza}${extra} en ${h.loteria} · ${h.turnoNombre} (${h.turnoHora})`;
    })
    .join(' / ');
}

function renderAciertosPanel(panelId, countId, listId, hits, isHoroscopo) {
  const panel = document.getElementById(panelId);
  const countEl = document.getElementById(countId);
  const listEl = document.getElementById(listId);
  if (!panel || !listEl) return;

  if (!hits.length) {
    listEl.innerHTML = '';
    if (countEl) countEl.textContent = '0';
    panel.hidden = true;
    return;
  }

  const ordered = hits.slice().sort((a, b) => {
    if (a.turnoOrder !== b.turnoOrder) return a.turnoOrder - b.turnoOrder;
    if (a.lotOrder !== b.lotOrder) return a.lotOrder - b.lotOrder;
    return String(a.num).localeCompare(String(b.num));
  });

  if (countEl) {
    countEl.textContent = ordered.length === 1 ? '1 acierto' : `${ordered.length} aciertos`;
  }

  listEl.innerHTML = ordered
    .map((h) => {
      const originLabel = isHoroscopo
        ? `${h.simbolo ? `${h.simbolo} ` : ''}${h.signo}`
        : h.seccion;
      const matchSuffix = h.detalleMatch ? ` (${h.detalleMatch})` : '';
      const tagHtml = h.detalleMatch ? `<span class="acierto-tag">${h.detalleMatch}</span>` : '';
      return `
        <li class="acierto-item">
          <div class="acierto-item__top">
            <span class="acierto-pill">${h.num}</span>
            <span class="acierto-origin">· ${originLabel}</span>
            ${tagHtml}
          </div>
          <div class="acierto-detail">
            Salió <strong>${h.cabeza}</strong> a la cabeza${matchSuffix} · ${h.loteria} — ${h.turnoNombre} (${h.turnoHora})
          </div>
        </li>
      `;
    })
    .join('');

  panel.hidden = false;
}

function evaluarYRenderizarAciertos() {
  const cabezas = buildCabezasDelDia(aciertosState.filasHoy);

  // 1. Evaluar Favoritos (2, 3 y 4 cifras; EXCLUYE "unidad" de 1 cifra)
  const favHitsBySlot = new Map();
  const favHitsAll = [];

  if (aciertosState.favoritosData) {
    FAVORITOS_HOTSPOT_SLOTS.forEach((slot) => {
      if (slot.group === 'unidad') return;
      const item = extractFavoritoItem(aciertosState.favoritosData, slot);
      if (!item || !item.numero) return;
      const digits = String(item.numero).replace(/\D/g, '');
      if (digits.length < 2) return;

      const slotKey = `${slot.group}_${slot.index}`;
      const slotHits = [];

      cabezas.forEach((c) => {
        // Solo cuenta si coincide el número completo publicado (2, 3 o 4 cifras exactas)
        if (c.cabeza.endsWith(digits)) {
          slotHits.push({
            ...c,
            num: digits,
            seccion: slot.seccion,
            significado: item.significado || '',
            detalleMatch: digits.length >= 3 ? `exacto a ${digits.length} cifras` : '',
          });
        }
      });

      if (slotHits.length > 0) {
        favHitsBySlot.set(slotKey, slotHits);
        favHitsAll.push(...slotHits);
      }
    });
  }

  document.querySelectorAll('#favoritosHotspots .fav-hotspot, #lightboxHotspots .fav-hotspot').forEach((spot) => {
    const slotKey = spot.getAttribute('data-fav-slot');
    const hits = slotKey ? favHitsBySlot.get(slotKey) : null;
    const baseTitle = spot.getAttribute('data-base-title') || '';
    const baseAria = spot.getAttribute('data-base-aria') || '';
    const existingBadge = spot.querySelector('.fav-hotspot__hit-badge');

    if (hits && hits.length > 0) {
      spot.classList.add('is-hit');
      const summary = `Acierto hoy: ${formatHitTooltip(hits)}`;
      spot.title = `${summary} · Tocá para calcular`;
      spot.setAttribute('aria-label', `${summary}. ${baseAria}`);
      if (!existingBadge) {
        const badge = document.createElement('span');
        badge.className = 'fav-hotspot__hit-badge';
        badge.setAttribute('aria-hidden', 'true');
        badge.textContent = '✓';
        spot.appendChild(badge);
      }
    } else {
      spot.classList.remove('is-hit');
      if (baseTitle) spot.title = baseTitle;
      if (baseAria) spot.setAttribute('aria-label', baseAria);
      if (existingBadge) existingBadge.remove();
    }
  });

  renderAciertosPanel(
    'favoritosAciertosPanel',
    'favoritosAciertosCount',
    'favoritosAciertosList',
    favHitsAll,
    false
  );

  // 2. Evaluar Horóscopo (número completo exacto: cabeza.endsWith(num))
  const horoHitsByKey = new Map();
  const horoHitsAll = [];
  const signos = Array.isArray(aciertosState.horoscopoSignos)
    ? aciertosState.horoscopoSignos
    : [];

  signos.forEach((item) => {
    (item.numeros || []).forEach((rawNum) => {
      const num = String(rawNum || '').replace(/\D/g, '');
      if (num.length < 2 || num.length > 4) return;
      const key = `${item.signo}__${num}`;
      const numHits = [];
      cabezas.forEach((c) => {
        if (c.cabeza.endsWith(num)) {
          numHits.push({
            ...c,
            num,
            signo: item.signo,
            simbolo: item.simbolo || '',
            detalleMatch: num.length >= 3 ? `exacto a ${num.length} cifras` : '',
          });
        }
      });
      if (numHits.length > 0) {
        horoHitsByKey.set(key, numHits);
        horoHitsAll.push(...numHits);
      }
    });
  });

  document.querySelectorAll('#horoscopoGrid .hp-num-btn, #horoscopoModalGrid .hp-num-btn').forEach((btn) => {
    const signo = btn.getAttribute('data-horoscopo-signo') || '';
    const num = btn.getAttribute('data-horoscopo-num') || '';
    const key = `${signo}__${num}`;
    const hits = horoHitsByKey.get(key);
    const baseTitle = btn.getAttribute('data-base-title') || `Calcular el ${num} (${signo})`;
    const baseAria = btn.getAttribute('data-base-aria') || `Calcular el ${num} de ${signo}`;

    if (hits && hits.length > 0) {
      btn.classList.add('is-hit');
      const summary = `Acierto hoy: ${formatHitTooltip(hits)}`;
      btn.title = summary;
      btn.setAttribute('aria-label', `${summary}. ${baseAria}`);
    } else {
      btn.classList.remove('is-hit');
      btn.title = baseTitle;
      btn.setAttribute('aria-label', baseAria);
    }
  });

  renderAciertosPanel(
    'horoscopoAciertosPanel',
    'horoscopoAciertosCount',
    'horoscopoAciertosList',
    horoHitsAll,
    true
  );
}

let currentExtractos = {};
let currentRenderedFecha = null;
let currentRenderedFilas = [];
let latestResultadosRaw = null;
let latestHistorialStatsMap = {};
let estadisticasHistoricasData = null;

function renderCell(val, loteria, turnoKey) {
  if (!val || val === '—' || val === '-') {
    return '<span class="num-empty">—</span>';
  }
  const key = `${loteria}_${turnoKey}`;
  return `<button type="button" class="num-pill num-pill--btn" data-loteria="${loteria}" data-turno="${turnoKey}" data-key="${key}" title="Ver los 20 premios">${val}</button>`;
}

function openExtractoPanel(loteria, turnoKey, key) {
  const panel = document.getElementById('extractoPanel');
  const titulo = document.getElementById('extractoTitulo');
  const grid = document.getElementById('extractoGrid');
  if (!panel || !titulo || !grid) return;

  document.querySelectorAll('.num-pill--btn.is-active').forEach((b) => b.classList.remove('is-active'));
  const activeBtn = document.querySelector(`.num-pill--btn[data-key="${key}"]`);
  if (activeBtn) activeBtn.classList.add('is-active');

  titulo.textContent = `${loteria} — ${TURNO_LABELS[turnoKey] || turnoKey}`;
  const lista = currentExtractos[key];

  if (Array.isArray(lista) && lista.length === 20) {
    grid.innerHTML = lista
      .map(
        (num, idx) => `
          <div class="extracto-cell ${idx === 0 ? 'extracto-cell--head' : ''}">
            <span class="extracto-pos">${String(idx + 1).padStart(2, '0')}</span>
            <strong class="extracto-val">${num}</strong>
          </div>
        `
      )
      .join('');
  } else {
    grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding: 0.5rem;">
      <a href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hola EZE-LAR, quiero ver los 20 números de ${loteria} (${TURNO_LABELS[turnoKey] || turnoKey})`)}" target="_blank" rel="noopener noreferrer" class="btn btn--whatsapp btn--sm">Pedir extracto completo por WhatsApp →</a>
    </div>`;
  }

  panel.hidden = false;
  applyControlNumeroFilter();
}

function applyControlNumeroFilter() {
  const input = document.getElementById('controlNumeroInput');
  const clearBtn = document.getElementById('controlLimpiarBtn');
  const statusEl = document.getElementById('controlStatus');
  if (!input) return;

  const query = input.value.replace(/\D/g, '').slice(0, 4);
  if (input.value !== query) input.value = query;
  if (clearBtn) clearBtn.hidden = query.length === 0;

  let headMatches = 0;
  document.querySelectorAll('#quinielaTablaBody .num-pill--btn').forEach((btn) => {
    const val = btn.textContent.trim();
    const hit = query.length > 0 && /^\d{4}$/.test(val) && val.endsWith(query);
    btn.classList.toggle('num-pill--match', hit);
    if (hit) headMatches += 1;
  });

  let extractoMatches = 0;
  const panel = document.getElementById('extractoPanel');
  const panelOpen = panel && !panel.hidden;
  document.querySelectorAll('#extractoGrid .extracto-cell').forEach((cell) => {
    const valEl = cell.querySelector('.extracto-val');
    const val = valEl ? valEl.textContent.trim() : '';
    const hit = panelOpen && query.length > 0 && /^\d{4}$/.test(val) && val.endsWith(query);
    cell.classList.toggle('extracto-cell--match', hit);
    if (hit) extractoMatches += 1;
  });

  if (!statusEl) return;
  if (!query) {
    statusEl.textContent = '';
    statusEl.classList.remove('has-match');
    return;
  }

  const total = headMatches + extractoMatches;
  if (total === 0) {
    statusEl.textContent = `Sin coincidencias para "${query}"`;
    statusEl.classList.remove('has-match');
  } else {
    const parts = [];
    if (headMatches > 0) parts.push(`${headMatches} en cabezas`);
    if (extractoMatches > 0) parts.push(`${extractoMatches} en los 20 premios`);
    statusEl.textContent = `✅ ¡Coincide (${parts.join(' · ')})!`;
    statusEl.classList.add('has-match');
  }
}

function renderQuinielaTabla(fechaStr, filas, extractos) {
  const tbody = document.getElementById('quinielaTablaBody');
  const panel = document.getElementById('extractoPanel');
  if (panel) panel.hidden = true;
  currentExtractos = extractos || {};
  currentRenderedFecha = fechaStr || null;
  currentRenderedFilas = Array.isArray(filas) ? filas : [];

  if (tbody && Array.isArray(filas) && filas.length > 0) {
    tbody.innerHTML = filas
      .map(
        (f) => `
          <tr>
            <td><strong>${f.loteria}</strong></td>
            <td>${renderCell(f.previa, f.loteria, 'previa')}</td>
            <td>${renderCell(f.primera, f.loteria, 'primera')}</td>
            <td>${renderCell(f.matutina, f.loteria, 'matutina')}</td>
            <td>${renderCell(f.vespertina, f.loteria, 'vespertina')}</td>
            <td>${renderCell(f.nocturna, f.loteria, 'nocturna')}</td>
          </tr>
        `
      )
      .join('');

    tbody.querySelectorAll('.num-pill--btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openExtractoPanel(
          btn.getAttribute('data-loteria'),
          btn.getAttribute('data-turno'),
          btn.getAttribute('data-key')
        );
      });
    });
  }
  applyControlNumeroFilter();
}

const CORTE_DIA_HORA = 7; // La pizarra cambia al nuevo día recién a las 07:00 hs (Argentina)

const FERIADOS_SIN_QUINIELA_DEFAULT = [
  '08/12/2026',
  '25/12/2026',
  '01/01/2027',
  '24/03/2027',
  '02/04/2027',
  '01/05/2027',
  '25/05/2027',
  '09/07/2027',
  '08/12/2027',
  '25/12/2027',
];

const FERIADOS_MOTIVOS_DEFAULT = {
  '08/12/2026': 'Día de la Inmaculada Concepción',
  '25/12/2026': 'Navidad',
  '01/01/2027': 'Año Nuevo',
  '24/03/2027': 'Día Nacional de la Memoria',
  '02/04/2027': 'Día del Veterano y de los Caídos en Malvinas',
  '01/05/2027': 'Día del Trabajador',
  '25/05/2027': 'Día de la Revolución de Mayo',
  '09/07/2027': 'Día de la Independencia',
  '08/12/2027': 'Día de la Inmaculada Concepción',
  '25/12/2027': 'Navidad',
};

let feriadosSinQuinielaSet = new Set(FERIADOS_SIN_QUINIELA_DEFAULT);
let feriadosMotivosMap = { ...FERIADOS_MOTIVOS_DEFAULT };
let feriadosLoadPromise = null;

function normalizarFechaStr(fechaStr) {
  const m = String(fechaStr || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return String(fechaStr || '').trim();
  return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
}

function esDomingoAR(fechaStr) {
  const m = normalizarFechaStr(fechaStr).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const dt = new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00-03:00`);
  return !Number.isNaN(dt.getTime()) && dt.getUTCDay() === 0;
}

function esDiaSinQuiniela(fechaStr) {
  const norm = normalizarFechaStr(fechaStr);
  if (!norm) return false;
  return esDomingoAR(norm) || feriadosSinQuinielaSet.has(norm);
}

async function cargarFeriadosConfig(forceRefresh = false) {
  if (!forceRefresh && feriadosLoadPromise) {
    return feriadosLoadPromise;
  }
  const run = (async () => {
    try {
      const res = await fetch(`feriados.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const cfg = await res.json();
      if (Array.isArray(cfg?.feriadosSinQuiniela)) {
        feriadosSinQuinielaSet = new Set(cfg.feriadosSinQuiniela.map(normalizarFechaStr));
      }
      if (cfg?.motivos && typeof cfg.motivos === 'object') {
        feriadosMotivosMap = {};
        Object.entries(cfg.motivos).forEach(([k, v]) => {
          feriadosMotivosMap[normalizarFechaStr(k)] = String(v);
        });
      }
    } catch {
      // Mantiene la lista por defecto si no hay conexión o se abre local.
    }
  })();
  feriadosLoadPromise = run;
  return run;
}

function getSimulatedHoraParam() {
  try {
    const val = new URLSearchParams(window.location.search).get('simularHora');
    if (!val) return null;
    const m = val.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return null;
    const h = Number(m[1]);
    const mi = Number(m[2]);
    const s = Number(m[3] || 0);
    if (h >= 0 && h <= 23 && mi >= 0 && mi <= 59 && s >= 0 && s <= 59) {
      return { h, mi, s };
    }
  } catch {
    // Ignorar
  }
  return null;
}

function initDrawCountdown() {
  const textEl = document.getElementById('drawCountdownText');
  if (!textEl) return;

  const TURNOS_QUINIELA = [
    { nombre: 'La Previa', hora: 10, min: 15, label: '10:15' },
    { nombre: 'Primera', hora: 12, min: 0, label: '12:00' },
    { nombre: 'Matutina', hora: 15, min: 0, label: '15:00' },
    { nombre: 'Vespertina', hora: 18, min: 0, label: '18:00' },
    { nombre: 'Nocturna', hora: 21, min: 0, label: '21:00' },
  ];
  const DIAS_FULL = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const DIAS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const pad2 = (n) => String(n).padStart(2, '0');

  const simFecha = getSimulatedFechaParam();
  const simHora = getSimulatedHoraParam();
  const simBaseRealMs = Date.now();

  const getNowARClock = () => {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    let year = Number(parts.find((p) => p.type === 'year')?.value);
    let month = Number(parts.find((p) => p.type === 'month')?.value);
    let day = Number(parts.find((p) => p.type === 'day')?.value);
    let hour = Number(parts.find((p) => p.type === 'hour')?.value) % 24;
    let min = Number(parts.find((p) => p.type === 'minute')?.value) || 0;
    let sec = Number(parts.find((p) => p.type === 'second')?.value) || 0;

    if (simFecha) {
      const [sd, sm, sy] = simFecha.split('/').map(Number);
      day = sd;
      month = sm;
      year = sy;
    }

    let nowMs = Date.UTC(year, month - 1, day, hour, min, sec);
    if (simHora) {
      const elapsedSec = Math.floor((Date.now() - simBaseRealMs) / 1000);
      nowMs = Date.UTC(year, month - 1, day, simHora.h, simHora.mi, simHora.s) + elapsedSec * 1000;
    }

    const dt = new Date(nowMs);
    return {
      nowMs,
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
      day: dt.getUTCDate(),
    };
  };

  const formatCountdown = (diffSec) => {
    const safe = Math.max(0, diffSec);
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    if (hrs > 0) {
      return `${hrs}h ${pad2(mins)}m ${pad2(secs)}s`;
    }
    return `${pad2(mins)}m ${pad2(secs)}s`;
  };

  const renderCountdown = () => {
    const { nowMs, year, month, day } = getNowARClock();
    const todayStr = `${pad2(day)}/${pad2(month)}/${year}`;

    if (!esDiaSinQuiniela(todayStr)) {
      for (const turno of TURNOS_QUINIELA) {
        const targetMs = Date.UTC(year, month - 1, day, turno.hora, turno.min, 0);
        if (targetMs > nowMs) {
          const diffSec = Math.floor((targetMs - nowMs) / 1000);
          textEl.innerHTML = `⏱️ Próx. sorteo: ${turno.nombre} (${turno.label}<span class="cd-hs"> hs</span>) · en <strong class="draw-countdown__time">${formatCountdown(diffSec)}</strong>`;
          return;
        }
      }
    }

    // Ya pasó la Nocturna (21:00 hs) o hoy es domingo/feriado sin Quiniela: buscar próxima jornada hábil
    for (let offset = 1; offset <= 15; offset += 1) {
      const cand = new Date(Date.UTC(year, month - 1, day + offset, 10, 15, 0));
      const cDay = pad2(cand.getUTCDate());
      const cMonth = pad2(cand.getUTCMonth() + 1);
      const cYear = cand.getUTCFullYear();
      const candStr = `${cDay}/${cMonth}/${cYear}`;
      if (!esDiaSinQuiniela(candStr)) {
        const dow = cand.getUTCDay();
        const diffSec = Math.floor((cand.getTime() - nowMs) / 1000);
        textEl.innerHTML = `⏱️ Próx. sorteo: <span class="cd-day-full">${DIAS_FULL[dow]}</span><span class="cd-day-short">${DIAS_SHORT[dow]}</span> ${cDay}/${cMonth} · La Previa (10:15<span class="cd-hs"> hs</span>) · en <strong class="draw-countdown__time">${formatCountdown(diffSec)}</strong>`;
        return;
      }
    }
  };

  cargarFeriadosConfig().finally(() => {
    renderCountdown();
    setInterval(renderCountdown, 1000);
  });
}

function getSimulatedFechaParam() {
  try {
    const val = new URLSearchParams(window.location.search).get('simularFecha');
    if (val && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val.trim())) {
      return normalizarFechaStr(val.trim());
    }
  } catch {
    // Ignorar
  }
  return null;
}

function getArgentinaNowParts() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const horaNum = Number(parts.find((p) => p.type === 'hour')?.value) % 24;
  const minNum = Number(parts.find((p) => p.type === 'minute')?.value) || 0;
  return { horaNum, minNum };
}

function getFechaPizarraAR() {
  const sim = getSimulatedFechaParam();
  if (sim) return sim;
  const shifted = new Date(Date.now() - CORTE_DIA_HORA * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(shifted);
  const d = parts.find((p) => p.type === 'day')?.value.padStart(2, '0');
  const m = parts.find((p) => p.type === 'month')?.value.padStart(2, '0');
  const y = parts.find((p) => p.type === 'year')?.value;
  return `${d}/${m}/${y}`;
}

function parseFechaAR(fechaStr) {
  const [d, m, y] = String(fechaStr).split('/').map(Number);
  return new Date(y, m - 1, d).getTime();
}

function createEmptyQuinielaFilas(baseFilas) {
  const loterias =
    Array.isArray(baseFilas) && baseFilas.length > 0
      ? baseFilas.map((f) => f.loteria)
      : ['Ciudad', 'Provincia', 'Santa Fe', 'Córdoba', 'Entre Ríos', 'Montevideo'];
  return loterias.map((loteria) => ({
    loteria,
    previa: '—',
    primera: '—',
    matutina: '—',
    vespertina: '—',
    nocturna: '—',
  }));
}

function hasAnyQuinielaResult(filas) {
  if (!Array.isArray(filas)) return false;
  return filas.some((f) =>
    ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'].some(
      (k) => f[k] && f[k] !== '—' && f[k] !== '-'
    )
  );
}

function isDuplicateOfPreviousDay(filasHoy, filasPrev) {
  if (!Array.isArray(filasHoy) || !Array.isArray(filasPrev)) return false;
  const turnos = ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'];
  let matches = 0;
  let total = 0;
  for (const fh of filasHoy) {
    const fp = filasPrev.find((x) => x.loteria === fh.loteria);
    for (const t of turnos) {
      const val = fh[t];
      if (val && val !== '—' && val !== '-') {
        total += 1;
        if (fp && fp[t] === val) matches += 1;
      }
    }
  }
  return total >= 3 && matches >= 3 && matches / total >= 0.7;
}

const LIVE_RESULTS_API_URL = 'https://ezelar-live.ezequielbaldrich.workers.dev/';

async function fetchResultadosData() {
  if (LIVE_RESULTS_API_URL) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${LIVE_RESULTS_API_URL}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) return await res.json();
    } catch {
      // Si el Worker falla, cae automáticamente al archivo estático resultados.json
    }
  }
  const res = await fetch(`resultados.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  return await res.json();
}

async function initResultados() {
  const closeBtn = document.getElementById('extractoClose');
  const panel = document.getElementById('extractoPanel');
  const fechaSelect = document.getElementById('fechaSelect');
  const controlInput = document.getElementById('controlNumeroInput');
  const controlClear = document.getElementById('controlLimpiarBtn');
  const sinSorteosNotice = document.getElementById('sinSorteosNotice');
  let latestHistorialMap = {};
  let latestBaseFilas = null;
  let latestFechaPizarra = null;
  let latestSinQuinielaHoy = false;
  let selectedFechaByUser = null;

  const getMensajeSinSorteos = (fechaStr) => {
    if (esDomingoAR(fechaStr)) {
      return '📅 Hoy es domingo y no hay sorteos de Quiniela. Podés consultar jornadas anteriores desde el selector de fecha.';
    }
    const motivo = feriadosMotivosMap[normalizarFechaStr(fechaStr)];
    if (motivo) {
      return `📅 Hoy es feriado (${motivo}) y no hay sorteos de Quiniela. Podés consultar jornadas anteriores desde el selector de fecha.`;
    }
    return '📅 Hoy es feriado y no hay sorteos de Quiniela. Podés consultar jornadas anteriores desde el selector de fecha.';
  };

  const updateSinSorteosNotice = (visible) => {
    if (!sinSorteosNotice) return;
    if (visible && latestFechaPizarra) {
      sinSorteosNotice.textContent = getMensajeSinSorteos(latestFechaPizarra);
      sinSorteosNotice.hidden = false;
    } else {
      sinSorteosNotice.hidden = true;
    }
  };

  if (controlInput) {
    controlInput.addEventListener('input', applyControlNumeroFilter);
  }
  if (controlClear && controlInput) {
    controlClear.addEventListener('click', () => {
      controlInput.value = '';
      applyControlNumeroFilter();
      controlInput.focus();
    });
  }

  if (closeBtn && panel) {
    closeBtn.addEventListener('click', () => {
      panel.hidden = true;
      document.querySelectorAll('.num-pill--btn.is-active').forEach((b) => b.classList.remove('is-active'));
      applyControlNumeroFilter();
    });
  }

  if (fechaSelect) {
    fechaSelect.addEventListener('change', () => {
      selectedFechaByUser = fechaSelect.value;
      if (!selectedFechaByUser && latestSinQuinielaHoy) {
        renderQuinielaTabla(latestFechaPizarra, createEmptyQuinielaFilas(latestBaseFilas), {});
        updateSinSorteosNotice(true);
        return;
      }
      const sel = latestHistorialMap[selectedFechaByUser];
      if (sel) {
        updateSinSorteosNotice(false);
        renderQuinielaTabla(selectedFechaByUser, sel.filas, sel.extractos);
      }
    });
  }

  const loadResultados = async () => {
    try {
      await cargarFeriadosConfig();
      const data = await fetchResultadosData();
      if (!data) return;
      latestResultadosRaw = data;

      const updatedEl = document.getElementById('resultadosUpdated');
      if (updatedEl && data.actualizado) {
        const cleanActualizado = String(data.actualizado).replace(/\b24:(\d{2})/g, '00:$1');
        updatedEl.textContent = `Última actualización: ${cleanActualizado} · ¿Querés controlar tu boleta? Mandanos foto por WhatsApp.`;
      }

      if (data.quini6) {
        const sorteoEl = document.getElementById('quini6Sorteo');
        if (sorteoEl && data.quini6.sorteo) {
          sorteoEl.textContent = formatSorteoLabel(data.quini6.sorteo);
        }
        renderModalidades(
          'quini6Modalidades',
          buildQuini6ModalidadesConExtra(data.quini6.modalidades)
        );
      }

      if (data.lotoplus) {
        const sorteoEl = document.getElementById('lotoPlusSorteo');
        if (sorteoEl && data.lotoplus.sorteo) {
          sorteoEl.textContent = formatSorteoLabel(data.lotoplus.sorteo);
        }
        renderModalidades('lotoPlusModalidades', data.lotoplus.modalidades);

        const extraEl = document.getElementById('lotoPlusExtra');
        if (extraEl && data.lotoplus.numeroPlus) {
          extraEl.innerHTML = `Número Plus: <strong class="plus-ball">${data.lotoplus.numeroPlus}</strong>`;
        }
      }

      const historialMap = {};
      if (data.historial && typeof data.historial === 'object') {
        Object.keys(data.historial).forEach((f) => {
          const norm = normalizarFechaStr(f);
          if (!esDiaSinQuiniela(norm)) {
            historialMap[norm] = data.historial[f];
          }
        });
      }
      if (data.quinielaTabla?.fecha && Array.isArray(data.quinielaTabla.filas)) {
        const tablaFechaNorm = normalizarFechaStr(data.quinielaTabla.fecha);
        if (
          !esDiaSinQuiniela(tablaFechaNorm) &&
          (!historialMap[tablaFechaNorm] || hasAnyQuinielaResult(data.quinielaTabla.filas))
        ) {
          historialMap[tablaFechaNorm] = {
            filas: data.quinielaTabla.filas,
            extractos: data.quinielaTabla.extractos || {},
          };
        }
      }

      const fechaPizarra = getFechaPizarraAR();
      const pizarraTs = parseFechaAR(fechaPizarra);
      const isSimulated = Boolean(getSimulatedFechaParam());
      const { horaNum, minNum } = getArgentinaNowParts();
      const sinQuinielaHoy = esDiaSinQuiniela(fechaPizarra);
      const antesDePrevia =
        !isSimulated &&
        horaNum >= CORTE_DIA_HORA &&
        (horaNum < 10 || (horaNum === 10 && minNum < 15));

      // Oculta cualquier fecha futura (del día siguiente que aún no abrió pizarra) y cualquier domingo/feriado
      Object.keys(historialMap).forEach((f) => {
        if (parseFechaAR(f) > pizarraTs || esDiaSinQuiniela(f)) {
          delete historialMap[f];
        }
      });

      latestBaseFilas = data.quinielaTabla?.filas || null;
      latestFechaPizarra = fechaPizarra;
      latestSinQuinielaHoy = sinQuinielaHoy;

      if (sinQuinielaHoy) {
        // Domingo o feriado sin Quiniela: no se lista hoy en el selector; por defecto placa limpia + aviso
        delete historialMap[fechaPizarra];
        latestHistorialMap = historialMap;

        const fechas = Object.keys(historialMap).sort((a, b) => parseFechaAR(b) - parseFechaAR(a));
        const hasValidSelection = Boolean(selectedFechaByUser && historialMap[selectedFechaByUser]);

        if (fechaSelect) {
          const placeholderOpt =
            '<option value="">📅 Sin sorteos hoy — Ver días anteriores</option>';
          const histOpts = fechas.map((f) => `<option value="${f}">📅 ${f}</option>`).join('');
          fechaSelect.innerHTML = placeholderOpt + histOpts;
          fechaSelect.value = hasValidSelection ? selectedFechaByUser : '';
        }

        if (hasValidSelection) {
          const sel = historialMap[selectedFechaByUser];
          updateSinSorteosNotice(false);
          renderQuinielaTabla(selectedFechaByUser, sel.filas, sel.extractos);
        } else {
          updateSinSorteosNotice(true);
          renderQuinielaTabla(fechaPizarra, createEmptyQuinielaFilas(latestBaseFilas), {});
        }
        aciertosState.fecha = fechaPizarra;
        aciertosState.filasHoy = [];
        latestHistorialStatsMap = { ...historialMap };
        evaluarYRenderizarAciertos();
        renderSalidoresYAtrasados();
        if (typeof window.__ezelarRefreshBoletaChecker === 'function') {
          window.__ezelarRefreshBoletaChecker();
        }
        return;
      }

      // Día con sorteos de Quiniela (lunes a sábado no feriado)
      updateSinSorteosNotice(false);

      // Busca la jornada anterior más reciente para detectar si la fuente duplicó resultados viejos
      const prevKey = Object.keys(historialMap)
        .filter((f) => parseFechaAR(f) < pizarraTs)
        .sort((a, b) => parseFechaAR(b) - parseFechaAR(a))[0];
      const prevFilas = prevKey ? historialMap[prevKey]?.filas : null;

      // Entre las 07:00 y las 10:14 hs todavía no sorteó La Previa: la placa del nuevo día siempre arranca limpia.
      // También limpia la vista si los datos del día actual son un duplicado exacto del día anterior.
      const esDuplicado =
        historialMap[fechaPizarra] &&
        prevFilas &&
        isDuplicateOfPreviousDay(historialMap[fechaPizarra].filas, prevFilas);

      if (!historialMap[fechaPizarra] || antesDePrevia || esDuplicado) {
        historialMap[fechaPizarra] = {
          filas: createEmptyQuinielaFilas(latestBaseFilas),
          extractos: {},
        };
      }

      latestHistorialMap = historialMap;
      const fechaMostrar =
        selectedFechaByUser && historialMap[selectedFechaByUser]
          ? selectedFechaByUser
          : fechaPizarra;

      const activeData = historialMap[fechaMostrar];
      if (activeData) {
        renderQuinielaTabla(fechaMostrar, activeData.filas, activeData.extractos);
      }

      if (fechaSelect) {
        const fechas = Object.keys(historialMap).sort((a, b) => parseFechaAR(b) - parseFechaAR(a));
        if (fechas.length > 0) {
          fechaSelect.innerHTML = fechas
            .map(
              (f) =>
                `<option value="${f}">📅 ${f === fechaPizarra ? `Hoy (${f})` : f}</option>`
            )
            .join('');
          fechaSelect.value = fechaMostrar;
        }
      }

      // Evalúa aciertos SIEMPRE contra las cabezas de la jornada activa de hoy (fechaPizarra)
      aciertosState.fecha = fechaPizarra;
      aciertosState.filasHoy = historialMap[fechaPizarra]?.filas || [];
      latestHistorialStatsMap = { ...historialMap };
      evaluarYRenderizarAciertos();
      renderSalidoresYAtrasados();
      if (typeof window.__ezelarRefreshBoletaChecker === 'function') {
        window.__ezelarRefreshBoletaChecker();
      }
    } catch {
      // Si se abre como archivo local (file://), mantiene los valores por defecto del HTML.
    }
  };

  await loadResultados();

  // Refresca resultados automáticamente al volver a la app/pestaña o cada 30 seg (tiempo real)
  let lastRefreshAt = Date.now();
  const minVisibilityGap = LIVE_RESULTS_API_URL ? 15000 : 45000;
  const pollMs = LIVE_RESULTS_API_URL ? 30000 : 5 * 60 * 1000;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastRefreshAt > minVisibilityGap) {
      lastRefreshAt = Date.now();
      loadResultados();
    }
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      lastRefreshAt = Date.now();
      loadResultados();
    }
  }, pollMs);
}

// Placa de Favoritos interactiva servida directo desde el repositorio (sin exponer Google Drive)
const FAVORITOS_HOTSPOT_SLOTS = [
  // Fila 1: 3 Chances Invertidas
  { group: 'chances_invertidas', index: 0, seccion: '3 Chances Invertidas', left: 3.0, top: 18.5, width: 30.6, height: 10.1 },
  { group: 'chances_invertidas', index: 1, seccion: '3 Chances Invertidas', left: 34.8, top: 18.5, width: 30.4, height: 10.1 },
  { group: 'chances_invertidas', index: 2, seccion: '3 Chances Invertidas', left: 66.4, top: 18.5, width: 30.4, height: 10.1 },
  // Fila 2: Los Elegidos de la Casa
  { group: 'elegidos', index: 0, seccion: 'Los Elegidos de la Casa', left: 3.0, top: 33.1, width: 30.6, height: 10.1 },
  { group: 'elegidos', index: 1, seccion: 'Los Elegidos de la Casa', left: 34.8, top: 33.1, width: 30.4, height: 10.1 },
  { group: 'elegidos', index: 2, seccion: 'Los Elegidos de la Casa', left: 66.4, top: 33.1, width: 30.4, height: 10.1 },
  // Fila 3: El Rescate y La Fija
  { group: 'rescate', index: -1, seccion: 'El Rescate', left: 3.0, top: 47.6, width: 46.4, height: 10.1 },
  { group: 'fija', index: -1, seccion: 'La Fija', left: 50.5, top: 47.6, width: 46.3, height: 10.1 },
  // Fila 4: Consejos de la Suerte
  { group: 'consejos', index: 0, seccion: 'Consejos de la Suerte', left: 3.0, top: 62.9, width: 30.6, height: 10.1 },
  { group: 'consejos', index: 1, seccion: 'Consejos de la Suerte', left: 34.8, top: 62.9, width: 30.4, height: 10.1 },
  { group: 'consejos', index: 2, seccion: 'Consejos de la Suerte', left: 66.4, top: 62.9, width: 30.4, height: 10.1 },
  // Fila 5: Consejo Extra (Unidad + 3 números)
  { group: 'unidad', index: -1, seccion: 'Unidad · Consejo Extra', left: 3.0, top: 77.7, width: 22.8, height: 8.6 },
  { group: 'extra', index: 0, seccion: 'Consejo Extra', left: 26.8, top: 77.7, width: 22.6, height: 8.6 },
  { group: 'extra', index: 1, seccion: 'Consejo Extra', left: 50.5, top: 77.7, width: 22.6, height: 8.6 },
  { group: 'extra', index: 2, seccion: 'Consejo Extra', left: 74.0, top: 77.7, width: 22.8, height: 8.6 },
];

function extractFavoritoItem(data, slot) {
  if (!data) return null;
  if (slot.group === 'unidad') {
    const num = typeof data.unidad === 'object' ? data.unidad?.numero : data.unidad;
    return num !== undefined && num !== null ? { numero: String(num), significado: 'UNIDAD' } : null;
  }
  if (slot.index === -1) {
    const entry = data[slot.group];
    if (!entry) return null;
    return typeof entry === 'object'
      ? { numero: String(entry.numero || ''), significado: String(entry.significado || '') }
      : { numero: String(entry), significado: '' };
  }
  const arr = data[slot.group];
  if (!Array.isArray(arr) || !arr[slot.index]) return null;
  const entry = arr[slot.index];
  return typeof entry === 'object'
    ? { numero: String(entry.numero || ''), significado: String(entry.significado || '') }
    : { numero: String(entry), significado: '' };
}

// Pegá acá la URL /exec de tu Google Apps Script apuntando a G:\Mi unidad\Quiniela\favoritos:
const FAVORITOS_API_URL = '';

function initFavoritos() {
  const btn = document.getElementById('favoritosZoomBtn');
  const lightbox = document.getElementById('favoritosLightbox');
  const closeBtn = document.getElementById('lightboxClose');
  const mainImg = document.getElementById('favoritosImg');
  const modalImg = document.getElementById('lightboxImg');
  const mainHotspots = document.getElementById('favoritosHotspots');
  const modalHotspots = document.getElementById('lightboxHotspots');

  if (mainImg && modalImg) {
    const freshSrc = `assets/favoritos-hoy.jpg?v=${Date.now()}`;
    mainImg.src = freshSrc;
    modalImg.src = freshSrc;
    if (FAVORITOS_API_URL) {
      fetch(`${FAVORITOS_API_URL}?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.url) {
            mainImg.src = d.url;
            modalImg.src = d.url;
          }
        })
        .catch(() => {});
    }
  }

  const close = () => {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
  };

  const renderHotspots = (container, data) => {
    if (!container || !data) return;
    container.innerHTML = '';
    FAVORITOS_HOTSPOT_SLOTS.forEach((slot) => {
      const item = extractFavoritoItem(data, slot);
      if (!item || !item.numero) return;

      const labelParts = [item.numero];
      if (item.significado && item.significado !== 'UNIDAD') labelParts.push(item.significado);
      const metaLabel = item.significado && item.significado !== 'UNIDAD'
        ? `${item.significado} · ${slot.seccion}`
        : slot.seccion;

      const spot = document.createElement('button');
      spot.type = 'button';
      spot.className = 'fav-hotspot';
      spot.setAttribute('data-fav-slot', `${slot.group}_${slot.index}`);
      spot.style.left = `${slot.left}%`;
      spot.style.top = `${slot.top}%`;
      spot.style.width = `${slot.width}%`;
      spot.style.height = `${slot.height}%`;
      const baseAria = `Cargar el ${labelParts.join(' — ')} (${slot.seccion}) en la calculadora`;
      const baseTitle = `Tocá para calcular el ${item.numero} (${metaLabel})`;
      spot.setAttribute('data-base-aria', baseAria);
      spot.setAttribute('data-base-title', baseTitle);
      spot.setAttribute('aria-label', baseAria);
      spot.title = baseTitle;

      const tip = document.createElement('span');
      tip.className = 'fav-hotspot__tip';
      tip.textContent = `Calcular ${item.numero} →`;
      spot.appendChild(tip);

      spot.addEventListener('click', (e) => {
        e.stopPropagation();
        close();
        if (typeof window.__ezelarLoadCalculo === 'function') {
          window.__ezelarLoadCalculo(item.numero, metaLabel);
        }
      });

      container.appendChild(spot);
    });
  };

  fetch(`favoritos.json?v=${Date.now()}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;
      aciertosState.favoritosData = data;
      renderHotspots(mainHotspots, data);
      renderHotspots(modalHotspots, data);
      evaluarYRenderizarAciertos();
    })
    .catch(() => {});

  if (!lightbox || !closeBtn) return;

  const openLightbox = () => {
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  };

  if (btn) btn.addEventListener('click', openLightbox);

  closeBtn.addEventListener('click', close);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lightbox.hidden) close();
  });
}

/* =========================================================
   PWA: Service Worker, Instalación inteligente y Mis Alertas
   ========================================================= */

let pwaToastTimer = null;

function showPwaToast(message) {
  const toast = document.getElementById('pwaToast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  if (pwaToastTimer) clearTimeout(pwaToastTimer);
  pwaToastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

function isRunningStandalone() {
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true ||
    document.referrer.includes('android-app://')
  );
}

function isIOSDevice() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isAndroidDevice() {
  return /android/i.test(navigator.userAgent);
}

function syncBodyScrollLock() {
  const openLightbox = document.getElementById('favoritosLightbox');
  const openHoroscopo = document.getElementById('horoscopoLightbox');
  const anyModalOpen =
    Array.from(document.querySelectorAll('.pwa-modal')).some((m) => !m.hidden) ||
    (openLightbox && !openLightbox.hidden) ||
    (openHoroscopo && !openHoroscopo.hidden);
  document.body.style.overflow = anyModalOpen ? 'hidden' : '';
}

function openPwaModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.hidden = false;
  syncBodyScrollLock();
  const closeBtn = modal.querySelector('.pwa-modal__close');
  if (closeBtn) closeBtn.focus();
}

function closePwaModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  syncBodyScrollLock();
}

function initModalDismissHandlers() {
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePwaModal(btn.getAttribute('data-close-modal'));
    });
  });

  document.querySelectorAll('.pwa-modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closePwaModal(modal.id);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.pwa-modal').forEach((modal) => {
      if (!modal.hidden) closePwaModal(modal.id);
    });
  });
}

function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      })
      .catch(() => {
        // Sin soporte o bloqueado por entorno local.
      });
  });
}

function initPwaInstall() {
  let deferredPrompt = null;

  const primaryInstallBtns = document.querySelectorAll('[data-install-primary]');
  const footerInstallBtn = document.getElementById('footerInstallBtn');
  const footerShareBtn = document.getElementById('footerShareBtn');
  const alreadyBanner = document.getElementById('installAlreadyBanner');
  const alertsIphoneNote = document.getElementById('alertsIphoneNote');
  const alertsOpenInstallBtn = document.getElementById('alertsOpenInstallBtn');
  const tabIosBtn = document.getElementById('tabIosBtn');
  const tabAndroidBtn = document.getElementById('tabAndroidBtn');
  const stepsIos = document.getElementById('installStepsIos');
  const stepsAndroid = document.getElementById('installStepsAndroid');

  const selectPlatformTab = (platform) => {
    const showAndroid = platform === 'android';
    if (tabIosBtn && tabAndroidBtn && stepsIos && stepsAndroid) {
      tabIosBtn.classList.toggle('is-active', !showAndroid);
      tabIosBtn.setAttribute('aria-selected', String(!showAndroid));
      tabAndroidBtn.classList.toggle('is-active', showAndroid);
      tabAndroidBtn.setAttribute('aria-selected', String(showAndroid));
      stepsIos.hidden = showAndroid;
      stepsAndroid.hidden = !showAndroid;
    }
  };

  if (tabIosBtn) tabIosBtn.addEventListener('click', () => selectPlatformTab('ios'));
  if (tabAndroidBtn) tabAndroidBtn.addEventListener('click', () => selectPlatformTab('android'));

  const updateStandaloneUI = () => {
    const standalone = isRunningStandalone();
    document.body.classList.toggle('is-standalone', standalone);
    primaryInstallBtns.forEach((btn) => {
      btn.hidden = standalone;
    });
    if (alreadyBanner) alreadyBanner.hidden = !standalone;
    if (alertsIphoneNote) alertsIphoneNote.hidden = standalone;
    if (alertsOpenInstallBtn) alertsOpenInstallBtn.hidden = standalone;
  };

  updateStandaloneUI();

  if (window.matchMedia) {
    const standaloneMq = window.matchMedia('(display-mode: standalone)');
    if (typeof standaloneMq.addEventListener === 'function') {
      standaloneMq.addEventListener('change', updateStandaloneUI);
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updateStandaloneUI();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    document.body.classList.add('is-standalone');
    primaryInstallBtns.forEach((btn) => {
      btn.hidden = true;
    });
    if (alreadyBanner) alreadyBanner.hidden = false;
    if (alertsIphoneNote) alertsIphoneNote.hidden = true;
    if (alertsOpenInstallBtn) alertsOpenInstallBtn.hidden = true;
    closePwaModal('installModal');
    showPwaToast('✓ ¡App EZE-LAR instalada en tu pantalla de inicio!');
  });

  const handleInstallAction = async (preferredPlatform) => {
    if (deferredPrompt && !isRunningStandalone()) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          primaryInstallBtns.forEach((btn) => {
            btn.hidden = true;
          });
          showPwaToast('✓ Instalando App EZE-LAR...');
          return;
        }
      } catch {
        deferredPrompt = null;
      }
    }

    const targetTab =
      preferredPlatform || (isAndroidDevice() && !isIOSDevice() ? 'android' : 'ios');
    selectPlatformTab(targetTab);
    openPwaModal('installModal');
  };

  primaryInstallBtns.forEach((btn) => {
    btn.addEventListener('click', () => handleInstallAction());
  });

  if (footerInstallBtn) {
    footerInstallBtn.addEventListener('click', () => handleInstallAction());
  }

  if (alertsOpenInstallBtn) {
    alertsOpenInstallBtn.addEventListener('click', () => {
      closePwaModal('alertsModal');
      handleInstallAction('ios');
    });
  }

  if (footerShareBtn) {
    footerShareBtn.addEventListener('click', async () => {
      const shareData = {
        title: 'Agencia Oficial EZE-LAR',
        text: 'Mirá los resultados de hoy y los pozos estimados en Agencia Oficial EZE-LAR (Ituzaingó).',
        url: window.location.href,
      };
      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(window.location.href);
        showPwaToast('✓ Enlace copiado para compartir');
      } catch {
        window.prompt('Copiá este enlace para compartir:', window.location.href);
      }
    });
  }
}

function initAlertsModal() {
  const STORAGE_KEY = 'ezelar_alerts_prefs_v1';
  const VALID_LOTERIAS = [
    'ciudad',
    'provincia',
    'santafe',
    'cordoba',
    'entrerios',
    'montevideo',
  ];
  const VALID_TURNOS = ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'];

  const createDefaultPrefs = () => ({
    pozosEspeciales: false,
    quini6: false,
    lotoPlus: false,
    quiniela: {
      loterias: [],
      turnos: [],
    },
    updatedAt: null,
  });

  const normalizePrefs = (raw) => {
    const base = createDefaultPrefs();
    if (!raw || typeof raw !== 'object') return base;
    base.pozosEspeciales = Boolean(raw.pozosEspeciales);
    base.quini6 = Boolean(raw.quini6);
    base.lotoPlus = Boolean(raw.lotoPlus);
    if (raw.quiniela && typeof raw.quiniela === 'object') {
      base.quiniela.loterias = Array.isArray(raw.quiniela.loterias)
        ? Array.from(new Set(raw.quiniela.loterias.filter((l) => VALID_LOTERIAS.includes(l))))
        : [];
      base.quiniela.turnos = Array.isArray(raw.quiniela.turnos)
        ? Array.from(new Set(raw.quiniela.turnos.filter((t) => VALID_TURNOS.includes(t))))
        : [];
    }
    base.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;
    return base;
  };

  const loadPrefs = () => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return createDefaultPrefs();
      return normalizePrefs(JSON.parse(saved));
    } catch {
      return createDefaultPrefs();
    }
  };

  const clonePrefs = (p) => ({
    pozosEspeciales: p.pozosEspeciales,
    quini6: p.quini6,
    lotoPlus: p.lotoPlus,
    quiniela: {
      loterias: [...p.quiniela.loterias],
      turnos: [...p.quiniela.turnos],
    },
    updatedAt: p.updatedAt,
  });

  const buildOneSignalTags = (p) => {
    const tags = {
      alert_pozos: p.pozosEspeciales ? '1' : '0',
      alert_quini6: p.quini6 ? '1' : '0',
      alert_lotoplus: p.lotoPlus ? '1' : '0',
      alert_quiniela:
        p.quiniela.loterias.length > 0 && p.quiniela.turnos.length > 0 ? '1' : '0',
    };
    VALID_LOTERIAS.forEach((lot) => {
      tags[`q_lot_${lot}`] = p.quiniela.loterias.includes(lot) ? '1' : '0';
    });
    VALID_TURNOS.forEach((tur) => {
      tags[`q_tur_${tur}`] = p.quiniela.turnos.includes(tur) ? '1' : '0';
    });
    return tags;
  };

  let currentPrefs = loadPrefs();
  const listeners = new Set();
  let syncAdapter = null;

  const toggleInputs = document.querySelectorAll('[data-alert-toggle]');
  const loteriaChips = document.querySelectorAll('[data-quiniela-loteria]');
  const turnoChips = document.querySelectorAll('[data-quiniela-turno]');
  const summaryEl = document.getElementById('alertsSummary');
  const feedbackEl = document.getElementById('alertsFeedback');
  const hintEl = document.getElementById('alertsQuinielaHint');
  const saveBtn = document.getElementById('saveAlertsBtn');
  const headerAlertsBtn = document.getElementById('openAlertsHeaderBtn');

  const countActiveAlerts = (p) => {
    let count = 0;
    if (p.pozosEspeciales) count += 1;
    if (p.quini6) count += 1;
    if (p.lotoPlus) count += 1;
    if (p.quiniela.loterias.length > 0 && p.quiniela.turnos.length > 0) count += 1;
    return count;
  };

  const renderAlertsUI = () => {
    toggleInputs.forEach((input) => {
      const key = input.getAttribute('data-alert-toggle');
      const checked = Boolean(currentPrefs[key]);
      input.checked = checked;
      const card = input.closest('.alert-switch-card');
      if (card) card.classList.toggle('is-checked', checked);
    });

    loteriaChips.forEach((chip) => {
      const val = chip.getAttribute('data-quiniela-loteria');
      const selected = currentPrefs.quiniela.loterias.includes(val);
      chip.classList.toggle('is-selected', selected);
      chip.setAttribute('aria-pressed', String(selected));
    });

    turnoChips.forEach((chip) => {
      const val = chip.getAttribute('data-quiniela-turno');
      const selected = currentPrefs.quiniela.turnos.includes(val);
      chip.classList.toggle('is-selected', selected);
      chip.setAttribute('aria-pressed', String(selected));
    });

    if (hintEl) {
      const hasLot = currentPrefs.quiniela.loterias.length > 0;
      const hasTur = currentPrefs.quiniela.turnos.length > 0;
      if (hasLot && !hasTur) {
        hintEl.textContent = '👆 Elegí también al menos un turno (por ejemplo, Matutina o Nocturna).';
        hintEl.hidden = false;
      } else if (!hasLot && hasTur) {
        hintEl.textContent = '👆 Elegí también al menos una lotería (por ejemplo, Provincia o Ciudad).';
        hintEl.hidden = false;
      } else {
        hintEl.hidden = true;
      }
    }

    const totalActive = countActiveAlerts(currentPrefs);
    if (summaryEl) {
      if (totalActive === 0) {
        summaryEl.textContent = 'Todavía no elegiste avisos';
      } else if (totalActive === 1) {
        summaryEl.textContent = 'Tenés 1 tipo de aviso elegido';
      } else {
        summaryEl.textContent = `Tenés ${totalActive} tipos de avisos elegidos`;
      }
    }

    if (headerAlertsBtn) {
      headerAlertsBtn.classList.toggle('has-alerts', totalActive > 0);
    }
  };

  const persistAndNotify = (notifyExternal = false) => {
    currentPrefs.updatedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentPrefs));
    } catch {
      // Si el navegador bloquea localStorage (modo privado estricto), sigue funcionando en memoria.
    }

    renderAlertsUI();

    const snapshot = clonePrefs(currentPrefs);
    const tags = buildOneSignalTags(snapshot);

    if (notifyExternal) {
      listeners.forEach((cb) => {
        try {
          cb(snapshot, tags);
        } catch {
          // Ignorar errores en listeners externos.
        }
      });

      if (typeof syncAdapter === 'function') {
        try {
          syncAdapter(snapshot, tags);
        } catch {
          // Ignorar errores del adaptador externo.
        }
      }

      window.dispatchEvent(
        new CustomEvent('ezelar:alerts-updated', {
          detail: { preferences: snapshot, tags },
        })
      );
    }

    return snapshot;
  };

  toggleInputs.forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.getAttribute('data-alert-toggle');
      currentPrefs[key] = input.checked;
      if (feedbackEl) feedbackEl.hidden = true;
      persistAndNotify(false);
    });
  });

  loteriaChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const val = chip.getAttribute('data-quiniela-loteria');
      const idx = currentPrefs.quiniela.loterias.indexOf(val);
      if (idx >= 0) {
        currentPrefs.quiniela.loterias.splice(idx, 1);
      } else {
        currentPrefs.quiniela.loterias.push(val);
      }
      if (feedbackEl) feedbackEl.hidden = true;
      persistAndNotify(false);
    });
  });

  turnoChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const val = chip.getAttribute('data-quiniela-turno');
      const idx = currentPrefs.quiniela.turnos.indexOf(val);
      if (idx >= 0) {
        currentPrefs.quiniela.turnos.splice(idx, 1);
      } else {
        currentPrefs.quiniela.turnos.push(val);
      }
      if (feedbackEl) feedbackEl.hidden = true;
      persistAndNotify(false);
    });
  });

  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      persistAndNotify(true);
      if (feedbackEl) {
        feedbackEl.textContent = '✓ ¡Guardado!';
        feedbackEl.hidden = false;
      }
      setTimeout(() => {
        closePwaModal('alertsModal');
        showPwaToast('✓ ¡Listo! Guardamos tus preferencias de alertas.');
      }, 650);
    });
  }

  document.querySelectorAll('[data-open-alerts]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (feedbackEl) feedbackEl.hidden = true;
      renderAlertsUI();
      openPwaModal('alertsModal');
    });
  });

  renderAlertsUI();

  // API limpia lista para conectar OneSignal en la siguiente etapa
  window.EZELAR_ALERTS = {
    storageKey: STORAGE_KEY,
    version: 1,
    getPreferences() {
      return clonePrefs(currentPrefs);
    },
    savePreferences(nextPrefs) {
      currentPrefs = normalizePrefs(nextPrefs);
      return persistAndNotify(true);
    },
    resetPreferences() {
      currentPrefs = createDefaultPrefs();
      return persistAndNotify(true);
    },
    getOneSignalTags() {
      return buildOneSignalTags(currentPrefs);
    },
    onChange(callback) {
      if (typeof callback !== 'function') return () => {};
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    setSyncAdapter(adapterFn) {
      syncAdapter = typeof adapterFn === 'function' ? adapterFn : null;
    },
    openModal() {
      if (feedbackEl) feedbackEl.hidden = true;
      renderAlertsUI();
      openPwaModal('alertsModal');
    },
    closeModal() {
      closePwaModal('alertsModal');
    },
  };
}

function initAppSplash() {
  const splash = document.getElementById('appSplash');
  const state = window.__EZELAR_SPLASH_STATE;
  if (!splash) return;

  if (!state || !state.active) {
    document.documentElement.classList.remove('splash-active');
    splash.hidden = true;
    return;
  }

  let dismissed = false;
  const dismissSplash = () => {
    if (dismissed) return;
    dismissed = true;
    if (window.__EZELAR_SPLASH_FAILSAFE) {
      clearTimeout(window.__EZELAR_SPLASH_FAILSAFE);
      window.__EZELAR_SPLASH_FAILSAFE = null;
    }
    splash.classList.add('is-leaving');
    setTimeout(() => {
      document.documentElement.classList.remove('splash-active');
      splash.hidden = true;
    }, 380);
  };

  const elapsed = Date.now() - (state.startedAt || Date.now());
  const targetDuration = 1200;
  const maxBeforeFade = 1420;
  const remaining = Math.max(120, Math.min(targetDuration - elapsed, maxBeforeFade - elapsed));

  setTimeout(dismissSplash, remaining);
}

function initBadgeFitCheck() {
  const badge = document.querySelector('.badge-official');
  const parent = badge?.closest('.hero__content');
  if (!badge || !parent) return;

  const checkFit = () => {
    badge.classList.remove('is-hidden-wrap');
    if (window.getComputedStyle(badge).display === 'none') return;
    const fitsSingleLine = badge.scrollWidth <= parent.clientWidth;
    badge.classList.toggle('is-hidden-wrap', !fitsSingleLine);
  };

  checkFit();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(checkFit).catch(() => {});
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(checkFit).observe(parent);
  } else {
    window.addEventListener('resize', checkFit);
  }
}

function initCalculadora() {
  const tabDirecta = document.getElementById('tabDirecta');
  const tabRedoblona = document.getElementById('tabRedoblona');
  const panelDirecta = document.getElementById('panelDirecta');
  const panelRedoblona = document.getElementById('panelRedoblona');
  const refTabDirecta = document.getElementById('refTabDirecta');
  const refTabRedoblona = document.getElementById('refTabRedoblona');
  const refPanelDirecta = document.getElementById('refPanelDirecta');
  const refPanelRedoblona = document.getElementById('refPanelRedoblona');
  const numInput = document.getElementById('calcNumero');
  const cifrasHint = document.getElementById('calcCifrasHint');
  const ubicSelect = document.getElementById('calcUbicacion');
  const redoNum1 = document.getElementById('calcRedoNum1');
  const redoAlc1 = document.getElementById('calcRedoAlc1');
  const redoNum2 = document.getElementById('calcRedoNum2');
  const redoAlc2 = document.getElementById('calcRedoAlc2');
  const montoInput = document.getElementById('calcMonto');
  const montoChips = document.querySelectorAll('[data-calc-monto]');
  const invertBtn = document.getElementById('calcInvertBtn');
  const premioTotalEl = document.getElementById('calcPremioTotal');
  const premioDetalleEl = document.getElementById('calcPremioDetalle');
  const waBtn = document.getElementById('calcWaBtn');

  if (!tabDirecta || !tabRedoblona || !premioTotalEl) return;

  let mode = 'directa';
  // Tabla oficial de pagos según Jugando Online (por cada $1 apostado)
  const TABLA_DIRECTA = {
    1: { 1: 7 },
    2: { 1: 70, 5: 14, 10: 7, 20: 3.5 },
    3: { 1: 600, 5: 120, 10: 60, 20: 30 },
    4: { 1: 3500, 5: 700, 10: 350, 20: 175 },
  };
  const TABLA_REDOBLONA = {
    '1-5': 1280,
    '1-10': 640,
    '1-20': 336.84,
    '5-5': 256,
    '5-10': 128,
    '5-20': 64,
    '10-10': 64,
    '10-20': 32,
    '20-20': 16,
  };
  const NOMBRE_CIFRAS = {
    1: '1 cifra (Unidad)',
    2: '2 cifras (Ambo)',
    3: '3 cifras (Terno)',
    4: '4 cifras (Cuaterno)',
  };
  const UBIC_LABEL = { '1': 'a la cabeza', '5': 'a los 5', '10': 'a los 10', '20': 'a los 20' };
  const REDO_LABEL = {
    '1-5': 'Cabeza / 5',
    '1-10': 'Cabeza / 10',
    '1-20': 'Cabeza / 20',
    '5-5': '5 c/ 5',
    '5-10': '5 c/ 10',
    '5-20': '5 c/ 20',
    '10-10': '10 c/ 10',
    '10-20': '10 c/ 20',
    '20-20': '20 c/ 20',
  };

  const formatMoney = (val) => {
    const clean = Math.round((Number(val) + Number.EPSILON) * 100) / 100;
    const hasCents = Math.abs(clean - Math.round(clean)) > 0.001;
    return `$${clean.toLocaleString('es-AR', {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: hasCents ? 2 : 0,
    })}`;
  };

  const formatMult = (m) => {
    const clean = Math.round((Number(m) + Number.EPSILON) * 100) / 100;
    const hasCents = Math.abs(clean - Math.round(clean)) > 0.001;
    return clean.toLocaleString('es-AR', {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: hasCents ? 2 : 0,
    });
  };

  const updateCalc = () => {
    const monto = Math.max(0, Number(montoInput?.value) || 0);

    if (mode === 'directa') {
      const cleanNum = (numInput?.value || '').replace(/\D/g, '').slice(0, 4);
      if (numInput && numInput.value !== cleanNum) numInput.value = cleanNum;
      const cifras = Math.min(4, Math.max(1, cleanNum.length || 2));

      // En Quiniela oficial, 1 cifra solo se juega a la Cabeza (7x)
      if (ubicSelect) {
        Array.from(ubicSelect.options).forEach((opt) => {
          opt.disabled = cifras === 1 && Number(opt.value) !== 1;
        });
        if (cifras === 1 && Number(ubicSelect.value) !== 1) {
          ubicSelect.value = '1';
        }
      }

      if (cifrasHint) {
        if (!cleanNum.length) {
          cifrasHint.textContent = 'Ingresá 1 a 4 dígitos para calcular';
        } else if (cifras === 1) {
          cifrasHint.textContent = `Detectado: ${NOMBRE_CIFRAS[cifras]} · Solo a la cabeza`;
        } else {
          const sueno = getSuenoByLastTwo(cleanNum);
          cifrasHint.textContent = sueno
            ? `Detectado: ${NOMBRE_CIFRAS[cifras]} · 🌙 ${sueno.num} — ${sueno.nombre}`
            : `Detectado: ${NOMBRE_CIFRAS[cifras]}`;
        }
      }

      const alcance = cifras === 1 ? 1 : Number(ubicSelect?.value) || 1;
      const mult = TABLA_DIRECTA[cifras]?.[alcance] ?? 0;
      const premio = monto * mult;

      premioTotalEl.textContent = formatMoney(premio);
      if (premioDetalleEl) {
        premioDetalleEl.textContent = `${cifras} ${cifras === 1 ? 'cifra' : 'cifras'} ${UBIC_LABEL[String(alcance)]} · Paga ${formatMult(mult)}x`;
      }
      if (waBtn) {
        const numTxt = cleanNum || 'mi número';
        const msg = `Hola EZE-LAR, quiero consultar por el ${numTxt} ${UBIC_LABEL[String(alcance)]} (${formatMoney(monto)})`;
        waBtn.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
      }
    } else {
      const n1 = (redoNum1?.value || '').replace(/\D/g, '').slice(0, 2);
      const n2 = (redoNum2?.value || '').replace(/\D/g, '').slice(0, 2);
      if (redoNum1 && redoNum1.value !== n1) redoNum1.value = n1;
      if (redoNum2 && redoNum2.value !== n2) redoNum2.value = n2;

      const a1 = Number(redoAlc1?.value) || 1;
      const minA2 = a1 === 1 ? 5 : a1;
      if (redoAlc2) {
        Array.from(redoAlc2.options).forEach((opt) => {
          opt.disabled = Number(opt.value) < minA2;
        });
        if (Number(redoAlc2.value) < minA2) {
          redoAlc2.value = String(minA2);
        }
      }
      const a2 = Math.max(minA2, Number(redoAlc2?.value) || 10);
      const comboKey = `${a1}-${a2}`;
      const mult = TABLA_REDOBLONA[comboKey] ?? 0;
      const premio = monto * mult;

      premioTotalEl.textContent = formatMoney(premio);
      if (premioDetalleEl) {
        premioDetalleEl.textContent = `Redoblona ${REDO_LABEL[comboKey] || comboKey} · Paga ${formatMult(mult)}x`;
      }
      if (waBtn) {
        const msg = `Hola EZE-LAR, quiero consultar una redoblona ${REDO_LABEL[comboKey] || comboKey} al ${n1 || 'XX'} y ${n2 || 'YY'} (${formatMoney(monto)})`;
        waBtn.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
      }
    }

    if (montoChips.length) {
      const currentMonto = Number(montoInput?.value) || 0;
      montoChips.forEach((chip) => {
        chip.classList.toggle('is-active', Number(chip.getAttribute('data-calc-monto')) === currentMonto);
      });
    }
  };

  const setRefMode = (nextRefMode) => {
    const isDir = nextRefMode === 'directa';
    if (refTabDirecta) {
      refTabDirecta.classList.toggle('is-active', isDir);
      refTabDirecta.setAttribute('aria-selected', String(isDir));
    }
    if (refTabRedoblona) {
      refTabRedoblona.classList.toggle('is-active', !isDir);
      refTabRedoblona.setAttribute('aria-selected', String(!isDir));
    }
    if (refPanelDirecta) refPanelDirecta.hidden = !isDir;
    if (refPanelRedoblona) refPanelRedoblona.hidden = isDir;
  };

  const setMode = (nextMode) => {
    mode = nextMode;
    const isDir = mode === 'directa';
    tabDirecta.classList.toggle('is-active', isDir);
    tabDirecta.setAttribute('aria-selected', String(isDir));
    tabRedoblona.classList.toggle('is-active', !isDir);
    tabRedoblona.setAttribute('aria-selected', String(!isDir));
    if (panelDirecta) panelDirecta.hidden = !isDir;
    if (panelRedoblona) panelRedoblona.hidden = isDir;
    setRefMode(mode);
    updateCalc();
  };

  tabDirecta.addEventListener('click', () => setMode('directa'));
  tabRedoblona.addEventListener('click', () => setMode('redoblona'));
  if (refTabDirecta) refTabDirecta.addEventListener('click', () => setRefMode('directa'));
  if (refTabRedoblona) refTabRedoblona.addEventListener('click', () => setRefMode('redoblona'));

  if (invertBtn && numInput) {
    invertBtn.addEventListener('click', () => {
      const clean = (numInput.value || '').replace(/\D/g, '').slice(0, 4);
      if (clean.length < 2) {
        showPwaToast('Ingresá al menos 2 cifras para invertir el número.');
        return;
      }
      const reversed = clean.split('').reverse().join('');
      if (reversed === clean) {
        showPwaToast(`El ${clean} es capicúa: al invertirlo queda igual.`);
        return;
      }
      numInput.value = reversed;
      updateCalc();
    });
  }

  montoChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const val = chip.getAttribute('data-calc-monto');
      if (montoInput && val) {
        montoInput.value = val;
        updateCalc();
      }
    });
  });
  [numInput, ubicSelect, redoNum1, redoAlc1, redoNum2, redoAlc2, montoInput].forEach((el) => {
    if (el) {
      el.addEventListener('input', updateCalc);
      el.addEventListener('change', updateCalc);
    }
  });
  updateCalc();

  window.__ezelarLoadCalculo = (numero, metaLabel) => {
    const clean = String(numero || '').replace(/\D/g, '').slice(0, 4);
    if (!clean) return;
    setMode('directa');
    if (numInput) numInput.value = clean;
    updateCalc();

    const section = document.getElementById('calculadora');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const calcCard = section?.querySelector('.calc-card');
    if (calcCard) {
      calcCard.classList.remove('is-highlighted');
      void calcCard.offsetWidth;
      calcCard.classList.add('is-highlighted');
      setTimeout(() => calcCard.classList.remove('is-highlighted'), 2000);
    }
    const toastTxt = metaLabel
      ? `🎯 Número ${clean} (${metaLabel}) cargado en la calculadora`
      : `🎯 Número ${clean} cargado en la calculadora`;
    showPwaToast(toastTxt);
  };
}

const TABLA_SUENOS = [
  { num: '00', nombre: 'Huevos', sinonimos: 'huevo' },
  { num: '01', nombre: 'Agua', sinonimos: 'rio mar' },
  { num: '02', nombre: 'Niño', sinonimos: 'bebe chico nene criatura' },
  { num: '03', nombre: 'San Cono', sinonimos: 'santo' },
  { num: '04', nombre: 'La Cama', sinonimos: 'dormir colchon' },
  { num: '05', nombre: 'Gato', sinonimos: 'felino michi' },
  { num: '06', nombre: 'Perro', sinonimos: 'cachorro mascota' },
  { num: '07', nombre: 'Revólver', sinonimos: 'arma pistola tiro' },
  { num: '08', nombre: 'Incendio', sinonimos: 'fuego quemar' },
  { num: '09', nombre: 'Arroyo', sinonimos: 'riacho corriente' },
  { num: '10', nombre: 'La Leche', sinonimos: 'canon cañon lacteo' },
  { num: '11', nombre: 'Minero', sinonimos: 'palito mina' },
  { num: '12', nombre: 'Soldado', sinonimos: 'militar ejercito' },
  { num: '13', nombre: 'La Yeta', sinonimos: 'mala suerte' },
  { num: '14', nombre: 'Borracho', sinonimos: 'ebrio alcohol' },
  { num: '15', nombre: 'Niña Bonita', sinonimos: 'chica joven quince' },
  { num: '16', nombre: 'Anillo', sinonimos: 'alianza compromiso' },
  { num: '17', nombre: 'Desgracia', sinonimos: 'accidente tragedia' },
  { num: '18', nombre: 'Sangre', sinonimos: 'herida rojo' },
  { num: '19', nombre: 'Pescado', sinonimos: 'pez pesca' },
  { num: '20', nombre: 'La Fiesta', sinonimos: 'festejo baile cumpleanos' },
  { num: '21', nombre: 'La Mujer', sinonimos: 'dama esposa senora' },
  { num: '22', nombre: 'El Loco', sinonimos: 'locura demente' },
  { num: '23', nombre: 'Cocinero', sinonimos: 'mariposa cocina chef' },
  { num: '24', nombre: 'Caballo', sinonimos: 'yegua potro' },
  { num: '25', nombre: 'Gallina', sinonimos: 'pollo ave' },
  { num: '26', nombre: 'La Misa', sinonimos: 'iglesia rezar' },
  { num: '27', nombre: 'El Peine', sinonimos: 'pelo cabello cepillo' },
  { num: '28', nombre: 'El Cerro', sinonimos: 'montana sierra' },
  { num: '29', nombre: 'San Pedro', sinonimos: 'santo llave cielo' },
  { num: '30', nombre: 'Santa Rosa', sinonimos: 'tormenta santa' },
  { num: '31', nombre: 'La Luz', sinonimos: 'sol lampara brillo' },
  { num: '32', nombre: 'Dinero', sinonimos: 'plata billete moneda guita efectivo sueldo' },
  { num: '33', nombre: 'Cristo', sinonimos: 'jesus cruz dios' },
  { num: '34', nombre: 'Cabeza', sinonimos: 'craneo mente' },
  { num: '35', nombre: 'Pajarito', sinonimos: 'pajaro ave volar' },
  { num: '36', nombre: 'Manteca', sinonimos: 'mantequilla' },
  { num: '37', nombre: 'Dentista', sinonimos: 'dientes muela eucaliptus' },
  { num: '38', nombre: 'Piedras', sinonimos: 'aceite roca' },
  { num: '39', nombre: 'Lluvia', sinonimos: 'tormenta agua paraguas' },
  { num: '40', nombre: 'Cura', sinonimos: 'sacerdote padre' },
  { num: '41', nombre: 'Cucho', sinonimos: 'cuchillo faca puñal' },
  { num: '42', nombre: 'Zapatilla', sinonimos: 'zapatos calzado joyas' },
  { num: '43', nombre: 'Balcón', sinonimos: 'ventana terraza' },
  { num: '44', nombre: 'La Cárcel', sinonimos: 'preso prision rejas' },
  { num: '45', nombre: 'El Vino', sinonimos: 'bebida copa uva' },
  { num: '46', nombre: 'Tomates', sinonimos: 'tomate verdura' },
  { num: '47', nombre: 'Muerto', sinonimos: 'fallecido difunto muerte' },
  { num: '48', nombre: 'Muerto que habla', sinonimos: 'difunto fantasma espiritu' },
  { num: '49', nombre: 'La Carne', sinonimos: 'asado bife' },
  { num: '50', nombre: 'El Pan', sinonimos: 'panaderia comida' },
  { num: '51', nombre: 'Serrucho', sinonimos: 'sierra herramienta carpintero' },
  { num: '52', nombre: 'Madre e Hijo', sinonimos: 'mama madre hijo familia' },
  { num: '53', nombre: 'El Barco', sinonimos: 'buque nave mar' },
  { num: '54', nombre: 'La Vaca', sinonimos: 'vaca ganado campo' },
  { num: '55', nombre: 'La Música', sinonimos: 'gallegos cancion instrumento' },
  { num: '56', nombre: 'La Caída', sinonimos: 'caer tropiezo golpe' },
  { num: '57', nombre: 'El Jorobado', sinonimos: 'joroba espalda' },
  { num: '58', nombre: 'Ahogado', sinonimos: 'ahogarse agua' },
  { num: '59', nombre: 'Las Plantas', sinonimos: 'planta arbol jardin hojas' },
  { num: '60', nombre: 'La Virgen', sinonimos: 'maria santa' },
  { num: '61', nombre: 'Escopeta', sinonimos: 'rifle arma caza' },
  { num: '62', nombre: 'Inundación', sinonimos: 'agua lluvia desborde' },
  { num: '63', nombre: 'Casamiento', sinonimos: 'boda novios matrimonio' },
  { num: '64', nombre: 'Llanto', sinonimos: 'llorar lagrimas tristeza' },
  { num: '65', nombre: 'El Cazador', sinonimos: 'caza' },
  { num: '66', nombre: 'Lombrices', sinonimos: 'gusano lombriz' },
  { num: '67', nombre: 'Mordida', sinonimos: 'vibora serpiente morder' },
  { num: '68', nombre: 'Sobrinos', sinonimos: 'sobrino familia' },
  { num: '69', nombre: 'Vicios', sinonimos: 'vicio' },
  { num: '70', nombre: 'Muerto Sueño', sinonimos: 'dormir sueno muerto' },
  { num: '71', nombre: 'Excremento', sinonimos: 'caca bosta' },
  { num: '72', nombre: 'Sorpresa', sinonimos: 'regalo asombro' },
  { num: '73', nombre: 'Hospital', sinonimos: 'clinica sanatorio enfermo' },
  { num: '74', nombre: 'Gente Negra', sinonimos: 'negro personas' },
  { num: '75', nombre: 'Los Besos', sinonimos: 'beso payaso amor' },
  { num: '76', nombre: 'Las Llamas', sinonimos: 'fuego incendio llama' },
  { num: '77', nombre: 'Piernas de Mujer', sinonimos: 'piernas pierna' },
  { num: '78', nombre: 'Ramera', sinonimos: 'prostituta' },
  { num: '79', nombre: 'Ladrón', sinonimos: 'robo chorro asalto' },
  { num: '80', nombre: 'La Bocha', sinonimos: 'pelota bochas bola' },
  { num: '81', nombre: 'Las Flores', sinonimos: 'flor ramo rosa' },
  { num: '82', nombre: 'La Pelea', sinonimos: 'discusion lucha golpe' },
  { num: '83', nombre: 'Mal Tiempo', sinonimos: 'tormenta viento clima' },
  { num: '84', nombre: 'La Iglesia', sinonimos: 'templo capilla' },
  { num: '85', nombre: 'Linterna', sinonimos: 'luz foco' },
  { num: '86', nombre: 'El Humo', sinonimos: 'cigarrillo fuego nube' },
  { num: '87', nombre: 'Los Piojos', sinonimos: 'piojo insectos' },
  { num: '88', nombre: 'El Papa', sinonimos: 'vaticano iglesia' },
  { num: '89', nombre: 'La Rata', sinonimos: 'raton roedor' },
  { num: '90', nombre: 'El Miedo', sinonimos: 'susto terror temor' },
  { num: '91', nombre: 'Excusado', sinonimos: 'bano baño inodoro pintor' },
  { num: '92', nombre: 'El Médico', sinonimos: 'doctor medicina salud' },
  { num: '93', nombre: 'Enamorado', sinonimos: 'amor pareja novio novia' },
  { num: '94', nombre: 'Cementerio', sinonimos: 'tumba sepultura' },
  { num: '95', nombre: 'Anteojos', sinonimos: 'lentes gafas vista' },
  { num: '96', nombre: 'Marido', sinonimos: 'esposo pareja' },
  { num: '97', nombre: 'La Mesa', sinonimos: 'comedor mueble' },
  { num: '98', nombre: 'Lavandera', sinonimos: 'lavandero lavar ropa' },
  { num: '99', nombre: 'Hermanos', sinonimos: 'hermano hermana familia' },
];

function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getSuenoByLastTwo(numStr) {
  const digits = String(numStr || '').replace(/\D/g, '');
  if (digits.length < 2) return null;
  const last2 = digits.slice(-2);
  return TABLA_SUENOS.find((item) => item.num === last2) || null;
}

function initBuscadorSuenos() {
  const input = document.getElementById('suenosInput');
  const clearBtn = document.getElementById('suenosClearBtn');
  const resultsEl = document.getElementById('suenosResults');
  const toggleAllBtn = document.getElementById('suenosToggleAllBtn');
  const fullTableEl = document.getElementById('suenosFullTable');
  const quickChips = document.querySelectorAll('[data-sueno-query]');

  if (!input || !resultsEl) return;

  const renderRows = (items, extraNoteByNum = null) => {
    if (!items.length) {
      resultsEl.innerHTML =
        '<p class="suenos-empty">No encontramos coincidencias. Probá otra palabra o un número del 00 al 99.</p>';
      return;
    }

    resultsEl.innerHTML = items
      .map((item) => {
        const note = extraNoteByNum ? extraNoteByNum(item) : '';
        return `
          <div class="sueno-row">
            <div class="sueno-row__left">
              <span class="sueno-badge">${item.num}</span>
              <div class="sueno-info">
                <strong>${item.nombre}</strong>
                ${note ? `<small>${note}</small>` : ''}
              </div>
            </div>
            <button
              type="button"
              class="sueno-calc-btn"
              data-sueno-calc="${item.num}"
              data-sueno-label="${item.nombre}"
            >
              🧮 Calcular
            </button>
          </div>
        `;
      })
      .join('');

    resultsEl.querySelectorAll('[data-sueno-calc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = btn.getAttribute('data-sueno-calc');
        const label = btn.getAttribute('data-sueno-label');
        if (typeof window.__ezelarLoadCalculo === 'function') {
          window.__ezelarLoadCalculo(num, label);
        }
      });
    });
  };

  const renderSearch = () => {
    const raw = input.value.trim();
    if (clearBtn) clearBtn.hidden = raw.length === 0;

    if (!raw) {
      resultsEl.innerHTML =
        '<p class="suenos-empty">Escribí una palabra (ej. vaca, perro, plata) o un número (ej. 54, 754) para ver su significado.</p>';
      return;
    }

    if (/^\d+$/.test(raw)) {
      if (raw.length >= 3) {
        const last2 = raw.slice(-2);
        const match = TABLA_SUENOS.find((s) => s.num === last2);
        renderRows(match ? [match] : [], () => `Últimas 2 cifras de ${raw}`);
        return;
      }
      if (raw.length === 2) {
        const match = TABLA_SUENOS.find((s) => s.num === raw);
        renderRows(match ? [match] : []);
        return;
      }
      const padded = raw.padStart(2, '0');
      const exact = TABLA_SUENOS.find((s) => s.num === padded);
      const others = TABLA_SUENOS.filter((s) => s.num !== padded && s.num.endsWith(raw)).slice(0, 5);
      renderRows(exact ? [exact, ...others] : others);
      return;
    }

    const q = normalizeSearchText(raw);
    const matches = TABLA_SUENOS.filter((item) => {
      const nameNorm = normalizeSearchText(item.nombre);
      const sinNorm = normalizeSearchText(item.sinonimos || '');
      return nameNorm.includes(q) || sinNorm.includes(q);
    }).sort((a, b) => {
      const aName = normalizeSearchText(a.nombre);
      const bName = normalizeSearchText(b.nombre);
      const aStarts = aName.startsWith(q) || aName.includes(` ${q}`);
      const bStarts = bName.startsWith(q) || bName.includes(` ${q}`);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      return Number(a.num) - Number(b.num);
    });

    renderRows(matches.slice(0, 8));
  };

  input.addEventListener('input', renderSearch);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      renderSearch();
      input.focus();
    });
  }

  quickChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      input.value = chip.getAttribute('data-sueno-query') || '';
      renderSearch();
    });
  });

  let fullTableRendered = false;
  if (toggleAllBtn && fullTableEl) {
    toggleAllBtn.addEventListener('click', () => {
      const willShow = fullTableEl.hidden;
      if (willShow && !fullTableRendered) {
        fullTableEl.innerHTML = TABLA_SUENOS.map(
          (item) => `
            <div class="sueno-mini">
              <div class="sueno-mini__left">
                <span class="sueno-mini__num">${item.num}</span>
                <span class="sueno-mini__name">${item.nombre}</span>
              </div>
              <button
                type="button"
                class="sueno-mini__btn"
                data-sueno-full-calc="${item.num}"
                data-sueno-full-label="${item.nombre}"
                title="Calcular el ${item.num} (${item.nombre})"
                aria-label="Calcular ${item.num} ${item.nombre}"
              >
                🧮
              </button>
            </div>
          `
        ).join('');

        fullTableEl.querySelectorAll('[data-sueno-full-calc]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const num = btn.getAttribute('data-sueno-full-calc');
            const label = btn.getAttribute('data-sueno-full-label');
            if (typeof window.__ezelarLoadCalculo === 'function') {
              window.__ezelarLoadCalculo(num, label);
            }
          });
        });
        fullTableRendered = true;
      }

      fullTableEl.hidden = !willShow;
      toggleAllBtn.setAttribute('aria-expanded', String(willShow));
      toggleAllBtn.textContent = willShow
        ? '🔼 Ocultar tabla completa (00 al 99)'
        : '📖 Ver tabla completa (00 al 99)';
    });
  }

  renderSearch();
}

function initGeneradorAzar() {
  const numberEl = document.getElementById('azarNumber');
  const labelEl = document.getElementById('azarLabel');
  const suenoEl = document.getElementById('azarSueno');
  const feedbackEl = document.getElementById('azarFeedback');
  const calcBtn = document.getElementById('azarCalcBtn');
  const cifraBtns = document.querySelectorAll('[data-azar-cifras]');

  if (!numberEl || !cifraBtns.length) return;

  let currentNum = '';
  let addedPrefixLen = 0;

  const randomDigits = (count) => {
    let out = '';
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(count);
      window.crypto.getRandomValues(buf);
      for (let i = 0; i < count; i += 1) {
        out += String(buf[i] % 10);
      }
      return out;
    }
    for (let i = 0; i < count; i += 1) {
      out += String(Math.floor(Math.random() * 10));
    }
    return out;
  };

  const renderAzar = (feedbackMsg = '') => {
    if (!currentNum) {
      numberEl.textContent = '—';
      if (labelEl) labelEl.textContent = 'Tocá una opción para tirar';
      if (suenoEl) suenoEl.hidden = true;
      if (feedbackEl) feedbackEl.hidden = true;
      if (calcBtn) calcBtn.disabled = true;
      return;
    }

    if (addedPrefixLen > 0) {
      const addedPart = currentNum.slice(0, addedPrefixLen);
      const basePart = currentNum.slice(addedPrefixLen);
      numberEl.innerHTML = `<span class="azar-digits__added">${addedPart}</span><span class="azar-digits__base">${basePart}</span>`;
    } else {
      numberEl.textContent = currentNum;
    }

    const len = currentNum.length;
    if (labelEl) {
      labelEl.textContent =
        len === 1 ? 'Número generado · 1 cifra' : `Número generado · ${len} cifras`;
    }

    cifraBtns.forEach((btn) => {
      const n = Number(btn.getAttribute('data-azar-cifras'));
      btn.classList.toggle('is-active', n === len);
    });

    const sueno = getSuenoByLastTwo(currentNum);
    if (suenoEl) {
      if (sueno) {
        suenoEl.textContent = `🌙 ${sueno.num} — ${sueno.nombre}`;
        suenoEl.hidden = false;
      } else {
        suenoEl.hidden = true;
      }
    }

    if (feedbackEl) {
      if (feedbackMsg) {
        feedbackEl.textContent = feedbackMsg;
        feedbackEl.hidden = false;
      } else {
        feedbackEl.hidden = true;
      }
    }

    if (calcBtn) calcBtn.disabled = false;
  };

  cifraBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.getAttribute('data-azar-cifras'));
      if (!Number.isInteger(n) || n < 1 || n > 4) return;

      if (currentNum === '') {
        currentNum = randomDigits(n);
        addedPrefixLen = 0;
        renderAzar('');
        return;
      }

      if (n <= currentNum.length) {
        const prev = currentNum;
        let next = randomDigits(n);
        if (next === prev) {
          next = randomDigits(n);
        }
        currentNum = next;
        addedPrefixLen = 0;
        renderAzar('');
        return;
      }

      // n > currentNum.length: completar adelante agregando (n - currentNum.length) dígitos al azar
      const prev = currentNum;
      const prefix = randomDigits(n - currentNum.length);
      currentNum = prefix + prev;
      addedPrefixLen = prefix.length;
      renderAzar(`✨ Completamos tu ${prev} a ${n} cifras · Tocá de nuevo para tirar otro`);
    });
  });

  if (calcBtn) {
    calcBtn.addEventListener('click', () => {
      if (!currentNum) return;
      const sueno = getSuenoByLastTwo(currentNum);
      const label = sueno ? `${sueno.nombre} · Azar` : 'Número al azar';
      if (typeof window.__ezelarLoadCalculo === 'function') {
        window.__ezelarLoadCalculo(currentNum, label);
      }
    });
  }

  renderAzar();
}

const HOROSCOPO_DEFAULT = {
  semanaLunes: '30/11/2026',
  fuente: 'Generación semanal automática EZE-LAR',
  signos: [
    { signo: 'Aries', simbolo: '♈', numeros: ['94', '00', '82'] },
    { signo: 'Tauro', simbolo: '♉', numeros: ['33', '72', '42'] },
    { signo: 'Géminis', simbolo: '♊', numeros: ['07', '09', '92'] },
    { signo: 'Cáncer', simbolo: '♋', numeros: ['79', '88', '15'] },
    { signo: 'Leo', simbolo: '♌', numeros: ['85', '77', '28'] },
    { signo: 'Virgo', simbolo: '♍', numeros: ['64', '66', '65'] },
    { signo: 'Libra', simbolo: '♎', numeros: ['05', '59', '87'] },
    { signo: 'Escorpio', simbolo: '♏', numeros: ['81', '30', '53'] },
    { signo: 'Sagitario', simbolo: '♐', numeros: ['83', '76', '38'] },
    { signo: 'Capricornio', simbolo: '♑', numeros: ['51', '99', '58'] },
    { signo: 'Acuario', simbolo: '♒', numeros: ['23', '35', '78'] },
    { signo: 'Piscis', simbolo: '♓', numeros: ['43', '34', '41'] },
  ],
};

function initHoroscopo() {
  const gridEl = document.getElementById('horoscopoGrid');
  const modalGridEl = document.getElementById('horoscopoModalGrid');
  const zoomBtn = document.getElementById('horoscopoZoomBtn');
  const lightbox = document.getElementById('horoscopoLightbox');
  const closeBtn = document.getElementById('horoscopoLightboxClose');

  if (!gridEl) return;

  const closeModal = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    syncBodyScrollLock();
  };

  const openModal = () => {
    if (!lightbox) return;
    lightbox.hidden = false;
    syncBodyScrollLock();
  };

  const HP_ROW_TOPS = [22.65, 33.98, 45.31, 56.64, 67.97, 79.3];
  const HP_LEFT_COLS = [4.45, 19.15, 33.85];
  const HP_RIGHT_COLS = [53.3, 68.05, 82.8];
  const HP_SLOT_W = 13.0;
  const HP_SLOT_H = 4.0;

  const renderGrid = (container, signos) => {
    if (!container || !Array.isArray(signos)) return;
    container.innerHTML = signos
      .map((item, idx) => {
        const row = Math.floor(idx / 2);
        const side = idx % 2;
        const topPct = HP_ROW_TOPS[row] ?? 22.65;
        const cols = side === 0 ? HP_LEFT_COLS : HP_RIGHT_COLS;
        return (item.numeros || [])
          .slice(0, 3)
          .map((num, numIdx) => {
            const leftPct = cols[numIdx] ?? cols[0];
            return `
              <button
                type="button"
                class="hp-num-btn hp-num-btn--slot"
                style="top:${topPct}%;left:${leftPct}%;width:${HP_SLOT_W}%;height:${HP_SLOT_H}%;"
                data-horoscopo-num="${num}"
                data-horoscopo-signo="${item.signo}"
                data-base-title="Calcular el ${num} (${item.signo})"
                data-base-aria="Calcular el ${num} de ${item.signo}"
                title="Calcular el ${num} (${item.signo})"
                aria-label="Calcular el ${num} de ${item.signo}"
              >
                ${num}
              </button>
            `;
          })
          .join('');
      })
      .join('');

    container.querySelectorAll('[data-horoscopo-num]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const num = btn.getAttribute('data-horoscopo-num');
        const signo = btn.getAttribute('data-horoscopo-signo') || 'Horóscopo';
        const sueno = getSuenoByLastTwo(num);
        const label = sueno ? `${signo} · ${sueno.nombre}` : signo;
        closeModal();
        if (typeof window.__ezelarLoadCalculo === 'function') {
          window.__ezelarLoadCalculo(num, label);
        }
      });
    });
  };

  const applyData = (data) => {
    const signos = Array.isArray(data?.signos) && data.signos.length === 12 ? data.signos : HOROSCOPO_DEFAULT.signos;
    aciertosState.horoscopoSignos = signos;
    renderGrid(gridEl, signos);
    renderGrid(modalGridEl, signos);
    evaluarYRenderizarAciertos();
  };

  applyData(HOROSCOPO_DEFAULT);

  fetch(`horoscopo.json?v=${Date.now()}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.signos) && data.signos.length === 12) {
        applyData(data);
      }
    })
    .catch(() => {});

  if (zoomBtn) zoomBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !lightbox.hidden) closeModal();
    });
  }
}

function initCompartirCabezas() {
  const btn = document.getElementById('shareCabezasBtn');
  if (!btn) return;

  btn.addEventListener('click', () => {
    const TURNOS_SHORT = [
      { key: 'previa', label: 'Previa' },
      { key: 'primera', label: 'Primera' },
      { key: 'matutina', label: 'Matutina' },
      { key: 'vespertina', label: 'Vespertina' },
      { key: 'nocturna', label: 'Nocturna' },
    ];

    const lines = [];
    (currentRenderedFilas || []).forEach((fila) => {
      const parts = [];
      TURNOS_SHORT.forEach((t) => {
        const val = String(fila?.[t.key] || '').trim();
        if (/^\d{4}$/.test(val)) {
          parts.push(`${t.label} ${val}`);
        }
      });
      if (parts.length > 0) {
        lines.push(`• *${fila.loteria}:* ${parts.join(' · ')}`);
      }
    });

    if (lines.length === 0) {
      showPwaToast('Todavía no hay cabezas cargadas para compartir en esta fecha.');
      return;
    }

    const fechaLabel = currentRenderedFecha || getFechaPizarraAR();
    const msg = [
      `📋 *Cabezas de Quiniela — ${fechaLabel}*`,
      'Agencia Oficial EZE-LAR · Ituzaingó',
      '',
      ...lines,
      '',
      '🔎 Ver los 20 premios y pozos en vivo:',
      'https://agenciaezelar.com.ar/',
    ].join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  });
}

async function cargarEstadisticasHistoricas() {
  try {
    const res = await fetch(`estadisticas.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (json && typeof json === 'object' && json.jornadas && typeof json.jornadas === 'object') {
      estadisticasHistoricasData = json;
    }
  } catch {
    // Si no está disponible, utiliza el historial cargado de resultados.json
  }
  renderSalidoresYAtrasados();
}

function buildMergedJornadasMap() {
  const merged = {};

  // 1. Base histórica permanente desde estadisticas.json (sin límite de días)
  const histJornadas = estadisticasHistoricasData?.jornadas;
  if (histJornadas && typeof histJornadas === 'object') {
    Object.entries(histJornadas).forEach(([rawFecha, loteriasObj]) => {
      const f = normalizarFechaStr(rawFecha);
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(f) || esDiaSinQuiniela(f)) return;
      if (!loteriasObj || typeof loteriasObj !== 'object') return;
      merged[f] = {};
      Object.entries(loteriasObj).forEach(([loteria, turnosObj]) => {
        if (!turnosObj || typeof turnosObj !== 'object') return;
        const cleanTurnos = {};
        TURNOS_CRONOLOGICOS.forEach((t) => {
          const val = String(turnosObj[t.key] || '').trim();
          if (/^\d{4}$/.test(val)) cleanTurnos[t.key] = val;
        });
        if (Object.keys(cleanTurnos).length > 0) {
          merged[f][loteria] = cleanTurnos;
        }
      });
    });
  }

  // 2. Fusiona en memoria cualquier jornada o cabeza nueva de hoy desde resultados.json
  Object.entries(latestHistorialStatsMap || {}).forEach(([rawFecha, entry]) => {
    const f = normalizarFechaStr(rawFecha);
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(f) || esDiaSinQuiniela(f)) return;
    const filas = Array.isArray(entry?.filas) ? entry.filas : [];
    filas.forEach((fila) => {
      if (!fila?.loteria) return;
      TURNOS_CRONOLOGICOS.forEach((t) => {
        const val = String(fila?.[t.key] || '').trim();
        if (/^\d{4}$/.test(val)) {
          if (!merged[f]) merged[f] = {};
          if (!merged[f][fila.loteria]) merged[f][fila.loteria] = {};
          merged[f][fila.loteria][t.key] = val;
        }
      });
    });
  });

  return merged;
}

function renderSalidoresYAtrasados() {
  const metaEl = document.getElementById('statsMeta');
  const salidoresEl = document.getElementById('statsSalidoresList');
  const atrasadosEl = document.getElementById('statsAtrasadosList');
  const selectEl = document.getElementById('statsLoteriaSelect');
  if (!salidoresEl || !atrasadosEl) return;

  const loteriaFiltro = selectEl ? selectEl.value : 'todas';
  const jornadasMap = buildMergedJornadasMap();

  const fechasValidas = Object.keys(jornadasMap)
    .filter((f) => !esDiaSinQuiniela(f))
    .sort((a, b) => parseFechaAR(b) - parseFechaAR(a))
    .filter((f) => {
      const loteriasObj = jornadasMap[f] || {};
      return Object.entries(loteriasObj).some(([loteria, turnosObj]) => {
        if (loteriaFiltro !== 'todas' && loteria !== loteriaFiltro) return false;
        return TURNOS_CRONOLOGICOS.some((t) => /^\d{4}$/.test(String(turnosObj?.[t.key] || '').trim()));
      });
    });

  const totalJornadas = fechasValidas.length;
  if (totalJornadas === 0) {
    if (metaEl) metaEl.textContent = 'Todavía no hay jornadas con cabezas registradas para esta selección.';
    salidoresEl.innerHTML = '<p class="stats-empty">Sin datos suficientes todavía.</p>';
    atrasadosEl.innerHTML = '<p class="stats-empty">Sin datos suficientes todavía.</p>';
    return;
  }

  const counts = {};
  const lastSeenIdx = {};
  for (let i = 0; i < 100; i += 1) {
    const k = String(i).padStart(2, '0');
    counts[k] = 0;
    lastSeenIdx[k] = Infinity;
  }

  let totalCabezas = 0;
  fechasValidas.forEach((fechaKey, dayIdx) => {
    const loteriasObj = jornadasMap[fechaKey] || {};
    Object.entries(loteriasObj).forEach(([loteria, turnosObj]) => {
      if (loteriaFiltro !== 'todas' && loteria !== loteriaFiltro) return;
      TURNOS_CRONOLOGICOS.forEach((t) => {
        const val = String(turnosObj?.[t.key] || '').trim();
        if (/^\d{4}$/.test(val)) {
          const term = val.slice(-2);
          counts[term] += 1;
          if (dayIdx < lastSeenIdx[term]) {
            lastSeenIdx[term] = dayIdx;
          }
          totalCabezas += 1;
        }
      });
    });
  });

  if (metaEl) {
    const desdeFecha =
      (estadisticasHistoricasData?.desde && normalizarFechaStr(estadisticasHistoricasData.desde)) ||
      fechasValidas[fechasValidas.length - 1];
    const scopeTxt = loteriaFiltro === 'todas' ? 'todas las loterías' : loteriaFiltro;
    const jornTxt = totalJornadas === 1 ? '1 jornada' : `${totalJornadas} jornadas`;
    metaEl.textContent = `Histórico acumulado desde el ${desdeFecha} · ${jornTxt} · ${totalCabezas} cabezas (${scopeTxt}). Tocá cualquier número para calcularlo.`;
  }

  const allKeys = Object.keys(counts);

  const topSalidores = allKeys
    .filter((k) => counts[k] > 0)
    .sort((a, b) => {
      if (counts[b] !== counts[a]) return counts[b] - counts[a];
      if (lastSeenIdx[a] !== lastSeenIdx[b]) return lastSeenIdx[a] - lastSeenIdx[b];
      return Number(a) - Number(b);
    })
    .slice(0, 8);

  const topAtrasados = allKeys
    .slice()
    .sort((a, b) => {
      if (lastSeenIdx[b] !== lastSeenIdx[a]) return lastSeenIdx[b] - lastSeenIdx[a];
      if (counts[a] !== counts[b]) return counts[a] - counts[b];
      return Number(a) - Number(b);
    })
    .slice(0, 8);

  const bindStatsClicks = (container) => {
    container.querySelectorAll('[data-stat-num]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = btn.getAttribute('data-stat-num');
        const label = btn.getAttribute('data-stat-label');
        if (typeof window.__ezelarLoadCalculo === 'function') {
          window.__ezelarLoadCalculo(num, label);
        }
      });
    });
  };

  const maxSalidorCount = topSalidores.length ? Math.max(1, counts[topSalidores[0]]) : 1;

  salidoresEl.innerHTML = topSalidores
    .map((num) => {
      const sueno = getSuenoByLastTwo(num);
      const nombre = sueno ? sueno.nombre : '';
      const c = counts[num];
      const veces = c === 1 ? '1 vez' : `${c} veces`;
      const filledBars = Math.max(1, Math.min(5, Math.round((c / maxSalidorCount) * 5)));
      const barsHtml = Array.from(
        { length: 5 },
        (_, i) => `<span class="${i < filledBars ? 'is-on' : ''}"></span>`
      ).join('');
      return `
        <button type="button" class="stats-item stats-item--hot" data-stat-num="${num}" data-stat-label="${nombre}">
          <span class="stats-item__left">
            <span class="stats-item__num">${num}</span>
            <span class="stats-item__name">${nombre}</span>
          </span>
          <span class="stats-item__metric stats-item__metric--hot">
            <span class="stats-hot__top">
              <span>${veces}</span>
              <span class="stats-hot__signal" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            </span>
            <span class="stats-hot__bars" aria-hidden="true">${barsHtml}</span>
          </span>
        </button>
      `;
    })
    .join('');

  atrasadosEl.innerHTML = topAtrasados
    .map((num) => {
      const sueno = getSuenoByLastTwo(num);
      const nombre = sueno ? sueno.nombre : '';
      const idx = lastSeenIdx[num];
      let atrasoTxt;
      if (idx === Infinity) {
        atrasoTxt = `Sin salir en ${totalJornadas} ${totalJornadas === 1 ? 'jornada' : 'jornadas'}`;
      } else if (idx === 0) {
        atrasoTxt = 'Última jornada';
      } else {
        atrasoTxt = `Hace ${idx} ${idx === 1 ? 'jornada' : 'jornadas'}`;
      }
      return `
        <button type="button" class="stats-item stats-item--cold" data-stat-num="${num}" data-stat-label="${nombre}">
          <span class="stats-item__left">
            <span class="stats-item__num">${num}</span>
            <span class="stats-item__name">${nombre}</span>
          </span>
          <span class="stats-item__metric stats-item__metric--cold">
            <svg class="stats-cold__clock" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.8"/>
              <path d="M10 6v4.2l2.8 1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>${atrasoTxt}</span>
          </span>
        </button>
      `;
    })
    .join('');

  bindStatsClicks(salidoresEl);
  bindStatsClicks(atrasadosEl);
}

function initSalidoresYAtrasados() {
  const selectEl = document.getElementById('statsLoteriaSelect');
  if (selectEl) {
    selectEl.addEventListener('change', renderSalidoresYAtrasados);
  }
  cargarEstadisticasHistoricas();
}

function initBoletaChecker() {
  const tabQuini = document.getElementById('checkerTabQuini');
  const tabLoto = document.getElementById('checkerTabLoto');
  const sorteoBadge = document.getElementById('checkerSorteoBadge');
  const numInputs = Array.from(document.querySelectorAll('.checker-num-input'));
  const plusWrap = document.getElementById('checkerPlusWrap');
  const plusInput = document.getElementById('checkerPlusInput');
  const saveBtn = document.getElementById('checkerSaveBtn');
  const clearBtn = document.getElementById('checkerClearBtn');
  const saveStatus = document.getElementById('checkerSaveStatus');
  const resultsEl = document.getElementById('checkerResults');

  if (!tabQuini || !tabLoto || !numInputs.length || !resultsEl) return;

  const STORAGE_KEYS = {
    quini6: 'ezelar_boleta_quini6_v1',
    lotoplus: 'ezelar_boleta_lotoplus_v1',
  };

  let activeGame = 'quini6';

  const normalizeBall = (raw) => {
    const digits = String(raw || '').replace(/\D/g, '').slice(0, 2);
    if (!digits) return '';
    const n = Number(digits);
    if (!Number.isFinite(n) || n > 45) return '';
    return String(n).padStart(2, '0');
  };

  const loadSavedForGame = (game) => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS[game]);
      if (!raw) return { numeros: ['', '', '', '', '', ''], plus: '' };
      const parsed = JSON.parse(raw);
      const nums = Array.isArray(parsed?.numeros)
        ? Array.from({ length: 6 }, (_, i) => normalizeBall(parsed.numeros[i]))
        : ['', '', '', '', '', ''];
      const plus = parsed?.plus !== undefined ? String(parsed.plus).replace(/\D/g, '').slice(0, 1) : '';
      return { numeros: nums, plus };
    } catch {
      return { numeros: ['', '', '', '', '', ''], plus: '' };
    }
  };

  const setCheckerStatus = (msg, isError = false) => {
    if (!saveStatus) return;
    saveStatus.textContent = msg || '';
    saveStatus.classList.toggle('is-error', Boolean(isError && msg));
  };

  const flashInvalidInput = (el) => {
    if (!el) return;
    el.classList.remove('is-invalid');
    void el.offsetWidth;
    el.classList.add('is-invalid');
    setTimeout(() => el.classList.remove('is-invalid'), 900);
  };

  const isDuplicateInOtherInput = (currentIdx, normVal) => {
    if (!normVal) return false;
    return numInputs.some((other, otherIdx) => {
      if (otherIdx === currentIdx) return false;
      const otherNorm = normalizeBall(other.value);
      return otherNorm !== '' && otherNorm === normVal;
    });
  };

  const applySavedToInputs = () => {
    const saved = loadSavedForGame(activeGame);
    const seen = new Set();
    numInputs.forEach((inp, i) => {
      let val = saved.numeros[i] || '';
      if (val && seen.has(val)) val = '';
      if (val) seen.add(val);
      inp.value = val;
      inp.dataset.prevValid = val;
    });
    if (plusInput) plusInput.value = saved.plus || '';
    setCheckerStatus('');
  };

  const getUserNumbers = () => {
    const valid = [];
    const seen = new Set();
    numInputs.forEach((inp) => {
      const norm = normalizeBall(inp.value);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        valid.push(norm);
      }
    });
    return valid;
  };

  const renderCheck = () => {
    const gameData = latestResultadosRaw?.[activeGame];
    if (sorteoBadge) {
      sorteoBadge.textContent = gameData?.sorteo
        ? formatSorteoLabel(gameData.sorteo)
        : 'Último sorteo oficial';
    }

    const userNums = getUserNumbers();
    const userPlusRaw = plusInput ? plusInput.value.replace(/\D/g, '').slice(0, 1) : '';

    if (!gameData || !Array.isArray(gameData.modalidades)) {
      resultsEl.innerHTML = '<p class="checker-empty">Cargando el último sorteo oficial...</p>';
      return;
    }

    if (userNums.length === 0 && (activeGame !== 'lotoplus' || !userPlusRaw)) {
      resultsEl.innerHTML = `
        <div class="checker-empty">
          <div class="checker-empty__art" aria-hidden="true">
            <svg viewBox="0 0 80 64" fill="none">
              <defs>
                <linearGradient id="chkTicketGrad" x1="16" y1="12" x2="64" y2="52" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#FF6BA9"/>
                  <stop offset="100%" stop-color="#E11D74"/>
                </linearGradient>
              </defs>
              <circle cx="15" cy="17" r="2.2" fill="#FBBF24"/>
              <circle cx="66" cy="24" r="2" fill="#38BDF8"/>
              <circle cx="58" cy="49" r="2" fill="#F472B6"/>
              <path d="M22 45l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5 1.5-3Z" fill="#38BDF8"/>
              <path d="M57 9l1.2 2.4 2.4 1.2-2.4 1.2L57 16.2l-1.2-2.4-2.4-1.2 2.4-1.2L57 9Z" fill="#F59E0B"/>
              <g transform="rotate(-24 40 32)">
                <rect x="16" y="18" width="48" height="28" rx="6" fill="url(#chkTicketGrad)"/>
                <circle cx="16" cy="32" r="4.5" fill="#EFF5FF"/>
                <circle cx="64" cy="32" r="4.5" fill="#EFF5FF"/>
                <rect x="23" y="22.5" width="34" height="19" rx="3" stroke="#FFF0F7" stroke-opacity="0.7" stroke-width="1.3" stroke-dasharray="2.5 2.5"/>
                <path d="M40 25.5l1.9 3.9 4.3.6-3.1 3 .7 4.3L40 35.2l-3.8 2.1.7-4.3-3.1-3 4.3-.6L40 25.5Z" fill="#FFF0F7"/>
              </g>
            </svg>
          </div>
          <strong>Listo para controlar tu boleta</strong>
          <p>Ingresá tus 6 números para comparar al instante contra todas las modalidades del último sorteo oficial.</p>
          <span class="checker-empty__wait"><span class="checker-empty__spinner" aria-hidden="true"></span>Esperando tus números</span>
        </div>
      `;
      return;
    }

    const modalidadesToCheck =
      activeGame === 'quini6'
        ? buildQuini6ModalidadesConExtra(gameData.modalidades)
        : gameData.modalidades;

    const userSet = new Set(userNums);
    let html = modalidadesToCheck
      .map((mod) => {
        const isExtra = Boolean(mod.isExtra) || /premio\s*extra/i.test(String(mod?.nombre || ''));
        const oficiales = (mod.numeros || []).map((n) => String(n).padStart(2, '0'));
        const matches = oficiales.filter((n) => userSet.has(n));
        const hitCount = matches.length;
        const isPremioExtraWinner = isExtra && hitCount >= 6;
        const hitLabel = isPremioExtraWinner
          ? '🏆 ¡6 aciertos · Ganás Premio Extra!'
          : hitCount === 1
            ? '1 acierto'
            : `${hitCount} aciertos`;
        const matchesTxt = isExtra
          ? hitCount > 0
            ? `Suma Trad. + 2da + Rev. · Coinciden: ${matches.join(', ')}`
            : 'Suma Tradicional + La Segunda + Revancha · Sin coincidencias'
          : hitCount > 0
            ? `Coinciden: ${matches.join(', ')}`
            : 'Sin coincidencias';

        return `
          <div class="checker-row ${isExtra ? 'checker-row--extra' : ''} ${hitCount > 0 ? 'has-hits' : ''}">
            <div class="checker-row__info">
              <div class="checker-row__title">
                <strong>${mod.nombre}</strong>
                <span class="checker-hit-badge ${hitCount > 0 ? 'is-hit' : ''}">${hitLabel}</span>
              </div>
              <span class="checker-row__matches">${matchesTxt}</span>
            </div>
            <div class="balls ${isExtra ? 'balls--extra' : ''}">
              ${oficiales
                .map((n) => `<span class="${userSet.has(n) ? 'ball--hit' : ''}">${n}</span>`)
                .join('')}
            </div>
          </div>
        `;
      })
      .join('');

    if (activeGame === 'lotoplus' && gameData.numeroPlus !== undefined) {
      const plusOficialDigit = String(Number(gameData.numeroPlus));
      const plusOficialPad = String(gameData.numeroPlus).padStart(2, '0');
      if (userPlusRaw !== '') {
        const hitPlus = Number(userPlusRaw) === Number(gameData.numeroPlus);
        html += `
          <div class="checker-plus-status ${hitPlus ? 'is-hit' : ''}">
            ${
              hitPlus
                ? `✅ ¡Acertaste el Número Plus (${plusOficialPad})!`
                : `Número Plus oficial: ${plusOficialPad} · Tu Plus: ${userPlusRaw} (sin acierto)`
            }
          </div>
        `;
      } else {
        html += `
          <div class="checker-plus-status">
            Ingresá tu Número Plus (0 al 9) para completar el control · Oficial: <strong>${plusOficialPad}</strong>
          </div>
        `;
      }
    }

    resultsEl.innerHTML = html;
  };

  const setActiveGame = (game) => {
    activeGame = game;
    const isQuini = activeGame === 'quini6';
    tabQuini.classList.toggle('is-active', isQuini);
    tabQuini.setAttribute('aria-selected', String(isQuini));
    tabLoto.classList.toggle('is-active', !isQuini);
    tabLoto.setAttribute('aria-selected', String(!isQuini));
    if (plusWrap) plusWrap.hidden = isQuini;
    applySavedToInputs();
    renderCheck();
  };

  tabQuini.addEventListener('click', () => setActiveGame('quini6'));
  tabLoto.addEventListener('click', () => setActiveGame('lotoplus'));

  numInputs.forEach((inp, idx) => {
    inp.dataset.prevValid = inp.value || '';

    inp.addEventListener('keydown', (e) => {
      if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
        e.preventDefault();
        flashInvalidInput(inp);
        setCheckerStatus('Solo se permiten números del 00 al 45.', true);
      }
    });

    inp.addEventListener('input', () => {
      const raw = inp.value;
      const hadInvalidChar = /[^\d]/.test(raw);
      const digits = raw.replace(/\D/g, '').slice(0, 2);

      if (digits === '') {
        inp.value = '';
        inp.dataset.prevValid = '';
        if (hadInvalidChar) {
          flashInvalidInput(inp);
          setCheckerStatus('Solo se permiten números del 00 al 45.', true);
        } else {
          setCheckerStatus('');
        }
        renderCheck();
        return;
      }

      const numVal = Number(digits);
      if (digits.length === 2 && (!Number.isFinite(numVal) || numVal < 0 || numVal > 45)) {
        const fallback = inp.dataset.prevValid || '';
        inp.value = fallback;
        flashInvalidInput(inp);
        setCheckerStatus('Solo se permiten números del 00 al 45.', true);
        renderCheck();
        return;
      }

      if (digits.length === 2) {
        const norm = String(numVal).padStart(2, '0');
        if (isDuplicateInOtherInput(idx, norm)) {
          inp.value = '';
          inp.dataset.prevValid = '';
          flashInvalidInput(inp);
          setCheckerStatus(`El número ${norm} ya está ingresado. Elegí otro.`, true);
          renderCheck();
          return;
        }
      }

      if (inp.value !== digits) inp.value = digits;
      inp.dataset.prevValid = digits;
      setCheckerStatus('');
      renderCheck();
      if (digits.length === 2 && idx < numInputs.length - 1) {
        numInputs[idx + 1].focus();
      }
    });

    inp.addEventListener('blur', () => {
      if (!inp.value.trim()) {
        inp.value = '';
        inp.dataset.prevValid = '';
        renderCheck();
        return;
      }
      const norm = normalizeBall(inp.value);
      if (!norm) {
        inp.value = '';
        inp.dataset.prevValid = '';
        flashInvalidInput(inp);
        setCheckerStatus('Solo se permiten números del 00 al 45.', true);
        renderCheck();
        return;
      }
      if (isDuplicateInOtherInput(idx, norm)) {
        inp.value = '';
        inp.dataset.prevValid = '';
        flashInvalidInput(inp);
        setCheckerStatus(`El número ${norm} ya está ingresado. Elegí otro.`, true);
        renderCheck();
        return;
      }
      inp.value = norm;
      inp.dataset.prevValid = norm;
      renderCheck();
    });
  });

  if (plusInput) {
    plusInput.addEventListener('keydown', (e) => {
      if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
        e.preventDefault();
        flashInvalidInput(plusInput);
        setCheckerStatus('El Número Plus debe ser un dígito del 0 al 9.', true);
      }
    });
    plusInput.addEventListener('input', () => {
      const raw = plusInput.value;
      const hadInvalidChar = /[^\d]/.test(raw);
      const d = raw.replace(/\D/g, '').slice(0, 1);
      if (plusInput.value !== d) plusInput.value = d;
      if (hadInvalidChar) {
        flashInvalidInput(plusInput);
        setCheckerStatus('El Número Plus debe ser un dígito del 0 al 9.', true);
      } else {
        setCheckerStatus('');
      }
      renderCheck();
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const seen = new Set();
      const formatted = numInputs.map((inp) => {
        let norm = normalizeBall(inp.value);
        if (norm && seen.has(norm)) norm = '';
        if (norm) seen.add(norm);
        inp.value = norm;
        inp.dataset.prevValid = norm;
        return norm;
      });
      const plusVal = plusInput ? plusInput.value.replace(/\D/g, '').slice(0, 1) : '';
      if (activeGame === 'lotoplus' && plusVal === '') {
        flashInvalidInput(plusInput);
        setCheckerStatus('Ingresá tu Número Plus (0 al 9) para guardar tu jugada de Loto Plus.', true);
        if (plusInput) plusInput.focus();
        renderCheck();
        return;
      }
      try {
        window.localStorage.setItem(
          STORAGE_KEYS[activeGame],
          JSON.stringify({ numeros: formatted, plus: plusVal })
        );
        setCheckerStatus('✓ Jugada guardada en este dispositivo', false);
        showPwaToast(
          activeGame === 'quini6'
            ? '💾 Jugada de Quini 6 guardada'
            : '💾 Jugada de Loto Plus guardada'
        );
      } catch {
        showPwaToast('No se pudo guardar en este modo de navegación.');
      }
      renderCheck();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      numInputs.forEach((inp) => {
        inp.value = '';
        inp.dataset.prevValid = '';
      });
      if (plusInput) plusInput.value = '';
      try {
        window.localStorage.removeItem(STORAGE_KEYS[activeGame]);
      } catch {
        // Ignorar
      }
      setCheckerStatus('');
      renderCheck();
    });
  }

  window.__ezelarRefreshBoletaChecker = renderCheck;
  setActiveGame('quini6');
}

function initBackToTop() {
  const btn = document.getElementById('backToTopBtn');
  if (!btn) return;

  const toggle = () => {
    const visible = window.scrollY >= 320;
    btn.classList.toggle('is-visible', visible);
    btn.setAttribute('aria-hidden', String(!visible));
    btn.tabIndex = visible ? 0 : -1;
  };

  window.addEventListener('scroll', toggle, { passive: true });
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  toggle();
}

function initPushNotifications() {
  const TEST_MODE_KEY = 'ezelar_push_test_mode';
  const LOCAL_OPTIN_KEY = 'ezelar_push_pozos_optin';
  const DEFAULT_WA_URL =
    'https://wa.me/5491139551160?text=Hola%2C%20quiero%20hacer%20mi%20jugada%20para%20el%20sorteo%20de%20hoy';

  const openAlertsBtns = Array.from(document.querySelectorAll('[data-open-alerts]'));
  const testBanner = document.getElementById('pushTestBanner');
  const exitTestBtn = document.getElementById('pushExitTestBtn');
  const masterToggle = document.getElementById('pushPozosToggle');
  const statusBadge = document.getElementById('pushStatusBadge');
  const inlineFeedback = document.getElementById('pushPozosFeedback');
  const localTestBtn = document.getElementById('pushLocalTestBtn');
  const iphoneNote = document.getElementById('alertsIphoneNote');

  const isIosDevice = () =>
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const isStandalonePwa = () =>
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  const setFeedback = (text, tone = '') => {
    if (!inlineFeedback) return;
    if (!text) {
      inlineFeedback.hidden = true;
      inlineFeedback.textContent = '';
      inlineFeedback.className = 'push-inline-feedback';
      return;
    }
    inlineFeedback.textContent = text;
    inlineFeedback.className = `push-inline-feedback${tone ? ` is-${tone}` : ''}`;
    inlineFeedback.hidden = false;
  };

  const setStatusBadge = (text, tone = '') => {
    if (!statusBadge) return;
    statusBadge.textContent = text;
    statusBadge.className = `push-status-pill${tone ? ` is-${tone}` : ''}`;
    openAlertsBtns.forEach((btn) => {
      btn.classList.toggle('has-alerts', tone === 'active');
    });
  };

  // Detectar flag de pruebas en URL (?pushTest=1 / ?pushTest=0) y persistir en localStorage
  const params = new URLSearchParams(window.location.search);
  const urlFlag = params.get('pushTest');
  let isTestMode = false;
  try {
    if (urlFlag === '1') {
      window.localStorage.setItem(TEST_MODE_KEY, '1');
    } else if (urlFlag === '0') {
      window.localStorage.removeItem(TEST_MODE_KEY);
    }
    isTestMode = window.localStorage.getItem(TEST_MODE_KEY) === '1';
  } catch {
    isTestMode = urlFlag === '1';
  }

  let pushConfig = {
    publicEnabled: false,
    oneSignalAppId: '',
    whatsappUrl: DEFAULT_WA_URL,
    tituloDefault: '¡No te quedes afuera del sorteo de hoy!',
  };

  let oneSignalInstance = null;
  let oneSignalReady = false;
  let busy = false;

  const loadOneSignalSdk = (appId) =>
    new Promise((resolve, reject) => {
      if (!appId) {
        resolve(null);
        return;
      }
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(async function (OneSignal) {
        try {
          await OneSignal.init({
            appId,
            serviceWorkerPath: 'OneSignalSDKWorker.js',
            serviceWorkerParam: { scope: '/' },
            allowLocalhostAsSecureOrigin: true,
            notifyButton: { enable: false },
          });
          oneSignalInstance = OneSignal;
          oneSignalReady = true;
          resolve(OneSignal);
        } catch (err) {
          reject(err);
        }
      });

      if (!document.querySelector('script[data-onesignal-sdk="v16"]')) {
        const script = document.createElement('script');
        script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
        script.defer = true;
        script.dataset.onesignalSdk = 'v16';
        script.onerror = () => reject(new Error('No se pudo cargar OneSignal SDK.'));
        document.head.appendChild(script);
      }
    });

  const syncSubscriptionUI = () => {
    if (!masterToggle) return;

    if (isIosDevice() && !isStandalonePwa()) {
      masterToggle.checked = false;
      setStatusBadge('Requiere instalar app', 'pending');
      if (iphoneNote) iphoneNote.hidden = false;
      return;
    }

    if (oneSignalReady && oneSignalInstance) {
      const optedIn = Boolean(
        oneSignalInstance.User &&
          oneSignalInstance.User.PushSubscription &&
          oneSignalInstance.User.PushSubscription.optedIn
      );
      const permission =
        typeof Notification !== 'undefined' ? Notification.permission : 'default';
      masterToggle.checked = optedIn;
      if (optedIn) {
        setStatusBadge('Activado ✓', 'active');
      } else if (permission === 'denied') {
        setStatusBadge('Bloqueado en navegador', 'denied');
      } else {
        setStatusBadge('Desactivado', '');
      }
      return;
    }

    let localOptIn = false;
    try {
      localOptIn = window.localStorage.getItem(LOCAL_OPTIN_KEY) === '1';
    } catch {
      localOptIn = false;
    }
    const nativePerm =
      typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    if (nativePerm === 'denied') {
      masterToggle.checked = false;
      setStatusBadge('Bloqueado en navegador', 'denied');
    } else if (localOptIn && nativePerm === 'granted') {
      masterToggle.checked = true;
      setStatusBadge(
        pushConfig.oneSignalAppId ? 'Activado ✓' : 'Permiso OK (falta App ID)',
        pushConfig.oneSignalAppId ? 'active' : 'pending'
      );
    } else {
      masterToggle.checked = false;
      setStatusBadge('Desactivado', '');
    }
  };

  const buildLocalTestMessage = async () => {
    const cleanMonto = (raw) => {
      const t = String(raw || '').trim();
      if (!t) return 'a confirmar';
      return t.startsWith('$') ? t : `$${t}`;
    };

    const getDateShortAr = () => {
      try {
        const parts = new Intl.DateTimeFormat('es-AR', {
          timeZone: 'America/Argentina/Buenos_Aires',
          day: '2-digit',
          month: '2-digit',
        }).formatToParts(new Date());
        const d = parts.find((p) => p.type === 'day')?.value || '00';
        const m = parts.find((p) => p.type === 'month')?.value || '00';
        return `${d}/${m}`;
      } catch {
        const now = new Date();
        return `${String(now.getDate()).padStart(2, '0')}/${String(
          now.getMonth() + 1
        ).padStart(2, '0')}`;
      }
    };

    let quiniMonto = 'a confirmar';
    let lotoMonto = 'a confirmar';
    try {
      const res = await fetch(`pozos.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const juegos = data && data.juegos ? data.juegos : {};
        if (juegos.quini6 && juegos.quini6.monto) quiniMonto = cleanMonto(juegos.quini6.monto);
        if (juegos.lotoplus && juegos.lotoplus.monto)
          lotoMonto = cleanMonto(juegos.lotoplus.monto);
      }
    } catch {
      // Usa valores fallback
    }

    return {
      title: pushConfig.tituloDefault || '¡No te quedes afuera del sorteo de hoy!',
      body: `Sorteo ${getDateShortAr()}: Quini 6 pozo de ${quiniMonto} y Loto Plus ${lotoMonto}. Hacé tu jugada antes del cierre.`,
    };
  };

  if (masterToggle) {
    masterToggle.addEventListener('change', async () => {
      if (busy) return;
      const wantsOn = masterToggle.checked;
      setFeedback('');

      if (wantsOn && isIosDevice() && !isStandalonePwa()) {
        masterToggle.checked = false;
        setStatusBadge('Requiere instalar app', 'pending');
        setFeedback(
          'En iPhone (Safari) primero tenés que tocar "Ver cómo instalarla" y agregar la web a tu pantalla de inicio.',
          'error'
        );
        return;
      }

      if (typeof Notification === 'undefined') {
        masterToggle.checked = false;
        setFeedback(
          'Este navegador no soporta notificaciones Push. Probá desde Chrome en Android o Safari instalado en iOS.',
          'error'
        );
        return;
      }

      busy = true;
      masterToggle.disabled = true;

      try {
        if (wantsOn) {
          if (oneSignalReady && oneSignalInstance) {
            await oneSignalInstance.Notifications.requestPermission();
            if (Notification.permission !== 'granted') {
              masterToggle.checked = false;
              setStatusBadge('Bloqueado en navegador', 'denied');
              setFeedback(
                'No se otorgó permiso de notificaciones. Podés habilitarlo desde la configuración del navegador.',
                'error'
              );
            } else {
              await oneSignalInstance.User.PushSubscription.optIn();
              const tags = { recordatorio_pozos: 'true' };
              if (isTestMode) tags.test_device = 'true';
              await oneSignalInstance.User.addTags(tags);
              try {
                window.localStorage.setItem(LOCAL_OPTIN_KEY, '1');
              } catch {}
              setStatusBadge('Activado ✓', 'active');
              setFeedback(
                isTestMode
                  ? '✓ Suscripción activa en modo pruebas (etiquetado como test_device).'
                  : '✓ ¡Listo! Te avisaremos los miércoles 18:00 hs y sábados 19:00 hs.',
                'success'
              );
            }
          } else {
            const perm = await Notification.requestPermission();
            if (perm !== 'granted') {
              masterToggle.checked = false;
              setStatusBadge('Bloqueado en navegador', 'denied');
              setFeedback(
                'Permiso denegado. Habilitá las notificaciones en la configuración del navegador para activarlas.',
                'error'
              );
            } else {
              try {
                window.localStorage.setItem(LOCAL_OPTIN_KEY, '1');
              } catch {}
              setStatusBadge(
                pushConfig.oneSignalAppId ? 'Activado ✓' : 'Permiso OK (falta App ID)',
                pushConfig.oneSignalAppId ? 'active' : 'pending'
              );
              setFeedback(
                pushConfig.oneSignalAppId
                  ? '✓ Permiso concedido.'
                  : '✓ Permiso concedido en este navegador. Cargá tu oneSignalAppId en push-config.json para recibir envíos remotos.',
                'success'
              );
            }
          }
        } else {
          if (oneSignalReady && oneSignalInstance) {
            await oneSignalInstance.User.addTags({ recordatorio_pozos: 'false' });
            await oneSignalInstance.User.PushSubscription.optOut();
          }
          try {
            window.localStorage.removeItem(LOCAL_OPTIN_KEY);
          } catch {}
          setStatusBadge('Desactivado', '');
          setFeedback('Desactivaste los recordatorios de pozos. Podés volver a activarlos cuando quieras.');
        }
      } catch {
        syncSubscriptionUI();
        setFeedback('No se pudo actualizar la suscripción en este momento. Intentá nuevamente.', 'error');
      } finally {
        busy = false;
        masterToggle.disabled = false;
      }
    });
  }

  if (localTestBtn) {
    localTestBtn.addEventListener('click', async () => {
      if (isIosDevice() && !isStandalonePwa()) {
        setFeedback(
          'En iPhone tenés que abrir la app desde la pantalla de inicio para probar notificaciones.',
          'error'
        );
        return;
      }
      if (typeof Notification === 'undefined') {
        setFeedback('Este navegador no soporta notificaciones.', 'error');
        return;
      }
      let perm = Notification.permission;
      if (perm === 'default') {
        perm = await Notification.requestPermission();
      }
      if (perm !== 'granted') {
        setFeedback('Permiso de notificaciones bloqueado en el navegador.', 'error');
        return;
      }

      const { title, body } = await buildLocalTestMessage();
      const targetUrl = pushConfig.whatsappUrl || DEFAULT_WA_URL;
      const options = {
        body,
        icon: 'assets/icon-192.png',
        badge: 'assets/icon-192.png',
        tag: 'ezelar-push-test',
        renotify: true,
        data: { url: targetUrl },
      };

      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready;
          if (reg && reg.showNotification) {
            await reg.showNotification(title, options);
            setFeedback('✓ Notificación de prueba enviada. Tocala para verificar la redirección a WhatsApp.', 'success');
            return;
          }
        }
        const n = new Notification(title, options);
        n.onclick = () => {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
          n.close();
        };
        setFeedback('✓ Notificación local disparada.', 'success');
      } catch {
        setFeedback('No se pudo mostrar la notificación local en este navegador.', 'error');
      }
    });
  }

  if (exitTestBtn) {
    exitTestBtn.addEventListener('click', () => {
      try {
        window.localStorage.removeItem(TEST_MODE_KEY);
      } catch {}
      isTestMode = false;
      closePwaModal('alertsModal');
      if (!pushConfig.publicEnabled) {
        openAlertsBtns.forEach((btn) => {
          btn.hidden = true;
        });
      }
      if (testBanner) testBanner.hidden = true;
      if (localTestBtn) localTestBtn.hidden = true;
      if (params.has('pushTest')) {
        params.delete('pushTest');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
      showPwaToast('Saliste del modo pruebas de notificaciones.');
    });
  }

  // Cargar configuración del feature flag desde push-config.json (sin bloquear el render)
  fetch(`push-config.json?t=${Date.now()}`, { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((cfg) => {
      if (cfg && typeof cfg === 'object') {
        pushConfig = { ...pushConfig, ...cfg };
      }
    })
    .catch(() => null)
    .finally(() => {
      const featureEnabled = Boolean(pushConfig.publicEnabled) || isTestMode;
      if (!featureEnabled) {
        openAlertsBtns.forEach((btn) => {
          btn.hidden = true;
        });
        return;
      }

      openAlertsBtns.forEach((btn) => {
        btn.hidden = false;
      });
      if (testBanner) testBanner.hidden = !isTestMode;
      if (localTestBtn) localTestBtn.hidden = !isTestMode;

      syncSubscriptionUI();

      if (pushConfig.oneSignalAppId) {
        loadOneSignalSdk(pushConfig.oneSignalAppId)
          .then(() => {
            syncSubscriptionUI();
          })
          .catch(() => {
            syncSubscriptionUI();
          });
      }
    });
}

document.addEventListener('DOMContentLoaded', () => {
  initAppSplash();
  initBadgeFitCheck();
  initDrawCountdown();
  initQuickGameSelector();
  initOpenStatus();
  initCopyAddress();
  initPozos();
  initResultados();
  initCompartirCabezas();
  initBoletaChecker();
  initCalculadora();
  initBuscadorSuenos();
  initGeneradorAzar();
  initSalidoresYAtrasados();
  initFavoritos();
  initHoroscopo();
  initModalDismissHandlers();
  initServiceWorker();
  initPwaInstall();
  initAlertsModal();
  initPushNotifications();
  initBackToTop();
});
