import { test, expect } from '@playwright/test';
import { instalarNarrador, narrate, clickVisible } from '../support/narrator.js';

test('alarmas: se listan las dos alarmas y al hacer clic cambia el gráfico', async ({ page }) => {
  await instalarNarrador(page);
  await page.goto('/');

  await narrate(page, 'La lista muestra las alarmas detectadas por el Analizer.');
  const lista = page.getByTestId('lista-alarmas');
  await expect(lista).toBeVisible();
  const sinReporte = lista.locator('[data-testid="alarma-item"][data-equipo="EQ_04"][data-tipo="SIN_REPORTE"]');
  const tempAlta = lista.locator('[data-testid="alarma-item"][data-equipo="EQ_02"][data-tipo="TEMP_ALTA_SOSTENIDA"]');
  await expect(sinReporte).toContainText('2026-12-11 09:00:00');
  await expect(sinReporte).toContainText('35 min');
  await expect(tempAlta).toContainText('2026-12-11 14:20:00');
  await expect(tempAlta).toContainText('40 min');

  const grafico = page.getByTestId('grafico-temperatura');
  await narrate(page, 'EQ_04 sin reporte desde las 09:00 (35 min). Hacemos clic en ella.');
  await clickVisible(page, sinReporte);
  await expect(grafico).toHaveAttribute('data-equipo', 'EQ_04');

  await narrate(page, 'El gráfico cambió a EQ_04. Ahora EQ_02: temperatura alta sostenida.');
  await clickVisible(page, tempAlta);
  await expect(grafico).toHaveAttribute('data-equipo', 'EQ_02');
  await narrate(page, 'El gráfico cambió a EQ_02.');
});
