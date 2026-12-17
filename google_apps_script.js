/**
 * ============================================================================
 * GOOGLE APPS SCRIPT — PRUEBA PILOTO — RECEPCIÓN DE RESPUESTAS EN DRIVE / SHEETS
 * Carpeta destino configurada: 1fg1WCprpwQPGrD2bQwYrX8DpKlH1cD_p
 * ============================================================================
 * QUÉ GENERA AUTOMÁTICAMENTE CADA VEZ QUE ALGUIEN COMPLETA LA ENCUESTA:
 * 1) Pestaña "Respuestas_Completas": 1 fila por participante con metadatos,
 *    puntajes Q01..Q35, justificaciones (+4 / -4) y comentarios.
 * 2) Pestaña "Matriz_KenQ_R": Matriz transpuesta (35 filas = Q01..Q35 x
 *    N columnas = participantes), lista para descargar como Excel (.xlsx)
 *    y cargar directo en Ken-Q / KADE o R (paquete qmethod) sin reordenar nada.
 * 3) Respaldo individual .json guardado automáticamente dentro de tu carpeta
 *    de Google Drive (ID: 1fg1WCprpwQPGrD2bQwYrX8DpKlH1cD_p).
 *
 * INSTRUCCIONES (3 minutos):
 * 1. Entra a tu carpeta de Drive:
 *    https://drive.google.com/drive/folders/1fg1WCprpwQPGrD2bQwYrX8DpKlH1cD_p
 * 2. Crea allí una Hoja de cálculo de Google (ej.: "Respuestas_Piloto_EstudioQ_Salta").
 * 3. En el menú superior ve a: Extensiones -> Apps Script.
 * 4. Borra el código de ejemplo, pega TODO este archivo y guarda (Ctrl+S).
 * 5. Arriba a la derecha clic en "Implementar" -> "Nueva implementación":
 *      - Tipo: "Aplicación web"
 *      - Ejecutar como: "Yo"
 *      - Quién tiene acceso: "Cualquier usuario"
 * 6. Autoriza los permisos (Sheets + Drive) y COPIA la "URL de la aplicación web".
 * 7. Pega esa URL en config.js dentro de GOOGLE_SCRIPT_URL.
 */

var DRIVE_FOLDER_ID = "1fg1WCprpwQPGrD2bQwYrX8DpKlH1cD_p";

function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var data = JSON.parse(e.postData.contents);
    var pid = String(data.id_participante || ("P_" + Date.now())).trim();

    // ------------------------------------------------------------------------
    // 1. PESTAÑA "Respuestas_Completas" (1 fila = 1 participante)
    // ------------------------------------------------------------------------
    var shFull = ss.getSheetByName("Respuestas_Completas");
    if (!shFull) {
      shFull = ss.getSheets()[0];
      shFull.setName("Respuestas_Completas");
    }

    if (shFull.getLastRow() === 0) {
      var headers = [
        "Timestamp_Servidor",
        "Timestamp_Fin",
        "Duracion_Seg",
        "ID_Participante",
        "Pertenencia_Rol_Libre",
        "Contexto_Opcional"
      ];
      for (var i = 1; i <= 35; i++) {
        headers.push("Q" + ("0" + i).slice(-2));
      }
      headers.push(
        "Mas4_Frase1_ID", "Mas4_Frase1_Justif",
        "Mas4_Frase2_ID", "Mas4_Frase2_Justif",
        "Menos4_Frase1_ID", "Menos4_Frase1_Justif",
        "Menos4_Frase2_ID", "Menos4_Frase2_Justif",
        "Comentario_General",
        "JSON_Completo"
      );
      shFull.appendRow(headers);
      shFull.getRange(1, 1, 1, headers.length).setFontWeight("bold");
      shFull.setFrozenRows(1);
    }

    var puntajes = data.puntajes_qset || {};
    var row = [
      new Date(),
      data.timestamp_fin || "",
      data.duracion_seg || "",
      pid,
      data.pertenencia_rol || "",
      data.contexto_opcional || ""
    ];
    for (var j = 1; j <= 35; j++) {
      var val = puntajes[String(j)];
      row.push(val !== undefined ? Number(val) : "");
    }

    var m4 = data.extremos_mas4 || [];
    var n4 = data.extremos_menos4 || [];
    row.push(
      m4[0] ? m4[0].id : "", m4[0] ? m4[0].justificacion : "",
      m4[1] ? m4[1].id : "", m4[1] ? m4[1].justificacion : "",
      n4[0] ? n4[0].id : "", n4[0] ? n4[0].justificacion : "",
      n4[1] ? n4[1].id : "", n4[1] ? n4[1].justificacion : "",
      data.comentario_general || "",
      JSON.stringify(data)
    );
    shFull.appendRow(row);

    // ------------------------------------------------------------------------
    // 2. PESTAÑA "Matriz_KenQ_R" (35 filas x N participantes -> lista para Excel/R/Ken-Q)
    // ------------------------------------------------------------------------
    var shMat = ss.getSheetByName("Matriz_KenQ_R");
    if (!shMat) {
      shMat = ss.insertSheet("Matriz_KenQ_R");
      shMat.getRange(1, 1).setValue("Statement_ID").setFontWeight("bold");
      for (var s = 1; s <= 35; s++) {
        shMat.getRange(s + 1, 1).setValue("Q" + ("0" + s).slice(-2));
      }
      shMat.setFrozenRows(1);
      shMat.setFrozenColumns(1);
    }

    var nextCol = shMat.getLastColumn() + 1;
    shMat.getRange(1, nextCol).setValue(pid).setFontWeight("bold");
    var colValues = [];
    for (var k = 1; k <= 35; k++) {
      var sc = puntajes[String(k)];
      colValues.push([sc !== undefined ? Number(sc) : ""]);
    }
    shMat.getRange(2, nextCol, 35, 1).setValues(colValues);

    // ------------------------------------------------------------------------
    // 3. RESPALDO INDIVIDUAL .JSON EN TU CARPETA DE DRIVE
    // ------------------------------------------------------------------------
    try {
      if (DRIVE_FOLDER_ID) {
        var folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
        var safeId = pid.replace(/[^a-zA-Z0-9_-]/g, "_");
        var stamp = Utilities.formatDate(new Date(), "GMT-3", "yyyyMMdd_HHmmss");
        folder.createFile("QSort_PILOTO_" + safeId + "_" + stamp + ".json", JSON.stringify(data, null, 2), MimeType.PLAIN_TEXT);
      }
    } catch (driveErr) {
      // Si no se otorgó permiso de Drive, la planilla igual quedó guardada correctamente
    }

    return ContentService
      .createTextOutput(JSON.stringify({ status: "ok", participant: pid }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: "error", message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
