# Agencia Oficial EZE-LAR — Landing Page

Proyecto web estático para atraer clientes del barrio (Ituzaingó) al WhatsApp oficial de la agencia (`+54 11 3955-1160`).

## Estructura de archivos
- `index.html`: Página principal.
- `styles.css`: Estilos con paleta oficial de Lotería.
- `script.js`: Lógica de WhatsApp, horario en vivo, pozos y resultados.
- `pozos.json`: Pozos estimados de cada sorteo.
- `resultados.json`: Últimos resultados mostrados en la web.
- `.github/workflows/actualizar-datos.yml` + `scripts/actualizar.mjs`: Automatización en GitHub Actions para actualizar `pozos.json` y `resultados.json` automáticamente.

## Cómo publicarla gratis con actualización automática
1. Creá una cuenta gratuita en **GitHub** (`github.com`) y subí todo el contenido de esta carpeta a un repositorio nuevo (puede ser público o privado).
2. En **Netlify** (`app.netlify.com`) o **Vercel** (`vercel.com`), elegí *"Import from GitHub"* y seleccioná tu repositorio. En 1 minuto tu web queda online gratis.
3. Cada vez que **GitHub Actions** ejecute `scripts/actualizar.mjs` (3 veces al día automáticamente o cuando lo dispares a mano desde la pestaña **Actions** de GitHub), actualizará `pozos.json` y `resultados.json` y tu web se republicará sola.

> **Nota:** Si alguna web oficial de lotería cambia su diseño o bloquea consultas automáticas, el script conserva el último dato válido para que la página nunca se rompa, y también podés editar `pozos.json` o `resultados.json` directo desde GitHub (o el celular) en segundos.
