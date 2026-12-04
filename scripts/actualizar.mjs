import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const POZOS_PATH = resolve(ROOT, 'pozos.json');
const RESULTADOS_PATH = resolve(ROOT, 'resultados.json');

function fechaArgentina() {
  const now = new Date();
  const fecha = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);
  const hora = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return { fecha, hora };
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

async function actualizarPozos() {
  const raw = await readFile(POZOS_PATH, 'utf8');
  const data = JSON.parse(raw);
  const { fecha } = fechaArgentina();
  let updated = false;

  // Ejemplo extensible: consulta de páginas públicas de pozos estimados.
  // Si alguna fuente cambia o no responde, conserva el último valor válido.
  const htmlQuini = await fetchHtml('https://www.loteriasantafe.gov.ar/');
  if (htmlQuini) {
    const text = stripTags(htmlQuini);
    const match = text.match(/Quini\s*6[^$]{0,80}(\$\s?[\d.,]+\s*(?:millones|M)?)/i);
    if (match?.[1]) {
      data.pozos.quini6.monto = match[1].replace(/\s+/g, ' ').trim();
      updated = true;
    }
  }

  if (updated) {
    data.actualizado = fecha;
    await writeFile(POZOS_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log('pozos.json actualizado:', data.actualizado);
  } else {
    console.log('pozos.json sin cambios automáticos en esta ejecución.');
  }
}

async function actualizarResultados() {
  const raw = await readFile(RESULTADOS_PATH, 'utf8');
  const data = JSON.parse(raw);
  const { fecha, hora } = fechaArgentina();
  const horaNum = Number(hora.split(':')[0]);
  let updated = false;

  // Si cambió el día, blanquea toda la tabla antes de cargar los nuevos sorteos.
  if (data.quinielaTabla?.filas && data.quinielaTabla.fecha !== fecha) {
    for (const fila of data.quinielaTabla.filas) {
      fila.previa = '—';
      fila.primera = '—';
      fila.matutina = '—';
      fila.vespertina = '—';
      fila.nocturna = '—';
    }
    data.quinielaTabla.fecha = fecha;
    updated = true;
  }

  // Consulta Jugando Online (rHome.aspx) para completar todas las loterías del día.
  const html = await fetchHtml('https://www.jugandoonline.com.ar/rHome.aspx');
  if (html && data.quinielaTabla?.filas) {
    const clean = stripTags(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    );

    const normalizeVal = (v) => (v && /^\d{4}$/.test(v) ? v : '—');

    for (const fila of data.quinielaTabla.filas) {
      const loteriaEscaped = fila.loteria.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(
        `${loteriaEscaped}\\s+Previa\\s+(\\d{4}|-{2,4})\\s+Primera\\s+(\\d{4}|-{2,4})\\s+Matutina\\s+(\\d{4}|-{2,4})\\s+Vespertina\\s+(\\d{4}|-{2,4})\\s+Nocturna\\s+(\\d{4}|-{2,4})`,
        'i'
      );
      const match = clean.match(regex);
      if (match) {
        const isMontevideo = fila.loteria.toLowerCase().includes('montevideo');
        fila.previa = normalizeVal(match[1]);
        fila.primera = normalizeVal(match[2]);
        // Jugando Online suele dejar los números del día anterior en Montevideo hasta su horario de sorteo
        fila.matutina = isMontevideo && horaNum < 15 ? '—' : normalizeVal(match[3]);
        fila.vespertina = normalizeVal(match[4]);
        fila.nocturna = isMontevideo && horaNum < 21 ? '—' : normalizeVal(match[5]);
        updated = true;
      }
    }
  }

  if (updated) {
    data.actualizado = `${fecha} · ${hora} hs`;
    data.quinielaTabla.fecha = fecha;
    await writeFile(RESULTADOS_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log('resultados.json actualizado desde Jugando Online:', data.actualizado);
  } else {
    console.log('resultados.json sin cambios automáticos en esta ejecución.');
  }
}

await actualizarPozos();
await actualizarResultados();
