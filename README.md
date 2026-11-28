# Mami TV · Stremio

Addon personal de catálogos editoriales en español para mamá.

## Catálogos
- Películas
- Series
- Realities

## Diseño y reglas editoriales
- Identidad Mami TV en lavanda/morado pastel.
- Prioridad de audio: Latino → Español de España → Inglés (solo se marca cuando la fuente de datos lo confirma).
- Selección mixta: editorial + descubrimiento automático supervisado.
- Prioridades: crimen, misterio, medicina y comedia.
- Violencia moderada; evitar gore; historias fáciles de seguir.
- No se eliminan elementos aprobados sin revisión.

## Publicación estática
GitHub Pages publica el manifest y los JSON en:
`https://eduwilliams90-cyber.github.io/mami-tv-addon/manifest.json`

La publicación estática permite mostrar los catálogos, pero no puede mezclar el orden en cada petición.

## Publicación dinámica (mezcla aleatoria)
El código de Cloudflare Worker está en `worker/index.js`; configuración en `wrangler.toml`.
1. En Cloudflare Dashboard, abre Workers & Pages → Create → Worker.
2. Crea el Worker `mami-tv-addon`.
3. Copia el contenido de `worker/index.js` en el editor y despliega.
4. Usa la URL `https://mami-tv-addon.<tu-subdominio>.workers.dev/manifest.json` para instalar el addon en Stremio.
5. El Worker lee los JSON públicos de este repositorio y mezcla los catálogos y sus títulos en cada solicitud.

## Limitaciones reales
Un addon de Stremio puede definir nombre, descripción, logo y catálogos; no puede cambiar los colores, la tipografía ni el logotipo global de la aplicación Stremio. La mezcla aleatoria afecta al orden de los elementos que devuelve el catálogo, no al orden global de todos los complementos instalados.
