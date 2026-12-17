# Prueba Piloto — Guía de Edición y Conexión (Interfaz Web Q-Sort, Cap. 5)

Esta carpeta contiene una aplicación web **modular y 100% editable** diseñada para aplicar el estudio Q (*Planificación energética del hábitat urbano para Salta*, $N=35$ afirmaciones) tanto en computadoras (con *drag & drop*) como en teléfonos celulares (modo táctil guiado).

---

## 1. Dónde editar cada cosa (Sin tocar la lógica interna)

| Archivo | Qué se edita aquí |
| :--- | :--- |
| **`config.js`** | **Todo el contenido:** Título, institución, textos de portada, consentimiento informado, consignas de los Pasos 1–3, opciones de filiación institucional, el texto de las **35 frases (`Q_SET`)** y la URL de Google Sheets (`GOOGLE_SCRIPT_URL`). |
| **`styles.css`** | **Todo el diseño visual:** Al inicio del archivo, el bloque `:root { ... }` concentra todos los colores (`--color-primario`, colores de acuerdo/desacuerdo, fondo), tipografía (`--fuente-principal`), tamaño de letra y redondeo de bordes. |
| **`index.html`** | Estructura HTML comentada paso por paso (por si deseas añadir un logo institucional en el `<header>` o cambiar etiquetas de botones). |
| **`app.js`** | Motor interactivo (no necesitas modificarlo salvo cambios de comportamiento). |

> **Prueba local instantánea:** Haz doble clic en `index.html` para abrirlo y probar cualquier cambio en tu navegador antes de subirlo a GitHub Pages.

---

## 2. Cómo conectar el guardado automático en tu Google Sheets (3 minutos)

1. Entra a tu carpeta de prueba piloto en Google Drive (`https://drive.google.com/drive/folders/1fg1WCprpwQPGrD2bQwYrX8DpKlH1cD_p`) y crea allí una hoja de cálculo vacía (ej. `Respuestas_Piloto_EstudioQ_Salta`).
2. Ve al menú **Extensiones &rarr; Apps Script**.
3. Borra el código de ejemplo y pega el contenido completo del archivo **`google_apps_script.js`**. Guarda (`Ctrl + S`).
4. Haz clic en **Implementar &rarr; Nueva implementación**:
   * Tipo: **Aplicación web**
   * Ejecutar como: **Yo**
   * Quién tiene acceso: **Cualquier usuario**
5. Autoriza los permisos y copia la **URL de la aplicación web** (`https://script.google.com/macros/s/.../exec`).
6. Abre **`config.js`** y pega esa URL dentro de:
   ```js
   GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/TU_ID/exec",
   ```
7. A partir de ese momento, cada participante que complete el estudio generará automáticamente una fila en tu Google Sheet con `ID_Participante`, `Filiacion`, los 35 puntajes `Q01..Q35` (de `-4` a `+4`) listos para **R (`qmethod`) / Ken-Q / KADE**, y las justificaciones de `+4` y `-4`.

---

## 3. Cómo actualizar la web en vivo (GitHub Pages)

El repositorio público en tu cuenta de GitHub es `maumontone/estudio-q-salta-piloto` (URL: `https://maumontone.github.io/estudio-q-salta-piloto/`).
Cuando edites `config.js`, `styles.css` o `index.html`:
* Puedes abrir el repo en **GitHub Desktop** (o subir los archivos modificados desde la web de GitHub en la rama `main`), hacer *Commit & Push*, y en ~30 segundos los cambios estarán en vivo en el link público.
