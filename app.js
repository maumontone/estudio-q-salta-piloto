/* ============================================================================
   MOTOR INTERACTIVO DEL TABLERO DE FRASES — MESA DE TRABAJO CON 3 SOLAPAS
   ============================================================================
   - Solapa 1: Portada, preámbulo doctoral y datos en escritura libre
   - Solapa 2: Tablero de frases (-4 a +4, gradiente 9 tonos, casilleros compactos)
               + vista previa flotante al pasar el cursor + lectura completa al clic
               + mini-mapa interactivo de 35 frases + intercambio en 2 clics
   - Solapa 3: Preguntas de cierre (+4 y -4) + envío silencioso a Google Forms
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
  window.addEventListener("scroll", ocultarHoverPreview, { passive: true });
}

function aplicarTextosDesdeConfig() {
  document.title = CONFIG_ESTUDIO.titulo;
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

  renderizarContacto();
}

function renderizarContacto() {
  const email = (CONFIG_ESTUDIO.contactoEmail || "").trim();
  const nombre = (CONFIG_ESTUDIO.contactoNombre || "").trim();
  const elPortada = document.getElementById("uiContactoPortada");
  const elCierre = document.getElementById("uiContactoCierre");
  if (!email) {
    if (elPortada) elPortada.style.display = "none";
    if (elCierre) elCierre.style.display = "none";
    return;
  }
  const emailSafe = escapeHtml(email);
  const nombreTxt = nombre ? ` (${escapeHtml(nombre)})` : "";
  const linkHtml = `<a href="mailto:${emailSafe}">${emailSafe}</a>`;

  if (elPortada) {
    elPortada.innerHTML = `<strong>Contacto por consultas:</strong> ${linkHtml}${nombreTxt}`;
    elPortada.style.display = "block";
  }
  if (elCierre) {
    elCierre.innerHTML = `Ante cualquier consulta o comentario adicional sobre la investigación, podés escribir a ${linkHtml}${nombreTxt}.`;
    elCierre.style.display = "block";
  }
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
  ocultarHoverPreview();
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
      mostrarToast(`Debe ubicar las ${Q_SET.length} frases en el Tablero de frases antes de pasar a las Preguntas de cierre.`, "error");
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

  document.getElementById("tabLabelGrilla").textContent = `Tablero de frases (${ubicadas}/${total})`;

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
  ocultarHoverPreview();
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

/* ---------------- SOLAPA 2: TABLERO DE FRASES + MINI-MAPA + 9 TONOS ---------------- */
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
  ocultarHoverPreview();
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
    const scoreArg = score ? score : "";
    return `<button type="button"
                    class="mm-cell ${toneCls} ${activeCls}"
                    onmouseenter="mostrarHoverPreview(event, ${id}, '${scoreArg}')"
                    onmousemove="moverHoverPreview(event)"
                    onmouseleave="ocultarHoverPreview()"
                    onclick="ocultarHoverPreview(); irAFichaDesdeMiniMapa(${id})">${String(id).padStart(2, "0")}</button>`;
  }).join("");
}

function irAFichaDesdeMiniMapa(stmtId) {
  tarjetaActiva = Number(stmtId);
  renderPasoGrilla();
  document.getElementById("activeDock").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function volverAPendientes() {
  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  renderPasoGrilla();
}

function renderDockActivo(pendientes) {
  const dock = document.getElementById("activeDock");
  const badge = document.getElementById("dockBadge");
  const title = document.getElementById("dockTitle");
  const textEl = document.getElementById("dockText");
  const hintEl = document.getElementById("dockHint");
  const btnPrev = document.getElementById("btnDockPrev");
  const btnNext = document.getElementById("btnDockNext");
  const btnVolver = document.getElementById("btnVolverPendientes");
  const btnQuitar = document.getElementById("btnDevolverBandeja");
  const picker = document.getElementById("quickColPicker");

  if (tarjetaActiva === null && pendientes.length === 0) {
    dock.classList.remove("mode-edit");
    badge.className = "focus-pill";
    badge.textContent = "Tablero completo (35 / 35)";
    title.textContent = "Todas las frases fueron ubicadas";
    textEl.textContent = "Pasá el cursor sobre cualquier número del tablero para leer la frase, hacé clic en ella para verla completa acá, moverla o intercambiarla en 2 clics, o continuá a las Preguntas de cierre.";
    hintEl.textContent = "";
    btnPrev.style.display = "none";
    btnNext.style.display = "none";
    btnVolver.style.display = "none";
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
    badge.textContent = `Viendo / Editando · Columna ${actualScore}`;
    title.textContent = `FRASE #${String(stmt.id).padStart(2, "0")}`;
    hintEl.textContent = "Tocá otra columna libre para moverla, o tocá otro número en el tablero para intercambiarlas:";
    btnPrev.style.display = "none";
    btnNext.style.display = "none";
    btnVolver.style.display = "inline-flex";
    btnVolver.textContent = pendientes.length > 0 ? "Seguir pendientes" : "Cerrar vista";
    btnQuitar.style.display = "inline-flex";
  } else {
    const idxPend = pendientes.indexOf(tarjetaActiva);
    badge.textContent = `Pendiente ${idxPend + 1} de ${pendientes.length}`;
    title.textContent = `FRASE #${String(stmt.id).padStart(2, "0")}`;
    hintEl.textContent = "1 clic en la columna (-4 a +4) para ubicar esta frase (o tocá cualquier número del tablero para revisarla):";
    btnPrev.style.display = pendientes.length > 1 ? "inline-flex" : "none";
    btnNext.style.display = pendientes.length > 1 ? "inline-flex" : "none";
    btnVolver.style.display = "none";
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
              title="${lleno ? 'Columna llena: tocá una frase de esa columna para intercambiarla' : 'Ubicar en ' + col.score}">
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
    mostrarToast(`La columna ${targetScore} está llena (${colDef.cupo}/${colDef.cupo}). Para cambiarla, tocá directamente un número de ${targetScore} para intercambiarlo.`, "error");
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
    mostrarToast(`Frase #${tarjetaActiva} quitada de ${actualScore}.`);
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
  if (!confirm("¿Seguro que desea vaciar todas las frases ubicadas en el tablero?")) return;
  CONFIG_GRILLA.forEach(col => { state.grilla[col.score] = []; });
  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

/* ---------------- VISTA PREVIA FLOTANTE AL PASAR EL CURSOR ---------------- */
function mostrarHoverPreview(ev, stmtId, score) {
  const tip = document.getElementById("hoverPreviewTooltip");
  const stmt = getStmt(stmtId);
  if (!tip || !stmt) return;

  const colTxt = score ? `Columna ${score}` : "Pendiente de ubicar";
  tip.innerHTML = `
    <div class="hover-preview-head">
      <span>FRASE #${String(stmt.id).padStart(2, "0")}</span>
      <span>${escapeHtml(colTxt)}</span>
    </div>
    <p class="hover-preview-text">${escapeHtml(stmt.texto)}</p>
    <div class="hover-preview-foot">Clic para verla completa arriba, moverla o intercambiarla</div>
  `;
  tip.classList.add("visible");
  tip.setAttribute("aria-hidden", "false");
  posicionarHoverPreview(ev);
}

function moverHoverPreview(ev) {
  const tip = document.getElementById("hoverPreviewTooltip");
  if (!tip || !tip.classList.contains("visible")) return;
  posicionarHoverPreview(ev);
}

function posicionarHoverPreview(ev) {
  const tip = document.getElementById("hoverPreviewTooltip");
  if (!tip) return;
  const pad = 14;
  const rect = tip.getBoundingClientRect();
  let left = ev.clientX + 16;
  let top = ev.clientY + 16;

  if (left + rect.width + pad > window.innerWidth) {
    left = ev.clientX - rect.width - 16;
  }
  if (left < pad) left = pad;

  if (top + rect.height + pad > window.innerHeight) {
    top = ev.clientY - rect.height - 16;
  }
  if (top < pad) top = pad;

  tip.style.left = left + "px";
  tip.style.top = top + "px";
}

function ocultarHoverPreview() {
  const tip = document.getElementById("hoverPreviewTooltip");
  if (!tip) return;
  tip.classList.remove("visible");
  tip.setAttribute("aria-hidden", "true");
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
               ondragstart="ocultarHoverPreview(); onDragStart(event, ${id})"
               ondragover="onCardDragOver(event)"
               ondragleave="onCardDragLeave(event)"
               ondrop="onDropOnCard(event, ${id})"
               onmouseenter="mostrarHoverPreview(event, ${id}, '${col.score}')"
               onmousemove="moverHoverPreview(event)"
               onmouseleave="ocultarHoverPreview()"
               onclick="ocultarHoverPreview(); clickTarjetaEnGrilla(${id})"
               aria-label="Frase ${id}: ${escapeHtml(stmt.texto)}">
            <div class="slot-num">#${String(id).padStart(2, "0")}</div>
          </div>
        `;
      } else {
        slotsHtml += `
          <div class="q-slot"
               onclick="onEmptySlotClick('${col.score}')"
               title="${tarjetaActiva !== null ? 'Ubicar frase activa en ' + col.score : 'Espacio libre en ' + col.score}">
            <span>${tarjetaActiva !== null ? '+' : ''}</span>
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
          <span style="color:var(--color-primario);">FRASE #${String(id).padStart(2, "0")}</span>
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
      <div class="extreme-meta">FRASE #${String(stmt.id).padStart(2, "0")} &middot; PUNTAJE ${puntaje}</div>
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

async function enviarEstudio() {
  if (totalUbicadasEnGrilla() !== Q_SET.length) {
    mostrarToast("Debe ubicar las 35 frases en el tablero antes de enviar.", "error");
    return;
  }

  const formUrl = (CONFIG_ESTUDIO.GOOGLE_FORM_URL || "").trim();
  const entryId = (CONFIG_ESTUDIO.GOOGLE_FORM_ENTRY_ID || "").trim();
  if (!formUrl || !entryId) {
    mostrarToast("Error de configuración: destino de respuestas no configurado.", "error");
    return;
  }

  const btn = document.getElementById("btnEnviarEstudio");
  btn.disabled = true;
  btn.textContent = "Enviando participación...";

  ultimoPayload = construirPayloadFinal();

  try {
    const bodyParams = new URLSearchParams();
    bodyParams.append(entryId, JSON.stringify(ultimoPayload));

    await fetch(formUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: bodyParams.toString()
    });
    mostrarToast("¡Participación enviada con éxito!", "ok");
  } catch (err) {
    mostrarToast("No se pudo enviar por un problema de conexión. Verificá tu internet e intentá nuevamente.", "error");
    btn.disabled = false;
    btn.textContent = "Finalizar y enviar participación ✔";
    return;
  }

  state.enviado = true;
  guardarEstado();

  document.getElementById("uiEstadoEnvio").textContent =
    "Sus respuestas fueron registradas correctamente. Agradecemos su tiempo y su aporte a este estudio doctoral (INENCO — CONICET / UNSa).";

  btn.disabled = false;
  btn.textContent = "Finalizar y enviar participación ✔";
  irAPaso(3);
}

function reiniciarParaNuevoParticipante() {
  if (!state.enviado && !confirm("¿Desea reiniciar el progreso guardado en este navegador para iniciar una nueva participación?")) return;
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
