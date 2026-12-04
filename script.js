const WA_NUMBER = '541139551160';

function initQuickGameSelector() {
  const select = document.getElementById('quickGameSelect');
  const btn = document.getElementById('quickGameBtn');
  if (!select || !btn) return;

  const updateLink = () => {
    const game = select.value;
    const msg = encodeURIComponent(`Hola EZE-LAR, quiero jugar a ${game}`);
    btn.href = `https://wa.me/${WA_NUMBER}?text=${msg}`;
  };

  select.addEventListener('change', updateLink);
  updateLink();
}

function initOpenStatus() {
  const badge = document.getElementById('openStatusBadge');
  const textEl = document.getElementById('openStatusText');
  if (!badge || !textEl) return;

  try {
    const now = new Date();
    const baParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Argentina/Buenos_Aires',
      weekday: 'short',
      hour: 'numeric',
      hour12: false,
    }).formatToParts(now);

    const weekday = baParts.find((p) => p.type === 'weekday')?.value;
    const hour = Number(baParts.find((p) => p.type === 'hour')?.value);
    const isSunday = weekday === 'Sun';
    const isOpen = !isSunday && hour >= 9 && hour < 20;

    if (isOpen) {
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

function renderModalidades(containerId, modalidades) {
  const listEl = document.getElementById(containerId);
  if (!listEl || !Array.isArray(modalidades) || modalidades.length === 0) return;
  listEl.innerHTML = modalidades
    .map(
      (m) => `
        <div class="quini-row">
          <div class="quini-row__info">
            <strong>${m.nombre}</strong>
            <span>${m.estado || ''}</span>
          </div>
          <div class="balls">
            ${(m.numeros || []).map((n) => `<span>${n}</span>`).join('')}
          </div>
        </div>
      `
    )
    .join('');
}

const TURNO_LABELS = {
  previa: 'La Previa (10:15 hs)',
  primera: 'Primera (12:00 hs)',
  matutina: 'Matutina (15:00 hs)',
  vespertina: 'Vespertina (18:00 hs)',
  nocturna: 'Nocturna (21:00 hs)',
};

let currentExtractos = {};

function renderCell(val, loteria, turnoKey) {
  if (!val || val === '—' || val === '-') {
    return '<span class="num-empty">—</span>';
  }
  const key = `${loteria}_${turnoKey}`;
  return `<button type="button" class="num-pill num-pill--btn" data-loteria="${loteria}" data-turno="${turnoKey}" data-key="${key}" title="Ver los 20 premios">${val}</button>`;
}

function openExtractoPanel(loteria, turnoKey, key, cabezaVal) {
  const panel = document.getElementById('extractoPanel');
  const titulo = document.getElementById('extractoTitulo');
  const sub = document.getElementById('extractoSubtitulo');
  const grid = document.getElementById('extractoGrid');
  if (!panel || !titulo || !sub || !grid) return;

  document.querySelectorAll('.num-pill--btn.is-active').forEach((b) => b.classList.remove('is-active'));
  const activeBtn = document.querySelector(`.num-pill--btn[data-key="${key}"]`);
  if (activeBtn) activeBtn.classList.add('is-active');

  titulo.textContent = `${loteria} — ${TURNO_LABELS[turnoKey] || turnoKey}`;
  const lista = currentExtractos[key];

  if (Array.isArray(lista) && lista.length === 20) {
    sub.textContent = `Cabeza: ${lista[0]} · Los 20 premios del sorteo`;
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
    sub.textContent = `Cabeza: ${cabezaVal} · Consultá los 20 números por WhatsApp`;
    grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding: 0.5rem;">
      <a href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hola EZE-LAR, quiero ver los 20 números de ${loteria} (${TURNO_LABELS[turnoKey] || turnoKey})`)}" target="_blank" rel="noopener noreferrer" class="btn btn--whatsapp btn--sm">Pedir extracto completo por WhatsApp →</a>
    </div>`;
  }

  panel.hidden = false;
}

function renderQuinielaTabla(fechaStr, filas, extractos) {
  const fechaEl = document.getElementById('quinielaTablaFecha');
  const tbody = document.getElementById('quinielaTablaBody');
  const panel = document.getElementById('extractoPanel');
  if (panel) panel.hidden = true;
  currentExtractos = extractos || {};

  if (fechaEl && fechaStr) {
    fechaEl.textContent = fechaStr;
  }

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
          btn.getAttribute('data-key'),
          btn.textContent.trim()
        );
      });
    });
  }
}

async function initResultados() {
  const closeBtn = document.getElementById('extractoClose');
  const panel = document.getElementById('extractoPanel');
  if (closeBtn && panel) {
    closeBtn.addEventListener('click', () => {
      panel.hidden = true;
      document.querySelectorAll('.num-pill--btn.is-active').forEach((b) => b.classList.remove('is-active'));
    });
  }

  try {
    const res = await fetch('resultados.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();

    const updatedEl = document.getElementById('resultadosUpdated');
    if (updatedEl && data.actualizado) {
      updatedEl.textContent = `Última actualización: ${data.actualizado} · ¿Querés controlar tu boleta? Mandanos foto por WhatsApp.`;
    }

    if (data.quini6) {
      const sorteoEl = document.getElementById('quini6Sorteo');
      if (sorteoEl && data.quini6.sorteo) {
        sorteoEl.textContent = data.quini6.sorteo;
      }
      renderModalidades('quini6Modalidades', data.quini6.modalidades);
    }

    if (data.lotoplus) {
      const sorteoEl = document.getElementById('lotoPlusSorteo');
      if (sorteoEl && data.lotoplus.sorteo) {
        sorteoEl.textContent = data.lotoplus.sorteo;
      }
      renderModalidades('lotoPlusModalidades', data.lotoplus.modalidades);

      const extraEl = document.getElementById('lotoPlusExtra');
      if (extraEl && data.lotoplus.numeroPlus) {
        extraEl.innerHTML = `Número Plus: <strong class="plus-ball">${data.lotoplus.numeroPlus}</strong>`;
      }
    }

    if (data.quinielaTabla) {
      renderQuinielaTabla(
        data.quinielaTabla.fecha,
        data.quinielaTabla.filas,
        data.quinielaTabla.extractos
      );
    }

    const fechaSelect = document.getElementById('fechaSelect');
    if (fechaSelect && data.historial) {
      const fechas = Object.keys(data.historial).sort((a, b) => {
        const [da, ma, ya] = a.split('/').map(Number);
        const [db, mb, yb] = b.split('/').map(Number);
        return new Date(yb, mb - 1, db) - new Date(ya, ma - 1, da);
      });
      if (fechas.length > 0) {
        fechaSelect.innerHTML = fechas
          .map((f, idx) => `<option value="${f}">📅 ${idx === 0 ? `Hoy (${f})` : f}</option>`)
          .join('');

        fechaSelect.addEventListener('change', () => {
          const sel = data.historial[fechaSelect.value];
          if (sel) {
            renderQuinielaTabla(fechaSelect.value, sel.filas, sel.extractos);
          }
        });
      }
    }
  } catch {
    // Si se abre como archivo local (file://), mantiene los valores por defecto del HTML.
  }
}

function initNavidadCountdown() {
  const el = document.getElementById('navidadCountdown');
  if (!el) return;

  const target = new Date('2026-12-23T21:00:00-03:00');
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    el.textContent = 'Sorteo: 23 de diciembre';
    return;
  }
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  el.textContent = days === 1 ? '¡Sorteo mañana 23/12!' : `Faltan ${days} días · Sorteo 23/12`;
}

// Si conectás un Google Apps Script que devuelva { url: "..." } de tu carpeta de Drive, pegalo acá:
const FAVORITOS_API_URL =
  'https://script.google.com/macros/s/AKfycbxNaT-w_nnm3eOw6Jre8aiTpGcNooxMeR2x1Y4gOwphLUlwLhY6zCztqC2qqBmU85E4/exec';

function initFavoritos() {
  const btn = document.getElementById('favoritosZoomBtn');
  const lightbox = document.getElementById('favoritosLightbox');
  const closeBtn = document.getElementById('lightboxClose');
  const mainImg = document.getElementById('favoritosImg');
  const modalImg = document.getElementById('lightboxImg');

  if (FAVORITOS_API_URL && mainImg && modalImg) {
    fetch(FAVORITOS_API_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.url) {
          mainImg.src = d.url;
          modalImg.src = d.url;
        }
      })
      .catch(() => {});
  }

  if (!btn || !lightbox || !closeBtn) return;

  btn.addEventListener('click', () => {
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  });

  const close = () => {
    lightbox.hidden = true;
    document.body.style.overflow = '';
  };

  closeBtn.addEventListener('click', close);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lightbox.hidden) close();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initQuickGameSelector();
  initOpenStatus();
  initCopyAddress();
  initPozos();
  initResultados();
  initNavidadCountdown();
  initFavoritos();
});
