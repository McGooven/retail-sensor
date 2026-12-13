<script>
  let { alarmas = [], seleccionado = null, onselect = () => {} } = $props();
</script>

{#if alarmas.length === 0}
  <p class="vacio">Sin alarmas registradas.</p>
{:else}
  <ul data-testid="lista-alarmas" class="alarmas">
    {#each alarmas as a (a.id)}
      <li>
        <button
          type="button"
          data-testid="alarma-item"
          data-equipo={a.equipo_id}
          data-tipo={a.tipo_alarma}
          class:activa={a.equipo_id === seleccionado}
          onclick={() => onselect(a.equipo_id)}
        >
          <strong>{a.equipo_id}</strong>
          <span class="tipo">{a.tipo_alarma}</span>
          <span>{a.inicio}</span>
          <span>{a.duracion_min} min</span>
          {#if a.en_curso}<span class="badge en-curso">en curso</span>{/if}
        </button>
      </li>
    {/each}
  </ul>
{/if}
