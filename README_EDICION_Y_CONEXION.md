# Guía de Edición y Conexión — Estudio Q — Prueba Piloto (Cap. 5)

Esta carpeta contiene la aplicación web **modular y editable** diseñada para aplicar el estudio Q (*Planificación energética del hábitat urbano para Salta*, N = 35 afirmaciones) tanto en computadoras como en teléfonos celulares.

## 1. Dónde editar cada cosa

| Archivo | Qué se edita aquí |
| :--- | :--- |
| **`config.js`** | **Todo el contenido:** Título, institución, preámbulo, etiquetas de portada, confidencialidad, consignas, las **35 afirmaciones (`Q_SET`)** y los parámetros del Formulario de Google (`GOOGLE_FORM_URL` y `GOOGLE_FORM_ENTRY_ID`). |
| **`styles.css`** | **Diseño visual:** En `:root { ... }` están los colores, tipografía y radios de borde. |
| **`index.html`** | Estructura HTML de las 3 solapas y pantalla final de agradecimiento. |
| **`app.js`** | Motor interactivo de la grilla Q y envío silencioso a Google Forms. |

## 2. Recepción de respuestas (Google Forms -> Google Sheets)

Las participaciones se envían automáticamente en segundo plano al Formulario de Google configurado en `config.js`.
Para visualizar o descargar los datos en Excel/CSV:
1. Abrí el Formulario de Google en tu carpeta de Google Drive.
2. Ingresá a la pestaña **Respuestas** y tocá **Vincular con Hojas de cálculo**.
3. Descargá la planilla como `.csv` o `.xlsx` y procesala con `leer_respuestas_Q_desde_Forms.R` para generar la matriz `35 x N` lista para R (`qmethod`) y Ken-Q.

## 3. Publicación (GitHub Pages)

- **Repositorio:** `https://github.com/maumontone/estudio-q-salta-piloto`
- **Web en vivo:** `https://maumontone.github.io/estudio-q-salta-piloto/`
