import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const POZOS_PATH = resolve(ROOT, 'pozos.json');
const RESULTADOS_PATH = resolve(ROOT, 'resultados.json');
const FERIADOS_PATH = resolve(ROOT, 'feriados.json');
const HOROSCOPO_PATH = resolve(ROOT, 'horoscopo.json');
const ESTADISTICAS_PATH = resolve(ROOT, 'estadisticas.json');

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

function normalizarFechaStr(fechaStr) {
  const m = String(fechaStr || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return String(fechaStr || '').trim();
  return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
}

function esDomingoAR(fechaStr) {
  const m = normalizarFechaStr(fechaStr).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  // Mediodía en Argentina (-03:00) = 15:00 UTC del mismo día, sin ambigüedad horaria
  const dt = new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00-03:00`);
  return !Number.isNaN(dt.getTime()) && dt.getUTCDay() === 0;
}

async function cargarFeriadosSinQuiniela() {
  try {
    const raw = await readFile(FERIADOS_PATH, 'utf8');
    const json = JSON.parse(raw);
    if (Array.isArray(json?.feriadosSinQuiniela)) {
      return new Set(json.feriadosSinQuiniela.map(normalizarFechaStr));
    }
  } catch {
    // Si feriados.json no existe o falla al leer, usa la lista por defecto.
  }
  return new Set(FERIADOS_SIN_QUINIELA_DEFAULT);
}

function esDiaSinQuiniela(fechaStr, feriadosSet) {
  const norm = normalizarFechaStr(fechaStr);
  if (!norm) return false;
  return esDomingoAR(norm) || Boolean(feriadosSet && feriadosSet.has(norm));
}

function tieneAlgunResultado(filas) {
  if (!Array.isArray(filas)) return false;
  return filas.some((f) =>
    ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'].some(
      (t) => f[t] && f[t] !== '—' && f[t] !== '-'
    )
  );
}

function textoContieneFechaExacta(cleanText, fechaPizarra) {
  const norm = normalizarFechaStr(fechaPizarra);
  const mFecha = norm.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!mFecha) return false;
  const targetDay = Number(mFecha[1]);
  const targetMonth = Number(mFecha[2]);
  const targetYear = Number(mFecha[3]);

  const numRegex = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/g;
  let nm;
  while ((nm = numRegex.exec(cleanText)) !== null) {
    if (
      Number(nm[1]) === targetDay &&
      Number(nm[2]) === targetMonth &&
      Number(nm[3]) === targetYear
    ) {
      return true;
    }
  }

  const txtRegex = /\b(\d{1,2})\s+de\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]+)(?:\s+(?:de|del)\s+(\d{4}))?/gi;
  let tm;
  while ((tm = txtRegex.exec(cleanText)) !== null) {
    const mesNorm = tm[2]
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const mesNum = MESES_ES[mesNorm];
    const anioOk = !tm[3] || Number(tm[3]) === targetYear;
    if (Number(tm[1]) === targetDay && mesNum === targetMonth && anioOk) {
      return true;
    }
  }

  return false;
}

const MESES_ES = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

function fuenteCoincideConFecha(cleanText, fechaPizarra) {
  const [dStr, mStr] = String(fechaPizarra).split('/');
  const targetDay = Number(dStr);
  const targetMonth = Number(mStr);
  const m = cleanText.match(
    /Sorteos\s+del\s+(?:[A-Za-zÁÉÍÓÚáéíóúñÑ]+\s+)?(\d{1,2})\s+de\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]+)/i
  );
  if (!m) return false;
  const pageDay = Number(m[1]);
  const pageMonthName = m[2]
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const pageMonth = MESES_ES[pageMonthName];
  return pageDay === targetDay && pageMonth === targetMonth;
}

function esDuplicadoDeDiaAnterior(filasA, filasB) {
  if (!Array.isArray(filasA) || !Array.isArray(filasB)) return false;
  const turnos = ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'];
  let matches = 0;
  let totalA = 0;
  for (const fa of filasA) {
    const fb = filasB.find((x) => x.loteria === fa.loteria);
    for (const t of turnos) {
      const va = fa[t];
      if (va && va !== '—' && va !== '-') {
        totalA += 1;
        if (fb && fb[t] === va) matches += 1;
      }
    }
  }
  return totalA >= 3 && matches >= 3 && matches / totalA >= 0.7;
}

function turnoHabilitado(turnoKey, horaNum, minNum) {
  const mins = horaNum * 60 + minNum;
  const limites = {
    previa: 10 * 60 + 15,
    primera: 12 * 60,
    matutina: 14 * 60 + 45,
    vespertina: 17 * 60 + 45,
    nocturna: 20 * 60 + 45,
  };
  return mins >= (limites[turnoKey] ?? 0);
}

function blanquearTabla(quinielaTabla) {
  let changed = false;
  if (Array.isArray(quinielaTabla?.filas)) {
    for (const fila of quinielaTabla.filas) {
      for (const turno of ['previa', 'primera', 'matutina', 'vespertina', 'nocturna']) {
        if (fila[turno] && fila[turno] !== '—') {
          fila[turno] = '—';
          changed = true;
        }
      }
    }
  }
  if (quinielaTabla?.extractos && Object.keys(quinielaTabla.extractos).length > 0) {
    quinielaTabla.extractos = {};
    changed = true;
  }
  return changed;
}

function formatearFechaAR(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const d = parts.find((p) => p.type === 'day')?.value.padStart(2, '0');
  const m = parts.find((p) => p.type === 'month')?.value.padStart(2, '0');
  const y = parts.find((p) => p.type === 'year')?.value;
  return `${d}/${m}/${y}`;
}

function fechaArgentina() {
  const now = new Date();
  const fecha = formatearFechaAR(now);
  const hora = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(now)
    .replace(/^24:/, '00:');
  const [horaNum, minNum] = hora.split(':').map(Number);
  const fechaPizarra = formatearFechaAR(
    new Date(now.getTime() - CORTE_DIA_HORA * 60 * 60 * 1000)
  );
  return { fecha, hora, horaNum, minNum, fechaPizarra };
}

async function fetchHtml(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EZE-LAR-Updater/1.0)',
        'Accept-Language': 'es-AR,es;q=0.9',
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatMillones(rawAmount) {
  const digits = rawAmount.replace(/[^\d]/g, '');
  const num = Number(digits);
  if (!Number.isFinite(num) || num <= 0) return rawAmount.trim();
  if (num >= 1_000_000) {
    const millones = Math.round(num / 1_000_000);
    return `$${millones.toLocaleString('es-AR')} millones`;
  }
  return `$${num.toLocaleString('es-AR')}`;
}

function diaSemanaCorto(dd, mm, yyyy) {
  const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dt = new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
  return dias[dt.getUTCDay()];
}

function calcularProximoSorteo(allowedDays, cutoffHour, cutoffMin) {
  const { fecha, hora } = fechaArgentina();
  const [dd, mm, yyyy] = fecha.split('/').map(Number);
  const [hh, min] = hora.split(':').map(Number);
  const base = new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
  const afterCutoff = hh > cutoffHour || (hh === cutoffHour && min >= cutoffMin);
  for (let offset = afterCutoff ? 1 : 0; offset <= 7; offset++) {
    const cand = new Date(base.getTime() + offset * 86400000);
    if (allowedDays.includes(cand.getUTCDay())) {
      const cdd = String(cand.getUTCDate()).padStart(2, '0');
      const cmm = String(cand.getUTCMonth() + 1).padStart(2, '0');
      const dia = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][cand.getUTCDay()];
      return `${dia} ${cdd}/${cmm}`;
    }
  }
  return '';
}

function formatMillonesDesdeValor(rawMillones) {
  const digits = rawMillones.replace(/[^\d]/g, '');
  const num = Number(digits);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `$${num.toLocaleString('es-AR')} millones`;
}

async function actualizarPozos() {
  const raw = await readFile(POZOS_PATH, 'utf8');
  const data = JSON.parse(raw);
  const { fecha } = fechaArgentina();
  const anioActual = Number(fecha.split('/')[2]);
  const pozosAntes = JSON.stringify(data.pozos);
  let updated = false;

  // 0. Lotería de Santa Fe oficial (Quini 6 + Brinco: monto + próxima fecha)
  const htmlLsf = await fetchHtml('https://www.loteriasantafe.gov.ar/');
  if (htmlLsf) {
    const textLsf = stripTags(
      htmlLsf
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    );
    const lsfMatches = [...textLsf.matchAll(/PR[ÓO]XIMO\s+POZO\s*\$\s*([\d.,]+)\s*MILLONES\s*Sortea\s*(\d{1,2})\/(\d{1,2})/gi)];
    if (lsfMatches[0]) {
      const m = formatMillonesDesdeValor(lsfMatches[0][1]);
      const dd = Number(lsfMatches[0][2]);
      const mm = Number(lsfMatches[0][3]);
      const dia = diaSemanaCorto(dd, mm, anioActual);
      if (dia === 'Mié' || dia === 'Dom') {
        if (m) {
          data.pozos.quini6.monto = m;
          updated = true;
        }
        data.pozos.quini6.detalle = `Próx. sorteo: ${dia} ${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')} · 21:15 hs`;
        updated = true;
      }
    }
    if (lsfMatches[1] && data.pozos.brinco) {
      const m = formatMillonesDesdeValor(lsfMatches[1][1]);
      const dd = Number(lsfMatches[1][2]);
      const mm = Number(lsfMatches[1][3]);
      const dia = diaSemanaCorto(dd, mm, anioActual);
      if (dia === 'Dom') {
        if (m) {
          data.pozos.brinco.monto = m;
          updated = true;
        }
        data.pozos.brinco.detalle = `Próx. sorteo: ${dia} ${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')} · 21:00 hs`;
        updated = true;
      }
    }
  }

  // 1. Quini 6 respaldo (QuinielasYa) + cálculo de fecha si faltó
  const htmlQuini = await fetchHtml('https://www.quinielasya.com.ar/quini6.asp');
  if (htmlQuini) {
    const text = stripTags(
      htmlQuini
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    );
    const match = text.match(/PROX\.\s*POZO\s*QUINI\s*6\s*\$\s*([\d.,]+)/i);
    if (match?.[1]) {
      data.pozos.quini6.monto = formatMillones(match[1]);
      updated = true;
    }
  }
  const proxQuini = calcularProximoSorteo([0, 3], 21, 15);
  if (proxQuini && (!data.pozos.quini6.detalle || !data.pozos.quini6.detalle.includes(proxQuini))) {
    data.pozos.quini6.detalle = `Próx. sorteo: ${proxQuini} · 21:15 hs`;
    updated = true;
  }

  // 1b. Brinco respaldo (QuinielasYa) + cálculo de fecha si faltó
  if (data.pozos.brinco) {
    const htmlBrinco = await fetchHtml('https://www.quinielasya.com.ar/brinco.asp');
    if (htmlBrinco) {
      const text = stripTags(
        htmlBrinco
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      );
      const match = text.match(/PROX\.\s*POZO\s*(?:DE\s*)?BRINCO\s*\$\s*([\d.,]+)/i);
      if (match?.[1]) {
        data.pozos.brinco.monto = formatMillones(match[1]);
        updated = true;
      }
    }
    const proxBrinco = calcularProximoSorteo([0], 21, 0);
    if (proxBrinco && (!data.pozos.brinco.detalle || !data.pozos.brinco.detalle.includes(proxBrinco))) {
      data.pozos.brinco.detalle = `Próx. sorteo: ${proxBrinco} · 21:00 hs`;
      updated = true;
    }
  }

  // 2. Telekino (Jugando Online)
  const htmlTele = await fetchHtml('https://www.jugandoonline.com.ar/TeleKino/');
  if (htmlTele) {
    const text = stripTags(
      htmlTele
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    );
    const matchPozo = text.match(/Pozo\s+estimado\s+15\s+Aciertos[^$]{0,40}\$\s*([\d.,]+)/i);
    if (matchPozo?.[1]) {
      data.pozos.telekino.monto = formatMillones(matchPozo[1]);
      updated = true;
    }
    const matchProx = text.match(/Pr[oó]ximo\s+Sorteo\s+N[ÚU]MERO\s+FECHA[^0-9]{0,25}(\d+)\s+(\d{2}-\d{2}-\d{4})/i);
    if (matchProx) {
      data.pozos.telekino.detalle = `+ premios especiales (Sorteo N° ${matchProx[1]} · ${matchProx[2]})`;
      updated = true;
    }
  }

  // 3. Loto Plus (Lotería de la Ciudad oficial)
  const htmlLoto = await fetchHtml('https://loto.loteriadelaciudad.gob.ar/');
  if (htmlLoto) {
    const matchPozo = htmlLoto.match(/og-image\.php\?pozo=(\d+)/i);
    if (matchPozo?.[1]) {
      data.pozos.lotoplus.monto = formatMillones(matchPozo[1]);
      updated = true;
    }
  }

  // 4. Loto 5 (Lotería de la Ciudad oficial) + próxima fecha (sábados 22:30)
  const htmlLoto5 = await fetchHtml('https://loto5.loteriadelaciudad.gob.ar/');
  if (htmlLoto5) {
    const matchPozo5 = htmlLoto5.match(/og-image\.php\?pozo=(\d+)/i);
    if (matchPozo5?.[1]) {
      data.pozos.loto5.monto = formatMillones(matchPozo5[1]);
      updated = true;
    }
  }
  const proxLoto5 = calcularProximoSorteo([6], 22, 30);
  if (proxLoto5 && data.pozos.loto5) {
    data.pozos.loto5.detalle = `Próx. sorteo: ${proxLoto5} · 22:30 hs`;
    updated = true;
  }

  // 5. Quiniela Plus (QuinielasYa)
  if (data.pozos.quinielaplus) {
    const htmlQPlus = await fetchHtml('https://www.quinielasya.com.ar/quiniela-plus.asp');
    if (htmlQPlus) {
      const text = stripTags(
        htmlQPlus
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      );
      const matchQp = text.match(/PR[ÓO]XIMO\s*POZO\s*ESTIMADO\s*QUINIELA\s*PLUS\s*\$\s*([\d.,]+)/i);
      if (matchQp?.[1]) {
        data.pozos.quinielaplus.monto = formatMillones(matchQp[1]);
        updated = true;
      }
    }
  }

  if (updated && JSON.stringify(data.pozos) !== pozosAntes) {
    data.actualizado = fecha;
    await writeFile(POZOS_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log('pozos.json actualizado:', data.actualizado);
  } else {
    console.log('pozos.json sin cambios nuevos en esta ejecución.');
  }
}

async function parseExtractosTurno(turnoKey, url, horaNum) {
  const html = await fetchHtml(url);
  if (!html) return {};
  const clean = stripTags(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  );

  const loteriasMap = [
    { nombre: 'Ciudad', pattern: 'Ciudad' },
    { nombre: 'Provincia', pattern: 'Prov\\s+Bs\\s+As' },
    { nombre: 'Santa Fe', pattern: 'Santa\\s+Fe' },
    { nombre: 'Córdoba', pattern: 'C[oó]rdoba' },
    { nombre: 'Entre Ríos', pattern: 'Entre\\s+R[ií]os' },
    { nombre: 'Montevideo', pattern: 'Montevideo' },
  ];

  const extractos = {};
  for (const lot of loteriasMap) {
    if (lot.nombre === 'Montevideo') {
      if (turnoKey === 'matutina' && horaNum < 15) continue;
      if (turnoKey === 'nocturna' && horaNum < 21) continue;
    }
    const regex = new RegExp(
      `${lot.pattern}.{1,55}?hs\\s+1\\s+(\\d{4})\\s+2\\s+(\\d{4})\\s+3\\s+(\\d{4})\\s+4\\s+(\\d{4})\\s+5\\s+(\\d{4})\\s+6\\s+(\\d{4})\\s+7\\s+(\\d{4})\\s+8\\s+(\\d{4})\\s+9\\s+(\\d{4})\\s+10\\s+(\\d{4})\\s+11\\s+(\\d{4})\\s+12\\s+(\\d{4})\\s+13\\s+(\\d{4})\\s+14\\s+(\\d{4})\\s+15\\s+(\\d{4})\\s+16\\s+(\\d{4})\\s+17\\s+(\\d{4})\\s+18\\s+(\\d{4})\\s+19\\s+(\\d{4})\\s+20\\s+(\\d{4})`,
      'i'
    );
    const m = clean.match(regex);
    if (m) {
      extractos[`${lot.nombre}_${turnoKey}`] = m.slice(1, 21);
    }
  }
  return extractos;
}

async function fetchLotbaOficial(fechaPizarra) {
  const raw = await fetchHtml('https://quiniela.loteriadelaciudad.gob.ar/includes/resultados-data.php');
  if (!raw) return null;
  const match = raw.match(/window\.RESULTADOS_DATA\s*=\s*(\[[\s\S]*?\]);/);
  if (!match?.[1]) return null;

  let arr;
  try {
    arr = JSON.parse(match[1]);
  } catch {
    return null;
  }
  if (!Array.isArray(arr)) return null;

  const modalidadToTurno = {
    PREV: 'previa',
    PRIM: 'primera',
    MATU: 'matutina',
    VESP: 'vespertina',
    NOCT: 'nocturna',
  };
  const jurisToLoteria = {
    '51': 'Ciudad',
    '53': 'Provincia',
    '72': 'Santa Fe',
    '55': 'Córdoba',
    '59': 'Entre Ríos',
  };

  const filasMap = {};
  const extractos = {};
  let count = 0;

  for (const s of arr) {
    if (s?.fecha !== fechaPizarra) continue;
    const turnoKey = modalidadToTurno[String(s.modalidad || '').toUpperCase()];
    if (!turnoKey || !s.jurisdicciones || typeof s.jurisdicciones !== 'object') continue;

    for (const [jId, lotNombre] of Object.entries(jurisToLoteria)) {
      const j = s.jurisdicciones[jId];
      if (!j || !Array.isArray(j.numeros) || j.numeros.length === 0) continue;
      const lista = j.numeros
        .slice()
        .sort((a, b) => Number(a.pos) - Number(b.pos))
        .map((n) => String(n.val || '').trim())
        .filter((v) => /^\d{4}$/.test(v));
      if (lista.length === 0) continue;

      if (!filasMap[lotNombre]) filasMap[lotNombre] = {};
      filasMap[lotNombre][turnoKey] = lista[0];
      if (lista.length === 20) {
        extractos[`${lotNombre}_${turnoKey}`] = lista;
      }
      count += 1;
    }
  }

  return count > 0 ? { filasMap, extractos } : null;
}

async function fetchIplycProvinciaOficial(fechaPizarra) {
  const html = await fetchHtml('https://www.loteria.gba.gov.ar/resultados');
  if (!html) return null;
  const clean = stripTags(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  );

  const fechaEsc = fechaPizarra.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const turnosMap = [
    { key: 'previa', label: 'Quiniela\\s+La\\s+Previa' },
    { key: 'primera', label: 'Quiniela\\s+El\\s+Primero' },
    { key: 'matutina', label: 'Quiniela\\s+Matutina' },
    { key: 'vespertina', label: 'Quiniela\\s+Vespertina' },
    { key: 'nocturna', label: 'Quiniela\\s+Nocturna' },
  ];

  const turnos = {};
  const extractos = {};
  let count = 0;

  for (const t of turnosMap) {
    const regex = new RegExp(
      `${t.label}\\s+${fechaEsc}\\s+Sorteo\\s+N[°º]?\\s*\\d+\\s+01\\s+(\\d{4})\\s+02\\s+(\\d{4})\\s+03\\s+(\\d{4})\\s+04\\s+(\\d{4})\\s+05\\s+(\\d{4})\\s+06\\s+(\\d{4})\\s+07\\s+(\\d{4})\\s+08\\s+(\\d{4})\\s+09\\s+(\\d{4})\\s+10\\s+(\\d{4})\\s+11\\s+(\\d{4})\\s+12\\s+(\\d{4})\\s+13\\s+(\\d{4})\\s+14\\s+(\\d{4})\\s+15\\s+(\\d{4})\\s+16\\s+(\\d{4})\\s+17\\s+(\\d{4})\\s+18\\s+(\\d{4})\\s+19\\s+(\\d{4})\\s+20\\s+(\\d{4})`,
      'i'
    );
    const m = clean.match(regex);
    if (m) {
      const lista = m.slice(1, 21);
      turnos[t.key] = lista[0];
      extractos[`Provincia_${t.key}`] = lista;
      count += 1;
    }
  }

  return count > 0 ? { turnos, extractos } : null;
}

async function fetchQuinielasYaMap(filasBase, horaNum, minNum, fechaPizarra) {
  const htmlBackup = await fetchHtml('https://www.quinielasya.com.ar/quiniela-hoy.asp');
  if (!htmlBackup) return null;
  const cleanB = stripTags(
    htmlBackup
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  );
  // Exigir verificación explícita de fecha de hoy antes de aceptar cualquier resultado de QuinielasYa
  if (!fechaPizarra || !textoContieneFechaExacta(cleanB, fechaPizarra)) {
    console.log('QuinielasYa no pudo verificar fecha exacta para', fechaPizarra, '— se descarta respaldo.');
    return null;
  }
  const aliasMap = {
    Ciudad: 'Ciudad',
    Provincia: 'Quiniela\\s+de\\s+Buenos\\s+Aires',
    'Santa Fe': 'Quiniela\\s+de\\s+Santa\\s+Fe',
    'Córdoba': 'Quiniela\\s+de\\s+C[oó]rdoba',
    'Entre Ríos': 'Quiniela\\s+de\\s+Entre\\s+R[ií]os',
    Montevideo: 'Quiniela\\s+de\\s+Uruguay|Montevideo',
  };
  const pick4 = (txt) => {
    const m = txt?.match(/(\d{4})\s*$/);
    return m ? m[1] : '—';
  };
  const result = {};
  for (const fila of filasBase) {
    const pat = aliasMap[fila.loteria];
    if (!pat) continue;
    const blockMatch = cleanB.match(
      new RegExp(
        `(?:${pat})\\s+PREVIA\\s+(.*?)\\s+PRIMERA\\s+(.*?)\\s+MATUTINA\\s+(.*?)\\s+VESPERTINA\\s+(.*?)\\s+NOCTURNA\\s+(\\S+(?:\\s+-\\s+[^\\d]+\\d{4})?)`,
        'i'
      )
    );
    if (blockMatch) {
      const isMontevideo = fila.loteria.toLowerCase().includes('montevideo');
      result[fila.loteria] = {
        previa: turnoHabilitado('previa', horaNum, minNum) ? pick4(blockMatch[1]) : '—',
        primera: turnoHabilitado('primera', horaNum, minNum) ? pick4(blockMatch[2]) : '—',
        matutina:
          !turnoHabilitado('matutina', horaNum, minNum) || (isMontevideo && horaNum < 15)
            ? '—'
            : pick4(blockMatch[3]),
        vespertina: turnoHabilitado('vespertina', horaNum, minNum) ? pick4(blockMatch[4]) : '—',
        nocturna:
          !turnoHabilitado('nocturna', horaNum, minNum) || (isMontevideo && horaNum < 21)
            ? '—'
            : pick4(blockMatch[5]),
      };
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

async function actualizarResultados() {
  const raw = await readFile(RESULTADOS_PATH, 'utf8');
  const data = JSON.parse(raw);
  const { fecha, hora, horaNum, minNum, fechaPizarra } = fechaArgentina();
  const feriadosSet = await cargarFeriadosSinQuiniela();
  const sinQuinielaHoy = esDiaSinQuiniela(fechaPizarra, feriadosSet);
  const snapshotAntes = JSON.stringify({
    quinielaTabla: data.quinielaTabla,
    historial: data.historial,
    quini6: data.quini6,
    lotoplus: data.lotoplus,
  });
  let updated = false;

  if (!data.historial) data.historial = {};

  const parseFechaMs = (str) => {
    const [d, m, y] = String(str).split('/').map(Number);
    return new Date(y, m - 1, d).getTime();
  };
  const pizarraMs = parseFechaMs(fechaPizarra);

  // Elimina del historial cualquier fecha futura (creada antes de las 07:00 hs)
  // o cualquier domingo / feriado sin sorteos de Quiniela.
  for (const k of Object.keys(data.historial)) {
    if (parseFechaMs(k) > pizarraMs || esDiaSinQuiniela(k, feriadosSet)) {
      delete data.historial[k];
      updated = true;
    }
  }

  // Mantiene la jornada anterior hasta las 07:00 hs del día siguiente.
  // Recién a partir de las 07:00 hs cambia al nuevo día y deja la placa limpia.
  if (
    data.quinielaTabla?.filas &&
    data.quinielaTabla.fecha &&
    data.quinielaTabla.fecha !== fechaPizarra
  ) {
    if (horaNum < CORTE_DIA_HORA && !sinQuinielaHoy && data.historial[fechaPizarra]) {
      data.quinielaTabla.filas = JSON.parse(JSON.stringify(data.historial[fechaPizarra].filas));
      data.quinielaTabla.extractos = JSON.parse(
        JSON.stringify(data.historial[fechaPizarra].extractos || {})
      );
      data.quinielaTabla.fecha = fechaPizarra;
      updated = true;
    } else if (horaNum >= CORTE_DIA_HORA) {
      if (
        parseFechaMs(data.quinielaTabla.fecha) < pizarraMs &&
        !esDiaSinQuiniela(data.quinielaTabla.fecha, feriadosSet) &&
        tieneAlgunResultado(data.quinielaTabla.filas)
      ) {
        data.historial[data.quinielaTabla.fecha] = {
          filas: JSON.parse(JSON.stringify(data.quinielaTabla.filas)),
          extractos: JSON.parse(JSON.stringify(data.quinielaTabla.extractos || {})),
        };
      }
      blanquearTabla(data.quinielaTabla);
      data.quinielaTabla.fecha = fechaPizarra;
      updated = true;
    }
  }

  // En domingos y feriados sin Quiniela (desde las 07:00 hs), asegura placa limpia y omite consulta de Quiniela.
  if (sinQuinielaHoy && horaNum >= CORTE_DIA_HORA) {
    if (blanquearTabla(data.quinielaTabla)) {
      updated = true;
    }
    if (data.quinielaTabla && data.quinielaTabla.fecha !== fechaPizarra) {
      data.quinielaTabla.fecha = fechaPizarra;
      updated = true;
    }
    console.log(`Hoy (${fechaPizarra}) es domingo o feriado sin sorteos de Quiniela; se omite consulta de Quiniela.`);
  }

  // Solo consulta resultados de Quiniela en jornadas con sorteo a partir de las 10:15 hs (inicio de La Previa),
  // así entre las 07:00 y las 10:15 hs la placa nueva queda limpia y de madrugada no pisa el día anterior.
  const enFranjaQuiniela = !sinQuinielaHoy && (horaNum > 10 || (horaNum === 10 && minNum >= 15));

  // Busca el día anterior más reciente en historial para evitar copiar resultados viejos por error
  const prevKey = Object.keys(data.historial)
    .filter((k) => parseFechaMs(k) < pizarraMs && !esDiaSinQuiniela(k, feriadosSet))
    .sort((a, b) => parseFechaMs(b) - parseFechaMs(a))[0];
  const prevFilas = prevKey ? data.historial[prevKey]?.filas : null;

  // Si la placa de hoy tenía números duplicados del día anterior (por una corrida vieja), la limpia
  if (
    !sinQuinielaHoy &&
    horaNum >= CORTE_DIA_HORA &&
    data.quinielaTabla?.fecha === fechaPizarra &&
    prevFilas &&
    esDuplicadoDeDiaAnterior(data.quinielaTabla.filas, prevFilas)
  ) {
    if (blanquearTabla(data.quinielaTabla)) {
      updated = true;
    }
  }

  // Entre 07:00 y 10:14 hs asegura que la placa del nuevo día esté limpia (por si tenía datos arrastrados)
  if (!sinQuinielaHoy && !enFranjaQuiniela && horaNum >= CORTE_DIA_HORA && data.quinielaTabla?.filas) {
    if (blanquearTabla(data.quinielaTabla)) {
      updated = true;
    }
  }

  if (enFranjaQuiniela) {
    if (!data.quinielaTabla.extractos) data.quinielaTabla.extractos = {};
    const turnosLista = ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'];
    let oficialOk = false;

    // 0-oficial-A. FUENTE PRINCIPAL: Lotería de la Ciudad (LOTBA) — JSON oficial con fecha exacta y 20 premios
    // para Ciudad, Provincia, Santa Fe, Córdoba y Entre Ríos.
    const lotba = await fetchLotbaOficial(fechaPizarra);
    if (lotba && data.quinielaTabla?.filas) {
      for (const fila of data.quinielaTabla.filas) {
        const lotVals = lotba.filasMap[fila.loteria];
        if (!lotVals) continue;
        for (const t of turnosLista) {
          if (lotVals[t] && turnoHabilitado(t, horaNum, minNum)) {
            fila[t] = lotVals[t];
            updated = true;
            oficialOk = true;
          }
        }
      }
      for (const [extKey, lista] of Object.entries(lotba.extractos)) {
        data.quinielaTabla.extractos[extKey] = lista;
        updated = true;
      }
      if (oficialOk) {
        data.quinielaTabla.fuente = 'Lotería de la Ciudad / Lotería de la Provincia (oficial)';
      }
    }

    // 0-oficial-B. FUENTE OFICIAL PROVINCIA: Lotería de la Provincia (IPLyC) — directa y con fecha exacta.
    const iplyc = await fetchIplycProvinciaOficial(fechaPizarra);
    if (iplyc && data.quinielaTabla?.filas) {
      const filaProv = data.quinielaTabla.filas.find((f) => f.loteria === 'Provincia');
      if (filaProv) {
        for (const t of turnosLista) {
          if (iplyc.turnos[t] && turnoHabilitado(t, horaNum, minNum)) {
            filaProv[t] = iplyc.turnos[t];
            updated = true;
            oficialOk = true;
          }
        }
      }
      for (const [extKey, lista] of Object.entries(iplyc.extractos)) {
        data.quinielaTabla.extractos[extKey] = lista;
        updated = true;
      }
    }

    // 1. Respaldo y Montevideo: Jugando Online (solo completa huecos que las fuentes oficiales aún no publicaron
    // y trae Montevideo, siempre verificando fecha exacta + validación celda por celda).
    let quinielaOk = false;
    let jugOnlineEsDeHoy = false;
    const html = await fetchHtml('https://www.jugandoonline.com.ar/rHome.aspx');
    if (html && data.quinielaTabla?.filas) {
      const clean = stripTags(
        html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      );

      jugOnlineEsDeHoy = fuenteCoincideConFecha(clean, fechaPizarra);

      if (jugOnlineEsDeHoy) {
        const normalizeVal = (v) => (v && /^\d{4}$/.test(v) ? v : '—');
        const candidatas = JSON.parse(JSON.stringify(data.quinielaTabla.filas));
        let matchedAny = false;

        for (const fila of candidatas) {
          const loteriaEscaped = fila.loteria.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(
            `${loteriaEscaped}\\s+Previa\\s+(\\d{4}|-{2,4})\\s+Primera\\s+(\\d{4}|-{2,4})\\s+Matutina\\s+(\\d{4}|-{2,4})\\s+Vespertina\\s+(\\d{4}|-{2,4})\\s+Nocturna\\s+(\\d{4}|-{2,4})`,
            'i'
          );
          const match = clean.match(regex);
          if (match) {
            const isMontevideo = fila.loteria.toLowerCase().includes('montevideo');
            const parsed = {
              previa: turnoHabilitado('previa', horaNum, minNum) ? normalizeVal(match[1]) : '—',
              primera: turnoHabilitado('primera', horaNum, minNum) ? normalizeVal(match[2]) : '—',
              matutina:
                !turnoHabilitado('matutina', horaNum, minNum) || (isMontevideo && horaNum < 15)
                  ? '—'
                  : normalizeVal(match[3]),
              vespertina: turnoHabilitado('vespertina', horaNum, minNum)
                ? normalizeVal(match[4])
                : '—',
              nocturna:
                !turnoHabilitado('nocturna', horaNum, minNum) || (isMontevideo && horaNum < 21)
                  ? '—'
                  : normalizeVal(match[5]),
            };
            // Prioridad absoluta a los datos oficiales: solo llena turnos que todavía estén vacíos ('—')
            for (const t of turnosLista) {
              if ((!fila[t] || fila[t] === '—') && parsed[t] !== '—') {
                fila[t] = parsed[t];
                matchedAny = true;
              }
            }
          }
        }

        if (matchedAny && !esDuplicadoDeDiaAnterior(candidatas, prevFilas)) {
          // Validación celda por celda: si alguna lotería puntual quedó con el mismo número de ayer,
          // se cruza contra QuinielasYa antes de aceptarlo.
          const celdasSospechosas = [];
          if (Array.isArray(prevFilas)) {
            for (const fila of candidatas) {
              const prevFila = prevFilas.find((p) => p.loteria === fila.loteria);
              if (!prevFila) continue;
              for (const t of turnosLista) {
                const origFila = data.quinielaTabla.filas.find((f) => f.loteria === fila.loteria);
                const vinoDeOficial = origFila && origFila[t] && origFila[t] !== '—';
                if (!vinoDeOficial && fila[t] && fila[t] !== '—' && prevFila[t] === fila[t]) {
                  celdasSospechosas.push({ fila, turno: t, valor: fila[t] });
                }
              }
            }
          }

          if (celdasSospechosas.length > 0) {
            const qyaMap = await fetchQuinielasYaMap(candidatas, horaNum, minNum, fechaPizarra);
            for (const item of celdasSospechosas) {
              const altVal = qyaMap?.[item.fila.loteria]?.[item.turno] || '—';
              if (altVal === item.valor) {
                item.fila[item.turno] = altVal;
              } else if (altVal !== '—') {
                item.fila[item.turno] = altVal;
              } else {
                item.fila[item.turno] = '—';
              }
            }
          }

          data.quinielaTabla.filas = candidatas;
          updated = true;
          quinielaOk = true;
        }
      } else if (!oficialOk) {
        console.log('Jugando Online todavía muestra fecha anterior; se mantiene la placa limpia.');
      }
    }

    // 1-respaldo. Si ni las fuentes oficiales ni Jugando Online trajeron resultados, consulta QuinielasYa.
    if (!oficialOk && !quinielaOk && data.quinielaTabla?.filas) {
      const qyaMap = await fetchQuinielasYaMap(data.quinielaTabla.filas, horaNum, minNum, fechaPizarra);
      if (qyaMap) {
        const candidatasB = JSON.parse(JSON.stringify(data.quinielaTabla.filas));
        let nuevosCount = 0;
        for (const fila of candidatasB) {
          const vals = qyaMap[fila.loteria];
          if (!vals) continue;
          for (const t of turnosLista) {
            fila[t] = vals[t] || '—';
            if (fila[t] !== '—') nuevosCount += 1;
          }
        }
        if (nuevosCount > 0 && !esDuplicadoDeDiaAnterior(candidatasB, prevFilas)) {
          data.quinielaTabla.filas = candidatasB;
          updated = true;
        }
      }
    }

    // 1b. Completa los 20 números faltantes desde Jugando Online (ej. Montevideo) solo si la cabeza coincide.
    if (jugOnlineEsDeHoy) {
      const turnoUrls = [
        { key: 'previa', url: 'https://www.jugandoonline.com.ar/Quiniela-Previa.aspx' },
        { key: 'primera', url: 'https://www.jugandoonline.com.ar/Quiniela-Primera.aspx' },
        { key: 'matutina', url: 'https://www.jugandoonline.com.ar/Quiniela-Matutina.aspx' },
        { key: 'vespertina', url: 'https://www.jugandoonline.com.ar/Quiniela-Vespertina.aspx' },
        { key: 'nocturna', url: 'https://www.jugandoonline.com.ar/Quiniela-Nocturna.aspx' },
      ];
      for (const t of turnoUrls) {
        if (!turnoHabilitado(t.key, horaNum, minNum)) continue;
        const faltaAlguno = data.quinielaTabla.filas.some(
          (f) => f[t.key] && f[t.key] !== '—' && !data.quinielaTabla.extractos[`${f.loteria}_${t.key}`]
        );
        if (!faltaAlguno) continue;
        const ext = await parseExtractosTurno(t.key, t.url, horaNum);
        for (const [extKey, lista] of Object.entries(ext)) {
          const [lotName] = extKey.split('_');
          const fila = data.quinielaTabla.filas.find((f) => f.loteria === lotName);
          if (
            fila &&
            fila[t.key] &&
            fila[t.key] !== '—' &&
            lista[0] === fila[t.key] &&
            !data.quinielaTabla.extractos[extKey]
          ) {
            data.quinielaTabla.extractos[extKey] = lista;
            updated = true;
          }
        }
      }
    }
  }

  // Sincroniza el día de pizarra dentro del historial SOLO si es una jornada con sorteos de Quiniela,
  // y conserva los últimos 30 días reales.
  if (data.quinielaTabla?.fecha && !esDiaSinQuiniela(data.quinielaTabla.fecha, feriadosSet)) {
    data.historial[data.quinielaTabla.fecha] = {
      filas: JSON.parse(JSON.stringify(data.quinielaTabla.filas)),
      extractos: JSON.parse(JSON.stringify(data.quinielaTabla.extractos || {})),
    };
  }
  const keys = Object.keys(data.historial)
    .filter((k) => !esDiaSinQuiniela(k, feriadosSet))
    .sort((a, b) => {
      const [da, ma, ya] = a.split('/').map(Number);
      const [db, mb, yb] = b.split('/').map(Number);
      return new Date(ya, ma - 1, da) - new Date(yb, mb - 1, db);
    });
  if (keys.length > 30) {
    for (const oldKey of keys.slice(0, keys.length - 30)) {
      delete data.historial[oldKey];
    }
  }

  // 2. Último sorteo de Quini 6 (QuinielasYa)
  const htmlQuiniRes = await fetchHtml('https://www.quinielasya.com.ar/quini6.asp');
  if (htmlQuiniRes && data.quini6) {
    const cleanQ = stripTags(
      htmlQuiniRes
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    );
    const headerQ = cleanQ.match(/Quini\s*6\s*Nro:\s*(\d+)\s*Fecha:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i);
    if (headerQ) {
      data.quini6.sorteo = `Sorteo N° ${headerQ[1]} · ${headerQ[2]}`;
      updated = true;
    }

    const pad6 = (m) => m.slice(1, 7).map((n) => n.padStart(2, '0'));
    const trad = cleanQ.match(/MODALIDAD\s+TRADICIONAL\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/i);
    const seg = cleanQ.match(/MODALIDAD\s+SEGUNDA\s+VUELTA\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/i);
    const rev = cleanQ.match(/MODALIDAD\s+REVANCHA\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/i);
    const ss = cleanQ.match(/MODALIDAD\s+SIEMPRE\s+SALE\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/i);

    if (trad && seg && rev && ss && Array.isArray(data.quini6.modalidades) && data.quini6.modalidades.length >= 4) {
      data.quini6.modalidades[0].numeros = pad6(trad);
      data.quini6.modalidades[1].numeros = pad6(seg);
      data.quini6.modalidades[2].numeros = pad6(rev);
      data.quini6.modalidades[3].numeros = pad6(ss);
      updated = true;
    }
  }

  // 3. Último sorteo de Loto Plus (JSON oficial de Lotería de la Ciudad)
  const rawLotoRes = await fetchHtml('https://loto.loteriadelaciudad.gob.ar/includes/resultados-data.php');
  if (rawLotoRes && data.lotoplus) {
    const mLoto = rawLotoRes.match(/window\.RESULTADOS_DATA\s*=\s*(\[[\s\S]*?\]);/);
    if (mLoto?.[1]) {
      try {
        const lotoArr = JSON.parse(mLoto[1]);
        if (Array.isArray(lotoArr) && lotoArr.length > 0) {
          const latest = lotoArr
            .slice()
            .sort((a, b) => Number(b.sorteo || 0) - Number(a.sorteo || 0))[0];
          const juegos = latest?.numeros_juegos;
          if (latest?.sorteo && latest?.fecha && juegos) {
            const newSorteoStr = `Sorteo N° ${latest.sorteo} · ${latest.fecha}`;
            const sorteoCambio = data.lotoplus.sorteo !== newSorteoStr;
            const modOrder = ['Tradicional', 'Match', 'Desquite', 'Sale o Sale'];
            if (Array.isArray(data.lotoplus.modalidades) && data.lotoplus.modalidades.length >= 4) {
              modOrder.forEach((modName, idx) => {
                const nums = juegos[modName];
                if (Array.isArray(nums) && nums.length === 6) {
                  data.lotoplus.modalidades[idx].numeros = nums.map((n) =>
                    String(n).trim().padStart(2, '0')
                  );
                  if (sorteoCambio) {
                    data.lotoplus.modalidades[idx].estado = 'Resultados oficiales';
                  }
                }
              });
            }
            const plusArr = juegos['Número Plus'] || juegos['Numero Plus'];
            if (Array.isArray(plusArr) && plusArr[0] !== undefined) {
              data.lotoplus.numeroPlus = String(plusArr[0]).trim().padStart(2, '0');
            }
            data.lotoplus.sorteo = newSorteoStr;
            updated = true;
          }
        }
      } catch {
        // Ignorar error de parseo puntual
      }
    }
  }

  const snapshotDespues = JSON.stringify({
    quinielaTabla: data.quinielaTabla,
    historial: data.historial,
    quini6: data.quini6,
    lotoplus: data.lotoplus,
  });

  if (updated && snapshotDespues !== snapshotAntes) {
    data.actualizado = `${fecha} · ${hora} hs`;
    data.quinielaTabla.fecha = fechaPizarra;
    await writeFile(RESULTADOS_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log('resultados.json actualizado con datos nuevos:', data.actualizado, '| pizarra:', fechaPizarra);
  } else {
    console.log('resultados.json sin cambios nuevos en esta ejecución.');
  }

  await actualizarEstadisticasHistoricas(data, feriadosSet, fechaPizarra);
}

async function actualizarEstadisticasHistoricas(resultadosData, feriadosSet, fechaPizarra) {
  const turnos = ['previa', 'primera', 'matutina', 'vespertina', 'nocturna'];
  const parseFechaMs = (str) => {
    const [d, m, y] = String(str).split('/').map(Number);
    return new Date(y, m - 1, d).getTime();
  };
  const pizarraMs = parseFechaMs(fechaPizarra);

  let stats = { desde: null, actualizado: '', jornadas: {} };
  let existed = false;
  try {
    const raw = await readFile(ESTADISTICAS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      stats = {
        desde: parsed.desde || null,
        actualizado: parsed.actualizado || '',
        jornadas: parsed.jornadas && typeof parsed.jornadas === 'object' ? parsed.jornadas : {},
      };
      existed = true;
    }
  } catch {
    // Si estadisticas.json no existe aún, se inicializa desde cero.
  }

  const jornadasAntes = JSON.stringify(stats.jornadas);
  const desdeAntes = stats.desde;

  // Fusiona idempotentemente cada jornada válida de resultadosData.historial (NUNCA borra fechas antiguas)
  const historial = resultadosData?.historial && typeof resultadosData.historial === 'object'
    ? resultadosData.historial
    : {};

  for (const [rawFecha, entry] of Object.entries(historial)) {
    const fechaNorm = normalizarFechaStr(rawFecha);
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(fechaNorm)) continue;
    if (esDiaSinQuiniela(fechaNorm, feriadosSet)) continue;
    if (parseFechaMs(fechaNorm) > pizarraMs) continue;
    if (!Array.isArray(entry?.filas)) continue;

    for (const fila of entry.filas) {
      if (!fila?.loteria) continue;
      for (const t of turnos) {
        const val = String(fila[t] || '').trim();
        if (/^\d{4}$/.test(val)) {
          if (!stats.jornadas[fechaNorm]) stats.jornadas[fechaNorm] = {};
          if (!stats.jornadas[fechaNorm][fila.loteria]) stats.jornadas[fechaNorm][fila.loteria] = {};
          stats.jornadas[fechaNorm][fila.loteria][t] = val;
        }
      }
    }
  }

  // Reordena las jornadas cronológicamente sin eliminar ninguna fecha histórica
  const sortedKeys = Object.keys(stats.jornadas).sort((a, b) => parseFechaMs(a) - parseFechaMs(b));
  const orderedJornadas = {};
  for (const k of sortedKeys) {
    orderedJornadas[k] = stats.jornadas[k];
  }
  stats.jornadas = orderedJornadas;
  stats.desde = sortedKeys[0] || stats.desde || null;

  const jornadasDespues = JSON.stringify(stats.jornadas);
  if (!existed || jornadasDespues !== jornadasAntes || stats.desde !== desdeAntes) {
    const { fecha, hora } = fechaArgentina();
    stats.actualizado = `${fecha} · ${hora} hs`;
    await writeFile(ESTADISTICAS_PATH, JSON.stringify(stats, null, 2) + '\n', 'utf8');
    console.log('estadisticas.json actualizado:', stats.actualizado, '| jornadas acumuladas:', sortedKeys.length);
  } else {
    console.log('estadisticas.json sin cambios nuevos en esta ejecución.');
  }
}

function calcularSemanaLunesAR(dateObj = new Date()) {
  // Corte lunes 07:00 hs AR: restar 7 horas garantiza que lunes 06:59 aún pertenezca a la semana anterior
  const shifted = new Date(dateObj.getTime() - CORTE_DIA_HORA * 60 * 60 * 1000);
  const fechaAR = formatearFechaAR(shifted);
  const [d, m, y] = fechaAR.split('/').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dow = utcDay.getUTCDay(); // 0=Dom, 1=Lun, ..., 6=Sáb
  const daysSinceMonday = (dow + 6) % 7;
  const monday = new Date(Date.UTC(y, m - 1, d - daysSinceMonday, 12, 0, 0));
  const dd = String(monday.getUTCDate()).padStart(2, '0');
  const mm = String(monday.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = monday.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function horoscopoEsValido(data) {
  if (!data || !Array.isArray(data.signos) || data.signos.length !== 12) return false;
  const todos = [];
  for (const s of data.signos) {
    if (!s || typeof s.signo !== 'string' || !Array.isArray(s.numeros) || s.numeros.length !== 3) {
      return false;
    }
    for (const n of s.numeros) {
      if (typeof n !== 'string' || !/^\d{2}$/.test(n)) return false;
      todos.push(n);
    }
  }
  return todos.length === 36 && new Set(todos).size === 36;
}

function generarSignosHoroscopoUnicos() {
  const SIGNOS_ORDEN = [
    { signo: 'Aries', simbolo: '♈' },
    { signo: 'Tauro', simbolo: '♉' },
    { signo: 'Géminis', simbolo: '♊' },
    { signo: 'Cáncer', simbolo: '♋' },
    { signo: 'Leo', simbolo: '♌' },
    { signo: 'Virgo', simbolo: '♍' },
    { signo: 'Libra', simbolo: '♎' },
    { signo: 'Escorpio', simbolo: '♏' },
    { signo: 'Sagitario', simbolo: '♐' },
    { signo: 'Capricornio', simbolo: '♑' },
    { signo: 'Acuario', simbolo: '♒' },
    { signo: 'Piscis', simbolo: '♓' },
  ];

  const mazo = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'));
  for (let i = mazo.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    [mazo[i], mazo[j]] = [mazo[j], mazo[i]];
  }

  const seleccionados = mazo.slice(0, 36);
  if (
    seleccionados.length !== 36 ||
    !seleccionados.every((n) => /^\d{2}$/.test(n)) ||
    new Set(seleccionados).size !== 36
  ) {
    throw new Error('Error de validación: los 36 números generados del horóscopo no son únicos.');
  }

  return SIGNOS_ORDEN.map((s, idx) => ({
    signo: s.signo,
    simbolo: s.simbolo,
    numeros: seleccionados.slice(idx * 3, idx * 3 + 3),
  }));
}

async function actualizarHoroscopo(nowDate = new Date()) {
  const semanaActual = calcularSemanaLunesAR(nowDate);

  let prevData = null;
  try {
    const prevRaw = await readFile(HOROSCOPO_PATH, 'utf8');
    prevData = JSON.parse(prevRaw);
  } catch {
    // Si horoscopo.json no existe o está corrupto, se regenera.
  }

  const prevValido = horoscopoEsValido(prevData);
  const prevSemana = prevData?.semanaLunes ? normalizarFechaStr(prevData.semanaLunes) : null;

  if (prevValido && prevSemana === semanaActual) {
    console.log('horoscopo.json vigente para la semana del lunes', semanaActual, '— sin cambios.');
    return;
  }

  const nuevosSignos = generarSignosHoroscopoUnicos();
  const payload = {
    semanaLunes: semanaActual,
    fuente: 'Generación semanal automática EZE-LAR',
    signos: nuevosSignos,
  };

  if (!horoscopoEsValido(payload)) {
    throw new Error('Error interno: horoscopo.json generado no superó la validación de 36 únicos.');
  }

  await writeFile(HOROSCOPO_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log('horoscopo.json regenerado para la semana del lunes:', semanaActual);
}

await actualizarPozos();
await actualizarResultados();
await actualizarHoroscopo();
