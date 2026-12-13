<script>
  import { onMount } from 'svelte';
  import { getAlarmas, getEquipos, getLecturas } from './lib/api.js';
  import EquiposTable from './lib/EquiposTable.svelte';
  import TempChart from './lib/TempChart.svelte';
  import AlarmasList from './lib/AlarmasList.svelte';

  const HORAS = 2;
  const REFRESCO_MS = 10000;

  let equipos = $state([]);
  let alarmas = $state([]);
  let lecturas = $state([]);
  let seleccionado = $state(null);
  let error = $state('');

  async function cargarLecturas() {
    lecturas = seleccionado ? await getLecturas(seleccionado, HORAS) : [];
  }

  async function refrescar() {
    try {
      [equipos, alarmas] = await Promise.all([getEquipos(), getAlarmas()]);
      if (!seleccionado && equipos.length) seleccionado = equipos[0].equipo_id;
      await cargarLecturas();
      error = '';
    } catch (e) {
      error = `No se pudieron cargar los datos: ${e.message}`;
    }
  }

  async function seleccionar(id) {
    seleccionado = id;
    try {
      await cargarLecturas();
    } catch (e) {
      error = e.message;
    }
  }

  onMount(() => {
    refrescar();
    const t = setInterval(refrescar, REFRESCO_MS);
    return () => clearInterval(t);
  });
</script>

<main>
  <h1>Retail Sensor</h1>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <section>
    <h2>Equipos</h2>
    <EquiposTable {equipos} {seleccionado} onselect={seleccionar} />
  </section>
  <section>
    <h2>Temperatura (últimas {HORAS} h)</h2>
    <TempChart {equipos} equipoId={seleccionado} {lecturas} horas={HORAS} onselect={seleccionar} />
  </section>
  <section>
    <h2>Alarmas</h2>
    <AlarmasList {alarmas} {seleccionado} onselect={seleccionar} />
  </section>
</main>
