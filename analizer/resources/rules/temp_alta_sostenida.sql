-- Rachas consecutivas de lecturas con temperatura > :umbral que duran más de :min_duracion_min.
-- en_curso = 1 si la racha llega hasta la última lectura del equipo.
WITH g AS (
  SELECT equipo_id, timestamp, temperatura_c > :umbral AS hit,
         SUM(NOT (temperatura_c > :umbral)) OVER (ORDER BY timestamp) AS grp
  FROM lecturas WHERE equipo_id = :equipo_id
)
SELECT equipo_id, MIN(timestamp) AS inicio, MAX(timestamp) AS fin,
       (strftime('%s', MAX(timestamp)) - strftime('%s', MIN(timestamp))) / 60.0 AS duracion_min,
       MAX(timestamp) = (SELECT MAX(timestamp) FROM lecturas WHERE equipo_id = :equipo_id)
         AS en_curso
FROM g WHERE hit GROUP BY grp
HAVING duracion_min > :min_duracion_min;
