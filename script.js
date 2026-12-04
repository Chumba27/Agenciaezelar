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

function renderCell(val) {
  if (!val || val === '—' || val === '-') {
    return '<span class="num-empty">—</span>';
  }
  return `<span class="num-pill">${val}</span>`;
}

async function initResultados() {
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
      const fechaEl = document.getElementById('quinielaTablaFecha');
      if (fechaEl && data.quinielaTabla.fecha) {
        fechaEl.textContent = data.quinielaTabla.fecha;
      }

      const tbody = document.getElementById('quinielaTablaBody');
      if (tbody && Array.isArray(data.quinielaTabla.filas) && data.quinielaTabla.filas.length > 0) {
        tbody.innerHTML = data.quinielaTabla.filas
          .map(
            (f) => `
              <tr>
                <td><strong>${f.loteria}</strong></td>
                <td>${renderCell(f.previa)}</td>
                <td>${renderCell(f.primera)}</td>
                <td>${renderCell(f.matutina)}</td>
                <td>${renderCell(f.vespertina)}</td>
                <td>${renderCell(f.nocturna)}</td>
              </tr>
            `
          )
          .join('');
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
const FAVORITOS_API_URL = '';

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
