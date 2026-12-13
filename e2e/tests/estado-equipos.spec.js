import { test, expect } from '@playwright/test';
import { instalarNarrador, narrate, clickVisible } from '../support/narrator.js';

test('estado de equipos: tabla de 5 equipos y gráfico de EQ_02 de 2 h', async ({ page }) => {
  await instalarNarrador(page);
  await page.goto('/');

  await narrate(page, 'La tabla muestra el último estado de cada equipo.');
  const tabla = page.getByTestId('tabla-equipos');
  await expect(tabla).toBeVisible();
  for (const id of ['EQ_01', 'EQ_02', 'EQ_03', 'EQ_04', 'EQ_05']) {
    await expect(page.getByTestId(`fila-${id}`)).toBeVisible();
  }
  await expect(tabla.locator('[data-testid^="fila-"]')).toHaveCount(5);

  await narrate(page, 'Elegimos EQ_02 para ver su temperatura.');
  await clickVisible(page, page.getByTestId('fila-EQ_02'));

  const grafico = page.getByTestId('grafico-temperatura');
  await expect(grafico).toHaveAttribute('data-equipo', 'EQ_02');
  await expect(grafico).toHaveAttribute('data-desde', /2026-12-11 21:55:00/);
  await expect(grafico).toHaveAttribute('data-hasta', /2026-12-11 23:55:00/);
  await expect(page.getByTestId('grafico-canvas')).toBeVisible();
  await narrate(page, 'El gráfico cubre 2 horas hasta la última lectura: 21:55 a 23:55.');
});
