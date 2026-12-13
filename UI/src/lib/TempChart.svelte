<script>
  import { onDestroy } from 'svelte';
  import { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip } from 'chart.js';
  import { horaMinuto, rango } from './api.js';

  Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip);

  let { equipos = [], equipoId = null, lecturas = [], horas = 2, onselect = () => {} } = $props();

  let canvas = $state();
  let chart;
  const ventana = $derived(rango(lecturas, horas));

  $effect(() => {
    if (!canvas) return;
    const etiquetas = lecturas.map((l) => horaMinuto(l.timestamp));
    const datos = lecturas.map((l) => l.temperatura_c);
    if (!chart) {
      chart = new Chart(canvas, {
        type: 'line',
        data: {
          labels: etiquetas,
          datasets: [{ label: 'Temperatura (°C)', data: datos, borderColor: '#2563eb', tension: 0.2, pointRadius: 2 }],
        },
        options: { responsive: true, maintainAspectRatio: false, animation: false },
      });
    } else {
      chart.data.labels = etiquetas;
      chart.data.datasets[0].data = datos;
      chart.update();
    }
  });

  onDestroy(() => chart?.destroy());
</script>

<div
  data-testid="grafico-temperatura"
  data-equipo={equipoId ?? ''}
  data-desde={ventana.desde}
  data-hasta={ventana.hasta}
  data-puntos={lecturas.length}
>
  <label class="selector">
    Equipo
    <select
      data-testid="selector-equipo"
      value={equipoId ?? ''}
      onchange={(e) => onselect(e.currentTarget.value)}
    >
      {#each equipos as e (e.equipo_id)}
        <option value={e.equipo_id}>{e.equipo_id}</option>
      {/each}
    </select>
  </label>
  <div class="lienzo"><canvas bind:this={canvas} data-testid="grafico-canvas" aria-label="Temperatura de las últimas {horas} horas"></canvas></div>
</div>
