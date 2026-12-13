// Narrador para los videos e2e: cursor visible, pulso al hacer clic y subtítulos.
const OVERLAY = () => {
  if (window.__narrador) return;
  window.__narrador = true;
  const montar = () => {
    const estilo = document.createElement('style');
    estilo.textContent = `
      #nar-cursor { position: fixed; z-index: 2147483647; left: 0; top: 0; width: 22px; height: 22px;
        margin: -4px 0 0 -4px; pointer-events: none; transition: transform 60ms linear; }
      #nar-cursor svg { filter: drop-shadow(0 1px 2px rgba(0,0,0,.6)); }
      .nar-pulso { position: fixed; z-index: 2147483646; width: 14px; height: 14px; margin: -7px 0 0 -7px;
        border-radius: 50%; border: 3px solid #e11d48; pointer-events: none; animation: nar-pulso 600ms ease-out forwards; }
      @keyframes nar-pulso { from { transform: scale(1); opacity: 1; } to { transform: scale(4); opacity: 0; } }
      #nar-subtitulos { position: fixed; z-index: 2147483647; right: 16px; bottom: 16px; max-width: 460px;
        padding: 10px 14px; border-radius: 8px; background: rgba(15,23,42,.92); color: #fff;
        font: 600 16px/1.35 system-ui, sans-serif; pointer-events: none; display: none; }`;
    document.head.appendChild(estilo);
    const cursor = document.createElement('div');
    cursor.id = 'nar-cursor';
    cursor.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2 L3 17 L7 13 L10 20 L13 19 L10 12 L16 12 Z" fill="#fff" stroke="#111" stroke-width="1.5"/></svg>';
    cursor.style.display = 'none';
    const caja = document.createElement('div');
    caja.id = 'nar-subtitulos';
    document.body.append(cursor, caja);
    document.addEventListener('mousemove', (e) => {
      cursor.style.display = 'block';
      cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }, true);
    document.addEventListener('mousedown', (e) => {
      const p = document.createElement('div');
      p.className = 'nar-pulso';
      p.style.left = e.clientX + 'px';
      p.style.top = e.clientY + 'px';
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 700);
    }, true);
  };
  if (document.body) montar();
  else document.addEventListener('DOMContentLoaded', montar);
};

/** Inyecta el overlay en cada documento que cargue la página. Llamar antes de goto. */
export async function instalarNarrador(page) {
  await page.addInitScript(OVERLAY);
}

/** Muestra un subtítulo y espera lo suficiente para poder leerlo en el video. */
export async function narrate(page, texto) {
  await page.evaluate((t) => {
    const caja = document.getElementById('nar-subtitulos');
    if (!caja) return;
    caja.textContent = t;
    caja.style.display = 'block';
  }, texto);
  await page.waitForTimeout(Math.min(4000, 1200 + texto.length * 40));
}

/** Mueve el mouse en varios pasos al centro del elemento, pausa y hace clic. */
export async function clickVisible(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const caja = await locator.boundingBox();
  if (!caja) throw new Error('El elemento no es visible');
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2, { steps: 25 });
  await page.waitForTimeout(600);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(400);
}
