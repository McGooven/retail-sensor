-- Huecos entre lecturas consecutivas del mismo equipo mayores que :max_gap_min.
SELECT equipo_id, prev AS inicio, timestamp AS fin,
       (strftime('%s', timestamp) - strftime('%s', prev)) / 60.0 AS duracion_min
FROM (SELECT equipo_id, timestamp, LAG(timestamp) OVER (ORDER BY timestamp) AS prev
      FROM lecturas WHERE equipo_id = :equipo_id)
WHERE duracion_min > :max_gap_min;
