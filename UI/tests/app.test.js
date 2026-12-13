import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import App from '../src/App.svelte';
import * as api from '../src/lib/api.js';

vi.mock('chart.js', () => {
  class Chart {
    static register() {}
    constructor(_c, cfg) {
      this.data = cfg.data;
      this.update = vi.fn();
      this.destroy = vi.fn();
    }
  }
  const nulo = class {};
  return { Chart, LineController: nulo, LineElement: nulo, PointElement: nulo, LinearScale: nulo, CategoryScale: nulo, Tooltip: nulo };
});

vi.mock('../src/lib/api.js', async (original) => ({
  ...(await original()),
  getEquipos: vi.fn(),
  getAlarmas: vi.fn(),
  getLecturas: vi.fn(),
}));

const equipos = [
  { equipo_id: 'EQ_01', temperatura_c: 4.1, estado: 'on', timestamp: '2026-12-11 12:00:00' },
  { equipo_id: 'EQ_02', temperatura_c: 9.5, estado: 'on', timestamp: '2026-12-11 12:00:00' },
];
const alarmas = [
  { equipo_id: 'EQ_02', tipo_alarma: 'TEMP_ALTA_SOSTENIDA', inicio: '2026-12-11 11:00:00', fin: '2026-12-11 11:40:00', duracion_min: 40, en_curso: 0 },
];
const lecturas = (id) => [{ equipo_id: id, timestamp: '2026-12-11 12:00:00', temperatura_c: 4, estado: 'on' }];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('App', () => {
  it('carga los datos, selecciona el primer equipo y cambia al hacer clic en una alarma', async () => {
    api.getEquipos.mockResolvedValue(equipos);
    api.getAlarmas.mockResolvedValue(alarmas);
    api.getLecturas.mockImplementation(async (id) => lecturas(id));
    render(App);
    expect(await screen.findByTestId('fila-EQ_01')).toBeInTheDocument();
    await vi.waitFor(() => expect(api.getLecturas).toHaveBeenCalledWith('EQ_01', 2));
    await fireEvent.click(screen.getAllByTestId('alarma-item')[0]);
    await vi.waitFor(() => expect(api.getLecturas).toHaveBeenLastCalledWith('EQ_02', 2));
  });

  it('muestra un error si la API falla', async () => {
    api.getEquipos.mockRejectedValue(new Error('HTTP 503'));
    api.getAlarmas.mockResolvedValue([]);
    render(App);
    expect((await screen.findByRole('alert')).textContent).toContain('HTTP 503');
  });

  it('muestra el error si fallan las lecturas al seleccionar', async () => {
    api.getEquipos.mockResolvedValue(equipos);
    api.getAlarmas.mockResolvedValue(alarmas);
    api.getLecturas.mockResolvedValueOnce(lecturas('EQ_01')).mockRejectedValue(new Error('caída'));
    render(App);
    await screen.findByTestId('fila-EQ_02');
    await fireEvent.click(screen.getByTestId('fila-EQ_02'));
    expect((await screen.findByRole('alert')).textContent).toContain('caída');
  });
});
