import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import EquiposTable from '../src/lib/EquiposTable.svelte';
import AlarmasList from '../src/lib/AlarmasList.svelte';
import TempChart from '../src/lib/TempChart.svelte';

// jsdom no implementa canvas: se reemplaza Chart.js por un doble que registra los datos
const instancias = [];
vi.mock('chart.js', () => {
  class Chart {
    static register() {}
    constructor(_canvas, cfg) {
      this.data = cfg.data;
      this.update = vi.fn();
      this.destroy = vi.fn();
      instancias.push(this);
    }
  }
  const nulo = class {};
  return { Chart, LineController: nulo, LineElement: nulo, PointElement: nulo, LinearScale: nulo, CategoryScale: nulo, Tooltip: nulo };
});

afterEach(() => {
  cleanup();
  instancias.length = 0;
});

const equipos = [
  { equipo_id: 'EQ_02', temperatura_c: 9.5, estado: 'on', timestamp: '2026-12-11 12:00:00' },
  { equipo_id: 'EQ_01', temperatura_c: 4.1, estado: 'off', timestamp: '2026-12-11 11:50:00' },
  { equipo_id: 'EQ_03', temperatura_c: 2.0, estado: 'on', timestamp: '2026-12-11 12:10:00' },
];

const ids = () => screen.getAllByRole('row').slice(1).map((r) => r.dataset.testid);

describe('EquiposTable', () => {
  it('muestra una fila por equipo con badge on/off', () => {
    render(EquiposTable, { equipos });
    expect(ids()).toEqual(['fila-EQ_01', 'fila-EQ_02', 'fila-EQ_03']);
    expect(within(screen.getByTestId('fila-EQ_01')).getByText('off')).toHaveClass('off');
    expect(within(screen.getByTestId('fila-EQ_02')).getByText('on')).toHaveClass('on');
  });

  it('ordena por columna y alterna el sentido', async () => {
    render(EquiposTable, { equipos });
    await fireEvent.click(screen.getByRole('button', { name: /Temp/ }));
    expect(ids()).toEqual(['fila-EQ_03', 'fila-EQ_01', 'fila-EQ_02']);
    await fireEvent.click(screen.getByRole('button', { name: /Temp/ }));
    expect(ids()).toEqual(['fila-EQ_02', 'fila-EQ_01', 'fila-EQ_03']);
  });

  it('al hacer clic en una fila selecciona el equipo', async () => {
    const onselect = vi.fn();
    render(EquiposTable, { equipos, onselect });
    await fireEvent.click(screen.getByTestId('fila-EQ_03'));
    expect(onselect).toHaveBeenCalledWith('EQ_03');
  });
});

describe('AlarmasList', () => {
  const alarmas = [
    { id: 1, equipo_id: 'EQ_04', tipo_alarma: 'SIN_REPORTE', inicio: '2026-12-11 09:00:00', duracion_min: 35, en_curso: 0 },
    { id: 2, equipo_id: 'EQ_02', tipo_alarma: 'TEMP_ALTA_SOSTENIDA', inicio: '2026-12-11 14:20:00', duracion_min: 40, en_curso: 1 },
  ];

  it('lista las alarmas y marca las en curso', () => {
    render(AlarmasList, { alarmas });
    expect(screen.getAllByTestId('alarma-item')).toHaveLength(2);
    expect(screen.getByText('en curso')).toBeInTheDocument();
  });

  it('al hacer clic selecciona el equipo de la alarma', async () => {
    const onselect = vi.fn();
    render(AlarmasList, { alarmas, onselect });
    await fireEvent.click(screen.getAllByTestId('alarma-item')[1]);
    expect(onselect).toHaveBeenCalledWith('EQ_02');
  });

  it('muestra un mensaje si no hay alarmas', () => {
    render(AlarmasList, { alarmas: [] });
    expect(screen.getByText(/Sin alarmas/)).toBeInTheDocument();
  });
});

describe('TempChart', () => {
  const lecturas = [
    { timestamp: '2026-12-11 13:00:00', temperatura_c: 5, estado: 'on' },
    { timestamp: '2026-12-11 15:00:00', temperatura_c: 9, estado: 'on' },
  ];

  it('expone equipo y rango de 2 h en el DOM y usa etiquetas HH:mm', () => {
    render(TempChart, { equipos, equipoId: 'EQ_02', lecturas, horas: 2 });
    const g = screen.getByTestId('grafico-temperatura');
    expect(g.dataset).toMatchObject({
      equipo: 'EQ_02',
      desde: '2026-12-11 13:00:00',
      hasta: '2026-12-11 15:00:00',
    });
    expect(instancias[0].data.labels).toEqual(['13:00', '15:00']);
    expect(screen.getByTestId('grafico-canvas')).toBeInTheDocument();
  });

  it('el selector de equipo notifica el cambio', async () => {
    const onselect = vi.fn();
    render(TempChart, { equipos, equipoId: 'EQ_02', lecturas, onselect });
    await fireEvent.change(screen.getByTestId('selector-equipo'), { target: { value: 'EQ_03' } });
    expect(onselect).toHaveBeenCalledWith('EQ_03');
  });
});
