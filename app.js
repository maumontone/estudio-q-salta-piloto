/* ============================================================================
   MOTOR INTERACTIVO DE LA ENCUESTA Q — MESA DE TRABAJO CON 3 SOLAPAS
   ============================================================================
   - Solapa 1: Portada, preámbulo doctoral y datos en escritura libre
   - Solapa 2: Codificación directa sobre el tablero Q (-4 a +4, gradiente 9 tonos)
               + mini-mapa interactivo de 35 fichas + swap en 2 clics
   - Solapa 3: Preguntas de cierre (+4 y -4) + envío a Google Drive/Sheets
   ============================================================================ */

const STORAGE_KEY = "qsort_salta_piloto_v1_state";

let state = {
  pasoActual: 0,
  inicioTimestamp: null,
  participante: {
    idInterna: "",
    pertenencia: "",
    contextoOpcional: "",
    consentimiento: false
  },
  ordenPresentacion: [],
  grilla: {},
  justificaciones: {},
  comentarioFinal: "",
  enviado: false
};

let tarjetaActiva = null;
let ultimoPayload = null;

/* ---------------- INICIALIZACIÓN ---------------- */
function initApp() {
  aplicarTextosDesdeConfig();
  cargarEstado();
  if (!state.ordenPresentacion || state.ordenPresentacion.length !== Q_SET.length) {
    inicializarOrdenPresentacion();
  }
  asegurarEstructuraGrilla();
  poblarFormularioPortada();
  irAPaso(state.pasoActual, false);
}

function aplicarTextosDesdeConfig() {
  document.title = "Encuesta Q — " + CONFIG_ESTUDIO.titulo;
  document.getElementById("uiInstitucion").textContent = CONFIG_ESTUDIO.institucion;
  document.getElementById("uiTitulo").textContent = CONFIG_ESTUDIO.titulo;
  document.getElementById("uiPortadaTitulo").textContent = CONFIG_ESTUDIO.subtitulo;
  document.getElementById("uiPortadaPreambulo").innerHTML = CONFIG_ESTUDIO.preambuloHtml;
  document.getElementById("uiPortadaResumenPasos").innerHTML = CONFIG_ESTUDIO.resumenPasosHtml;

  const cp = CONFIG_ESTUDIO.camposPortada;
  document.getElementById("uiCamposTitulo").textContent = cp.tituloSeccion;
  document.getElementById("uiCamposSubtitulo").textContent = cp.subtituloSeccion;
  document.getElementById("uiLabelId").textContent = cp.idLabel;
  document.getElementById("inputIdInterna").placeholder = cp.idPlaceholder;
  document.getElementById("uiAyudaId").textContent = cp.idAyuda;

  document.getElementById("uiLabelPertenencia").textContent = cp.pertenenciaLabel;
  document.getElementById("inputPertenencia").placeholder = cp.pertenenciaPlaceholder;
  document.getElementById("uiAyudaPertenencia").textContent = cp.pertenenciaAyuda;

  document.getElementById("uiLabelContexto").textContent = cp.contextoLabel;
  document.getElementById("inputContextoOpcional").placeholder = cp.contextoPlaceholder;

  document.getElementById("uiNotaConfidencialidad").textContent = CONFIG_ESTUDIO.notaConfidencialidad;
  document.getElementById("uiTextoConsentimiento").textContent = CONFIG_ESTUDIO.textoConsentimiento;
  document.getElementById("uiConsignaGrilla").textContent = CONFIG_ESTUDIO.consignaGrilla;
  document.getElementById("uiConsignaCierre").textContent = CONFIG_ESTUDIO.consignaCierre;
}

function inicializarOrdenPresentacion() {
  const ids = Q_SET.map(s => s.id);
  if (CONFIG_ESTUDIO.mezclarOrdenPorParticipante) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  state.ordenPresentacion = ids;
}

function asegurarEstructuraGrilla() {
  CONFIG_GRILLA.forEach(col => {
    if (!Array.isArray(state.grilla[col.score])) {
      state.grilla[col.score] = [];
    }
  });
}

function getStmt(id) {
  return Q_SET.find(s => s.id === Number(id));
}

function getColDef(score) {
  return CONFIG_GRILLA.find(c => c.score === score);
}

function guardarEstado() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function cargarEstado() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = Object.assign(state, parsed);
    }
  } catch (e) {}
}

function poblarFormularioPortada() {
  document.getElementById("inputIdInterna").value = state.participante.idInterna || "";
  document.getElementById("inputPertenencia").value = state.participante.pertenencia || "";
  document.getElementById("inputContextoOpcional").value = state.participante.contextoOpcional || "";
  document.getElementById("checkConsentimiento").checked = !!state.participante.consentimiento;
  document.getElementById("inputComentarioFinal").value = state.comentarioFinal || "";
}

/* ---------------- VALIDACIÓN Y NAVEGACIÓN POR 3 SOLAPAS ---------------- */
function datosInicialesValidos() {
  return Boolean(
    state.participante.idInterna &&
    state.participante.pertenencia &&
    state.participante.consentimiento
  );
}

function leerYValidarPortada(mostrarError = true) {
  const idInterna = document.getElementById("inputIdInterna").value.trim();
  const pertenencia = document.getElementById("inputPertenencia").value.trim();
  const contextoOpcional = document.getElementById("inputContextoOpcional").value.trim();
  const consentimiento = document.getElementById("checkConsentimiento").checked;

  if (!idInterna) {
    if (mostrarError) mostrarToast("Por favor, ingrese un identificador o seudónimo.", "error");
    return false;
  }
  if (!pertenencia) {
    if (mostrarError) mostrarToast("Por favor, indique su pertenencia institucional, ocupación o rol.", "error");
    return false;
  }
  if (!consentimiento) {
    if (mostrarError) mostrarToast("Debe marcar la casilla de aceptación para continuar.", "error");
    return false;
  }

  state.participante = { idInterna, pertenencia, contextoOpcional, consentimiento };
  if (!state.inicioTimestamp) state.inicioTimestamp = new Date().toISOString();
  guardarEstado();
  return true;
}

function clickSolapa(numSolapa) {
  if (numSolapa === 0) {
    irAPaso(0);
    return;
  }
  if (numSolapa === 1) {
    if (state.pasoActual === 0) {
      if (!leerYValidarPortada(true)) return;
    } else if (!datosInicialesValidos()) {
      mostrarToast("Complete primero los datos de la Portada.", "error");
      return;
    }
    irAPaso(1);
    return;
  }
  if (numSolapa === 2) {
    if (state.pasoActual === 0 && !leerYValidarPortada(true)) return;
    if (totalUbicadasEnGrilla() !== Q_SET.length) {
      mostrarToast(`Debe ubicar las ${Q_SET.length} fichas en la Grilla Q antes de pasar a las Preguntas de cierre.`, "error");
      return;
    }
    irAPaso(2);
  }
}

function actualizarSolapas() {
  const ubicadas = totalUbicadasEnGrilla();
  const total = Q_SET.length;
  const portadaOk = datosInicialesValidos();
  const grillaOk = ubicadas === total;

  document.getElementById("tabLabelGrilla").textContent = `Grilla Q (${ubicadas}/${total})`;

  const t0 = document.getElementById("tabBtn-0");
  const t1 = document.getElementById("tabBtn-1");
  const t2 = document.getElementById("tabBtn-2");

  t0.className = "folder-tab" + (state.pasoActual === 0 ? " active" : (portadaOk ? " done" : ""));
  t1.className = "folder-tab" +
    (state.pasoActual === 1 ? " active" : (grillaOk ? " done" : (!portadaOk ? " locked" : "")));
  t2.className = "folder-tab" +
    (state.pasoActual === 2 ? " active" : (state.pasoActual === 3 ? " done" : (!grillaOk ? " locked" : "")));
}

function irAPaso(numPaso, scrollArriba = true) {
  state.pasoActual = numPaso;
  guardarEstado();

  for (let i = 0; i <= 3; i++) {
    const sec = document.getElementById("step-" + i);
    if (sec) sec.classList.toggle("active", i === numPaso);
  }

  actualizarSolapas();

  if (numPaso === 1) {
    asegurarTarjetaActivaValida();
    renderPasoGrilla();
  }
  if (numPaso === 2) renderPasoCierre();

  if (scrollArriba) window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- SOLAPA 1: PORTADA ---------------- */
function iniciarGrilla() {
  if (!leerYValidarPortada(true)) return;
  irAPaso(1);
}

/* ---------------- SOLAPA 2: GRILLA Q + MINI-MAPA + 9 TONOS ---------------- */
function getUbicacionEnGrilla(stmtId) {
  const numId = Number(stmtId);
  for (const col of CONFIG_GRILLA) {
    if ((state.grilla[col.score] || []).includes(numId)) return col.score;
  }
  return null;
}

function getPendientes() {
  const ubicadas = new Set();
  CONFIG_GRILLA.forEach(c => (state.grilla[c.score] || []).forEach(id => ubicadas.add(id)));
  return state.ordenPresentacion.filter(id => !ubicadas.has(id));
}

function totalUbicadasEnGrilla() {
  return CONFIG_GRILLA.reduce((acc, col) => acc + (state.grilla[col.score] ? state.grilla[col.score].length : 0), 0);
}

function asegurarTarjetaActivaValida() {
  const pendientes = getPendientes();
  if (tarjetaActiva === null) {
    if (pendientes.length > 0) tarjetaActiva = pendientes[0];
  } else if (!getStmt(tarjetaActiva)) {
    tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  }
}

function renderPasoGrilla() {
  const totalUbicadas = totalUbicadasEnGrilla();
  const totalFrases = Q_SET.length;
  const pendientes = getPendientes();

  document.getElementById("p1ContadorUbicadas").textContent = `Ubicadas: ${totalUbicadas} / ${totalFrases}`;
  document.getElementById("p1PendientesCount").textContent = pendientes.length;
  document.getElementById("miniMapResumen").textContent = `${totalUbicadas} / ${totalFrases} ubicadas`;
  actualizarSolapas();

  const btnCierre = document.getElementById("btnIrCierre");
  btnCierre.disabled = (totalUbicadas !== totalFrases);
  btnCierre.textContent = totalUbicadas === totalFrases
    ? "Continuar a las Preguntas de cierre →"
    : `Continuar a las Preguntas de cierre (${totalUbicadas}/${totalFrases}) →`;

  renderMiniMapa();
  renderDockActivo(pendientes);
  renderGrillaBoard();
  renderBandejaPendientes(pendientes);
}

function renderMiniMapa() {
  const cont = document.getElementById("miniMapGrid");
  cont.innerHTML = state.ordenPresentacion.map(id => {
    const score = getUbicacionEnGrilla(id);
    const colDef = score ? getColDef(score) : null;
    const toneCls = colDef ? colDef.tono : "";
    const activeCls = tarjetaActiva === id ? "is-active" : "";
    const tip = score ? `Ficha #${id} (ubicada en ${score})` : `Ficha #${id} (pendiente)`;
    return `<button type="button" class="mm-cell ${toneCls} ${activeCls}" onclick="irAFichaDesdeMiniMapa(${id})" title="${tip}">${String(id).padStart(2, "0")}</button>`;
  }).join("");
}

function irAFichaDesdeMiniMapa(stmtId) {
  tarjetaActiva = Number(stmtId);
  renderPasoGrilla();
  document.getElementById("activeDock").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderDockActivo(pendientes) {
  const dock = document.getElementById("activeDock");
  const badge = document.getElementById("dockBadge");
  const title = document.getElementById("dockTitle");
  const textEl = document.getElementById("dockText");
  const hintEl = document.getElementById("dockHint");
  const btnPrev = document.getElementById("btnDockPrev");
  const btnNext = document.getElementById("btnDockNext");
  const btnQuitar = document.getElementById("btnDevolverBandeja");
  const picker = document.getElementById("quickColPicker");

  if (tarjetaActiva === null && pendientes.length === 0) {
    dock.classList.remove("mode-edit");
    badge.className = "focus-pill";
    badge.textContent = "Tablero completo (35 / 35)";
    title.textContent = "Todas las fichas fueron ubicadas";
    textEl.textContent = "Puede tocar cualquier ficha en el tablero o en el mapa de avance para leerla completa, moverla o intercambiarla en 2 clics, o continuar a las Preguntas de cierre.";
    hintEl.textContent = "";
    btnPrev.style.display = "none";
    btnNext.style.display = "none";
    btnQuitar.style.display = "none";
    picker.innerHTML = "";
    return;
  }

  if (tarjetaActiva === null && pendientes.length > 0) {
    tarjetaActiva = pendientes[0];
  }

  const stmt = getStmt(tarjetaActiva);
  const actualScore = getUbicacionEnGrilla(tarjetaActiva);
  const enGrilla = actualScore !== null;

  dock.classList.toggle("mode-edit", enGrilla);
  badge.className = "focus-pill" + (enGrilla ? " edit" : "");

  if (enGrilla) {
    badge.textContent = `Editando · Columna ${actualScore}`;
    title.textContent = `FICHA #${String(stmt.id).padStart(2, "0")}`;
    hintEl.textContent = "Toca otra columna libre para moverla, o toca directamente otra ficha del tablero para intercambiarlas:";
    btnPrev.style.display = "none";
    btnNext.style.display = "none";
    btnQuitar.style.display = "inline-flex";
  } else {
    const idxPend = pendientes.indexOf(tarjetaActiva);
    badge.textContent = `Pendiente ${idxPend + 1} de ${pendientes.length}`;
    title.textContent = `FICHA #${String(stmt.id).padStart(2, "0")}`;
    hintEl.textContent = "1 clic en la columna (-4 a +4) para ubicar esta ficha (o toca cualquier ficha del tablero para revisarla o cambiarla):";
    btnPrev.style.display = pendientes.length > 1 ? "inline-flex" : "none";
    btnNext.style.display = pendientes.length > 1 ? "inline-flex" : "none";
    btnQuitar.style.display = "none";
  }

  textEl.textContent = stmt.texto;

  picker.innerHTML = CONFIG_GRILLA.map(col => {
    const usados = state.grilla[col.score].length;
    const esActual = actualScore === col.score;
    const lleno = usados >= col.cupo && !esActual;
    return `
      <button class="qcp-btn ${col.tono} ${lleno ? 'full' : ''} ${esActual ? 'current-col' : ''}"
              onclick="ubicarEnColumna(${stmt.id}, '${col.score}')"
              title="${lleno ? 'Columna llena: toca una ficha de esa columna para intercambiarla' : 'Ubicar en ' + col.score}">
        <span>${col.score}</span>
        <small>${usados}/${col.cupo}</small>
      </button>
    `;
  }).join("");
}

function navegarPendiente(delta) {
  const pendientes = getPendientes();
  if (pendientes.length === 0) return;
  let idx = pendientes.indexOf(tarjetaActiva);
  if (idx === -1) idx = 0;
  idx = (idx + delta + pendientes.length) % pendientes.length;
  tarjetaActiva = pendientes[idx];
  renderPasoGrilla();
}

function clickTarjetaEnGrilla(clickedId) {
  const targetId = Number(clickedId);

  if (tarjetaActiva === targetId) {
    const pendientes = getPendientes();
    tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
    renderPasoGrilla();
    return;
  }

  const activaEnGrilla = tarjetaActiva !== null ? getUbicacionEnGrilla(tarjetaActiva) : null;
  if (tarjetaActiva !== null && activaEnGrilla !== null) {
    intercambiarTarjetas(tarjetaActiva, targetId);
    return;
  }

  tarjetaActiva = targetId;
  renderPasoGrilla();
}

function intercambiarTarjetas(idA, idB) {
  const numA = Number(idA);
  const numB = Number(idB);
  if (numA === numB) return;

  const colA = getUbicacionEnGrilla(numA);
  const colB = getUbicacionEnGrilla(numB);

  if (colA !== null && colB !== null) {
    const idxA = state.grilla[colA].indexOf(numA);
    const idxB = state.grilla[colB].indexOf(numB);
    if (colA === colB) {
      state.grilla[colA][idxA] = numB;
      state.grilla[colA][idxB] = numA;
    } else {
      state.grilla[colA][idxA] = numB;
      state.grilla[colB][idxB] = numA;
    }
    mostrarToast(`Intercambiadas: #${numA} (${colB}) ⇄ #${numB} (${colA})`, "ok");
  } else if (colA === null && colB !== null) {
    const idxB = state.grilla[colB].indexOf(numB);
    state.grilla[colB][idxB] = numA;
    mostrarToast(`#${numA} ubicada en ${colB} (#${numB} volvió a pendientes)`, "ok");
  } else if (colA !== null && colB === null) {
    const idxA = state.grilla[colA].indexOf(numA);
    state.grilla[colA][idxA] = numB;
    mostrarToast(`#${numB} ubicada en ${colA} (#${numA} volvió a pendientes)`, "ok");
  }

  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

function ubicarEnColumna(stmtId, targetScore) {
  const numId = Number(stmtId);
  const colDef = getColDef(targetScore);
  if (!colDef) return;

  const actualScore = getUbicacionEnGrilla(numId);
  if (actualScore === targetScore) {
    const pendientes = getPendientes();
    tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
    renderPasoGrilla();
    return;
  }

  if (state.grilla[targetScore].length >= colDef.cupo) {
    mostrarToast(`La columna ${targetScore} está llena (${colDef.cupo}/${colDef.cupo}). Para cambiarla, toca directamente la ficha de ${targetScore} que quieras intercambiar.`, "error");
    return;
  }

  if (actualScore !== null) {
    state.grilla[actualScore] = state.grilla[actualScore].filter(id => id !== numId);
  }

  state.grilla[targetScore].push(numId);

  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

function devolverActivaABandeja() {
  if (tarjetaActiva === null) return;
  const actualScore = getUbicacionEnGrilla(tarjetaActiva);
  if (actualScore !== null) {
    state.grilla[actualScore] = state.grilla[actualScore].filter(id => id !== tarjetaActiva);
    mostrarToast(`Ficha #${tarjetaActiva} quitada de ${actualScore}.`);
  }
  guardarEstado();
  renderPasoGrilla();
}

function seleccionarDesdeBandeja(stmtId) {
  tarjetaActiva = Number(stmtId);
  renderPasoGrilla();
  document.getElementById("activeDock").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function vaciarGrilla() {
  if (totalUbicadasEnGrilla() === 0) return;
  if (!confirm("¿Seguro que desea vaciar todas las fichas ubicadas en el tablero?")) return;
  CONFIG_GRILLA.forEach(col => { state.grilla[col.score] = []; });
  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

function renderGrillaBoard() {
  const board = document.getElementById("qGridBoard");
  const activaEnGrilla = tarjetaActiva !== null && getUbicacionEnGrilla(tarjetaActiva) !== null;

  board.innerHTML = CONFIG_GRILLA.map(col => {
    const ids = state.grilla[col.score] || [];
    const completo = ids.length === col.cupo;

    let slotsHtml = "";
    for (let i = 0; i < col.cupo; i++) {
      const id = ids[i];
      if (id !== undefined) {
        const stmt = getStmt(id);
        const isSel = tarjetaActiva === id;
        const swapCls = (activaEnGrilla && !isSel) ? "swap-ready" : "";
        slotsHtml += `
          <div class="q-slot filled ${col.tono} ${isSel ? 'is-selected' : ''} ${swapCls}"
               draggable="true"
               ondragstart="onDragStart(event, ${id})"
               ondragover="onCardDragOver(event)"
               ondragleave="onCardDragLeave(event)"
               ondrop="onDropOnCard(event, ${id})"
               onclick="clickTarjetaEnGrilla(${id})"
               title="#${id}: ${escapeHtml(stmt.texto)}">
            <div class="slot-num">#${String(id).padStart(2, "0")}</div>
            <div class="slot-snippet">${escapeHtml(stmt.texto)}</div>
          </div>
        `;
      } else {
        slotsHtml += `
          <div class="q-slot" onclick="onEmptySlotClick('${col.score}')">
            <span>${tarjetaActiva !== null ? '+ Ubicar' : 'Vacío'}</span>
          </div>
        `;
      }
    }

    return `
      <div class="q-col"
           ondragover="onDragOver(event)"
           ondragleave="onDragLeave(event)"
           ondrop="onDropCol(event, '${col.score}')">
        <div class="q-col-head ${col.tono}">${col.score}</div>
        <div class="q-col-quota ${completo ? 'complete' : ''}">${ids.length} / ${col.cupo}</div>
        ${slotsHtml}
      </div>
    `;
  }).join("");
}

function onEmptySlotClick(score) {
  if (tarjetaActiva !== null) {
    ubicarEnColumna(tarjetaActiva, score);
  }
}

/* Drag & Drop nativo para PC */
function onDragStart(ev, stmtId) {
  ev.dataTransfer.setData("text/plain", String(stmtId));
  tarjetaActiva = Number(stmtId);
}
function onDragOver(ev) {
  ev.preventDefault();
  ev.currentTarget.classList.add("drag-over");
}
function onDragLeave(ev) {
  ev.currentTarget.classList.remove("drag-over");
}
function onDropCol(ev, targetScore) {
  ev.preventDefault();
  ev.currentTarget.classList.remove("drag-over");
  const stmtId = Number(ev.dataTransfer.getData("text/plain"));
  if (!isNaN(stmtId)) ubicarEnColumna(stmtId, targetScore);
}
function onCardDragOver(ev) {
  ev.preventDefault();
  ev.stopPropagation();
  ev.currentTarget.classList.add("drag-over-card");
}
function onCardDragLeave(ev) {
  ev.currentTarget.classList.remove("drag-over-card");
}
function onDropOnCard(ev, targetCardId) {
  ev.preventDefault();
  ev.stopPropagation();
  ev.currentTarget.classList.remove("drag-over-card");
  const draggedId = Number(ev.dataTransfer.getData("text/plain"));
  if (!isNaN(draggedId) && draggedId !== Number(targetCardId)) {
    intercambiarTarjetas(draggedId, targetCardId);
  }
}

function renderBandejaPendientes(pendientes) {
  const cardSec = document.getElementById("traySectionCard");
  const cont = document.getElementById("trayCardsContainer");

  if (pendientes.length === 0) {
    cardSec.style.display = "none";
    return;
  }

  cardSec.style.display = "block";
  cont.innerHTML = pendientes.map(id => {
    const stmt = getStmt(id);
    const isSel = tarjetaActiva === id;
    return `
      <div class="tray-card ${isSel ? 'is-selected' : ''}"
           draggable="true"
           ondragstart="onDragStart(event, ${id})"
           onclick="seleccionarDesdeBandeja(${id})">
        <div class="tray-card-head">
          <span style="color:var(--color-primario);">FICHA #${String(id).padStart(2, "0")}</span>
          ${isSel ? '<span style="color:var(--color-sol); font-size:0.72rem;">● En foco arriba</span>' : ''}
        </div>
        <div class="tray-card-text">${escapeHtml(stmt.texto)}</div>
      </div>
    `;
  }).join("");
}

/* ---------------- SOLAPA 3: PREGUNTAS DE CIERRE ---------------- */
function renderPasoCierre() {
  const idsMas4 = state.grilla["+4"] || [];
  const idsMenos4 = state.grilla["-4"] || [];

  document.getElementById("extremosMas4").innerHTML = idsMas4.map(id => renderBloqueExtremo(id, "+4", "pos")).join("");
  document.getElementById("extremosMenos4").innerHTML = idsMenos4.map(id => renderBloqueExtremo(id, "-4", "neg")).join("");
  document.getElementById("inputComentarioFinal").value = state.comentarioFinal || "";
}

function renderBloqueExtremo(stmtId, puntaje, cls) {
  const stmt = getStmt(stmtId);
  const val = state.justificaciones[stmtId] || "";
  return `
    <div class="extreme-item ${cls}">
      <div class="extreme-meta">FICHA #${String(stmt.id).padStart(2, "0")} &middot; PUNTAJE ${puntaje}</div>
      <div class="extreme-quote">“${escapeHtml(stmt.texto)}”</div>
      <textarea class="form-textarea"
                placeholder="Explique brevemente por qué ubicó esta afirmación en ${puntaje}..."
                oninput="guardarJustificacion(${stmt.id}, this.value)">${escapeHtml(val)}</textarea>
    </div>
  `;
}

function guardarJustificacion(stmtId, texto) {
  state.justificaciones[stmtId] = texto;
  guardarEstado();
}

/* ---------------- ENVÍO Y EXPORTACIÓN ---------------- */
function construirPayloadFinal() {
  state.comentarioFinal = document.getElementById("inputComentarioFinal").value.trim();
  guardarEstado();

  const scoresPorId = {};
  CONFIG_GRILLA.forEach(col => {
    (state.grilla[col.score] || []).forEach(id => {
      scoresPorId[id] = Number(col.score);
    });
  });

  const finTs = new Date();
  const inicioTs = state.inicioTimestamp ? new Date(state.inicioTimestamp) : finTs;
  const duracionSeg = Math.max(1, Math.round((finTs - inicioTs) / 1000));

  const idsMas4 = state.grilla["+4"] || [];
  const idsMenos4 = state.grilla["-4"] || [];

  return {
    timestamp_fin: finTs.toISOString(),
    duracion_seg: duracionSeg,
    id_participante: state.participante.idInterna,
    pertenencia_rol: state.participante.pertenencia,
    contexto_opcional: state.participante.contextoOpcional || "",
    puntajes_qset: scoresPorId,
    extremos_mas4: idsMas4.map(id => ({
      id: id,
      texto: getStmt(id).texto,
      justificacion: (state.justificaciones[id] || "").trim()
    })),
    extremos_menos4: idsMenos4.map(id => ({
      id: id,
      texto: getStmt(id).texto,
      justificacion: (state.justificaciones[id] || "").trim()
    })),
    comentario_general: state.comentarioFinal
  };
}

async function enviarEncuesta() {
  if (totalUbicadasEnGrilla() !== Q_SET.length) {
    mostrarToast("Debe ubicar las 35 fichas en la grilla antes de enviar.", "error");
    return;
  }

  const btn = document.getElementById("btnEnviarEncuesta");
  btn.disabled = true;
  btn.textContent = "Enviando encuesta...";

  ultimoPayload = construirPayloadFinal();
  const url = (CONFIG_ESTUDIO.GOOGLE_SCRIPT_URL || "").trim();

  let mensajeEstado = "";
  if (url) {
    try {
      await fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(ultimoPayload)
      });
      mensajeEstado = "Sus respuestas fueron enviadas y registradas correctamente en la base de datos de la investigación. Si lo desea, también puede descargar un respaldo local.";
      mostrarToast("¡Encuesta enviada con éxito!", "ok");
    } catch (err) {
      mensajeEstado = "No se pudo verificar la conexión a internet al enviar. Por favor, toque 'Descargar respaldo CSV' o 'Copiar resumen' y envíelo al equipo de investigación.";
      mostrarToast("Sin conexión: descargue el respaldo CSV", "error");
    }
  } else {
    mensajeEstado = "Modo de prueba local (URL de Google Sheets aún no configurada en config.js). Puede descargar ahora el archivo CSV listo para R / Ken-Q o el JSON completo.";
  }

  state.enviado = true;
  guardarEstado();

  document.getElementById("uiEstadoEnvio").textContent = mensajeEstado;
  document.getElementById("uiResumenFinal").innerHTML = `
    <div><strong>Identificador / Seudónimo:</strong> ${escapeHtml(ultimoPayload.id_participante)}</div>
    <div><strong>Pertenencia / Rol:</strong> ${escapeHtml(ultimoPayload.pertenencia_rol)}${ultimoPayload.contexto_opcional ? " — " + escapeHtml(ultimoPayload.contexto_opcional) : ""}</div>
    <div><strong>Tiempo total:</strong> ${Math.floor(ultimoPayload.duracion_seg / 60)} min ${ultimoPayload.duracion_seg % 60} seg</div>
    <div><strong>Fichas en +4:</strong> ${ultimoPayload.extremos_mas4.map(x => "#" + x.id).join(", ")} &nbsp;|&nbsp; <strong>Fichas en -4:</strong> ${ultimoPayload.extremos_menos4.map(x => "#" + x.id).join(", ")}</div>
  `;

  btn.disabled = false;
  btn.textContent = "Finalizar y enviar encuesta ✔";
  irAPaso(3);
}

function descargarCSV() {
  const p = ultimoPayload || construirPayloadFinal();
  const headers = ["timestamp", "id_participante", "pertenencia_rol", "contexto_opcional", "duracion_seg"];
  const row = [p.timestamp_fin, p.id_participante, p.pertenencia_rol, p.contexto_opcional, p.duracion_seg];

  for (let i = 1; i <= Q_SET.length; i++) {
    headers.push("Q" + String(i).padStart(2, "0"));
    row.push(p.puntajes_qset[i] !== undefined ? p.puntajes_qset[i] : "");
  }

  headers.push("mas4_ids", "mas4_justif", "menos4_ids", "menos4_justif", "comentario_general");
  row.push(
    p.extremos_mas4.map(x => x.id).join("|"),
    p.extremos_mas4.map(x => `[#${x.id}] ${x.justificacion}`).join(" // "),
    p.extremos_menos4.map(x => x.id).join("|"),
    p.extremos_menos4.map(x => `[#${x.id}] ${x.justificacion}`).join(" // "),
    p.comentario_general
  );

  const csvEscape = v => `"${String(v).replace(/"/g, '""')}"`;
  const csvContent = "\uFEFF" + headers.join(",") + "\n" + row.map(csvEscape).join(",") + "\n";
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `QSort_${p.id_participante.replace(/\s+/g, "_")}.csv`;
  a.click();
}

function descargarJSON() {
  const p = ultimoPayload || construirPayloadFinal();
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `QSort_${p.id_participante.replace(/\s+/g, "_")}.json`;
  a.click();
}

function copiarResumen() {
  const p = ultimoPayload || construirPayloadFinal();
  const vector = [];
  for (let i = 1; i <= Q_SET.length; i++) vector.push(`Q${String(i).padStart(2,"0")}:${p.puntajes_qset[i]}`);
  const txt = [
    `Encuesta Q Salta | ID: ${p.id_participante} | Rol: ${p.pertenencia_rol}`,
    `Vector: ${vector.join(", ")}`,
    `+4: ${p.extremos_mas4.map(x => `#${x.id} (${x.justificacion})`).join(" | ")}`,
    `-4: ${p.extremos_menos4.map(x => `#${x.id} (${x.justificacion})`).join(" | ")}`,
    p.comentario_general ? `Comentario: ${p.comentario_general}` : ""
  ].filter(Boolean).join("\n");

  navigator.clipboard.writeText(txt).then(() => {
    mostrarToast("Resumen copiado al portapapeles.", "ok");
  });
}

function reiniciarParaNuevoParticipante() {
  if (!confirm("¿Borrar el progreso guardado en este navegador para registrar un nuevo participante?")) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

/* ---------------- UTILIDADES ---------------- */
function mostrarToast(msg, tipo = "") {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "toast" + (tipo ? " " + tipo : "");
  el.style.display = "block";
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { el.style.display = "none"; }, 3400);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", initApp);
