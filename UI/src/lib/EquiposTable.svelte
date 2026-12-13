<script>
  let { equipos = [], seleccionado = null, onselect = () => {} } = $props();

  let orden = $state({ col: 'equipo_id', asc: true });
  const columnas = [
    ['equipo_id', 'Equipo'],
    ['temperatura_c', 'Temp. (°C)'],
    ['estado', 'Estado'],
    ['timestamp', 'Última lectura'],
  ];

  const filas = $derived(
    [...equipos].sort((a, b) => {
      const x = a[orden.col];
      const y = b[orden.col];
      const c = x < y ? -1 : x > y ? 1 : 0;
      return orden.asc ? c : -c;
    }),
  );

  function ordenar(col) {
    orden = { col, asc: orden.col === col ? !orden.asc : true };
  }
</script>

<table data-testid="tabla-equipos">
  <thead>
    <tr>
      {#each columnas as [col, titulo]}
        <th
          aria-sort={orden.col === col ? (orden.asc ? 'ascending' : 'descending') : 'none'}
        >
          <button type="button" onclick={() => ordenar(col)}>
            {titulo}{orden.col === col ? (orden.asc ? ' ▲' : ' ▼') : ''}
          </button>
        </th>
      {/each}
    </tr>
  </thead>
  <tbody>
    {#each filas as e (e.equipo_id)}
      <tr
        data-testid={`fila-${e.equipo_id}`}
        class:activa={e.equipo_id === seleccionado}
        aria-selected={e.equipo_id === seleccionado}
        onclick={() => onselect(e.equipo_id)}
      >
        <td>{e.equipo_id}</td>
        <td>{e.temperatura_c ?? '—'}</td>
        <td><span class="badge" class:on={e.estado === 'on'} class:off={e.estado === 'off'}>{e.estado}</span></td>
        <td>{e.timestamp}</td>
      </tr>
    {/each}
  </tbody>
</table>
