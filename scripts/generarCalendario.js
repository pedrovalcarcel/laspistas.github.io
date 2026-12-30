// =======================================================
// GENERADOR DE CALENDARIO - LAS PISTAS FC
// =======================================================

const fs = require("fs");

const Papa = require("papaparse");

const fetch = (...args) =>
    import("node-fetch")
        .then(({ default: fetch }) => fetch(...args));


// =======================================================
// CONFIGURACIÓN
// =======================================================

const MI_EQUIPO = "Las Pistas FC";

const DURACION_PARTIDO = 60; // minutos

const URL_WEB = "https://laspistasfc.es";


// =======================================================
// CONFIGURACIÓN DE TEMPORADAS
// =======================================================

const {

    SPREADSHEET_ID,

    TEMPORADA_CSV_GIDS

} = require("../configTemporadas");


// =======================================================
// TEMPORADA ACTUAL
// =======================================================

function obtenerTemporadaActual() {

    const hoy = new Date();

    const año = hoy.getFullYear();

    const mes = hoy.getMonth() ;

    if (mes >= 8) {

        return `${año}/${String(año + 1).slice(-2)}`;

    }

    return `${año - 1}/${String(año).slice(-2)}`;

}


// =======================================================
// URL CSV
// =======================================================

function obtenerURLCSV() {

    const temporada = obtenerTemporadaActual();

    const config = TEMPORADA_CSV_GIDS[temporada];

    if (!config) {

        throw new Error(
            `No existe configuración para la temporada ${temporada}`
        );

    }

    return `https://docs.google.com/spreadsheets/d/e/${SPREADSHEET_ID}/pub?gid=${config.partidos}&single=true&output=csv`;

}


// =======================================================
// FORMATO ICS
// =======================================================

function dos(numero) {

    return String(numero).padStart(2, "0");

}

function fechaICS(año, mes, dia, hora, minuto) {

    return `${año}${dos(mes)}${dos(dia)}T${dos(hora)}${dos(minuto)}00`;

}

function leerHora(hora) {
    const partes = String(hora || "").trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (!partes) return null;
    const horas = Number(partes[1]);
    const minutos = Number(partes[2]);
    return horas < 24 && minutos < 60 ? { horas, minutos } : null;
}

function fechaDiaSiguiente(año, mes, dia) {
    const siguiente = new Date(Date.UTC(año, mes - 1, dia + 1));
    return `${siguiente.getUTCFullYear()}${dos(siguiente.getUTCMonth() + 1)}${dos(siguiente.getUTCDate())}`;
}

// =======================================================
// ESCAPAR TEXTO ICS
// =======================================================

function escaparICS(texto) {

    return String(texto || "")

        .replace(/\\/g, "\\\\")

        .replace(/\n/g, "\\n")

        .replace(/,/g, "\\,")

        .replace(/;/g, "\\;");

}

// =======================================================
// DESCARGAR CSV
// =======================================================

async function descargarCSV() {

    console.log("");

    console.log("====================================");

    console.log("📥 Descargando CSV...");

    console.log("====================================");

    const respuesta = await fetch(obtenerURLCSV());

    if (!respuesta.ok) {

        throw new Error(
            `No se pudo descargar el CSV (${respuesta.status})`
        );

    }

    const csv = await respuesta.text();

    console.log("✅ CSV descargado correctamente.");

    return csv;

}


// =======================================================
// CONVERTIR CSV A JSON
// =======================================================

function convertirCSVaJSON(csv) {

    const resultado = Papa.parse(csv, {

        header: true,

        skipEmptyLines: true

    });

    const partidos = resultado.data;

    console.log(`📄 ${partidos.length} partidos leídos.`);

    return partidos;

}


// =======================================================
// PARTIDOS DE LAS PISTAS
// =======================================================

function obtenerPartidosCalendario(partidos) {

    const partidosEquipo = partidos.filter(partido =>

        partido.local === MI_EQUIPO ||

        partido.visitante === MI_EQUIPO

    );

    console.log("");

    console.log(`⚽ ${partidosEquipo.length} partidos de ${MI_EQUIPO}.`);

    return partidosEquipo;

}

// =======================================================
// GENERAR ARCHIVO ICS
// =======================================================

function generarICS(partidos) {

    let ics = "";

    ics += "BEGIN:VCALENDAR\r\n";
    ics += "VERSION:2.0\r\n";
    ics += "PRODID:-//Las Pistas FC//Calendario//ES\r\n";
    ics += "CALSCALE:GREGORIAN\r\n";
    ics += "METHOD:PUBLISH\r\n";
    ics += "X-WR-CALNAME:Las Pistas FC\r\n";
    ics += "X-WR-TIMEZONE:Europe/Madrid\r\n";

    ics += "BEGIN:VTIMEZONE\r\n";
    ics += "TZID:Europe/Madrid\r\n";

    ics += "BEGIN:DAYLIGHT\r\n";
    ics += "TZOFFSETFROM:+0100\r\n";
    ics += "TZOFFSETTO:+0200\r\n";
    ics += "TZNAME:CEST\r\n";
    ics += "DTSTART:19700329T020000\r\n";
    ics += "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\n";
    ics += "END:DAYLIGHT\r\n";

    ics += "BEGIN:STANDARD\r\n";
    ics += "TZOFFSETFROM:+0200\r\n";
    ics += "TZOFFSETTO:+0100\r\n";
    ics += "TZNAME:CET\r\n";
    ics += "DTSTART:19701025T030000\r\n";
    ics += "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\n";
    ics += "END:STANDARD\r\n";

    ics += "END:VTIMEZONE\r\n";

    for (const partido of partidos) {

        const [dia, mes, año] =
            partido.fecha.split("/").map(Number);

        const horaPartido = leerHora(partido.hora);

        //------------------------------------------
        // Hora de finalización
        //------------------------------------------

        const minutosFin = horaPartido ? horaPartido.horas * 60 + horaPartido.minutos + DURACION_PARTIDO : 0;
        const finHora = Math.floor(minutosFin / 60) % 24;
        const finMinuto = minutosFin % 60;

        //------------------------------------------
        // UID
        //------------------------------------------

        const uid =
            `partido-${partido.id}@pedrovalcarcel.github.io`;

        //------------------------------------------
        // Título
        //------------------------------------------

        const titulo =
            `⚽ Jornada ${partido.jornada} · ${partido.local} - ${partido.visitante}`;

        //------------------------------------------
        // Descripción
        //------------------------------------------

        let descripcion = "";

        descripcion += `Jornada ${partido.jornada}\n`;
        descripcion += `\n`;

        descripcion += `🏠 Local: ${partido.local}\n`;
        descripcion += `🚌 Visitante: ${partido.visitante}\n`;
        descripcion += `📍 Campo: ${partido.campo || "Por confirmar"}\n`;
        descripcion += `🕒 Hora: ${horaPartido ? partido.hora : "Por confirmar"}\n`;
        descripcion += `👨‍⚖️ Árbitro: ${partido.arbitro || "Por confirmar"}\n`;

        descripcion += `\n`;

        descripcion += `📄 Acta\n`;
        descripcion += `${URL_WEB}/partido.html?id=${partido.id}\n`;

        descripcion += `\n`;

        descripcion += `🌐 Web oficial\n`;
        descripcion += `${URL_WEB}`;

        //------------------------------------------
        // Evento
        //------------------------------------------

        ics += "BEGIN:VEVENT\r\n";

        ics += `UID:${uid}\r\n`;

        ics += `SUMMARY:${escaparICS(titulo)}\r\n`;

        ics += `DTSTAMP:${fechaICS(año, mes, dia, 0, 0)}Z\r\n`;

        if (horaPartido) {
            ics += `DTSTART;TZID=Europe/Madrid:${fechaICS(año, mes, dia, horaPartido.horas, horaPartido.minutos)}\r\n`;
            const fechaFin = minutosFin >= 1440
                ? fechaDiaSiguiente(año, mes, dia)
                : `${año}${dos(mes)}${dos(dia)}`;
            ics += `DTEND;TZID=Europe/Madrid:${fechaFin}T${dos(finHora)}${dos(finMinuto)}00\r\n`;
        } else {
            ics += `DTSTART;VALUE=DATE:${año}${dos(mes)}${dos(dia)}\r\n`;
            ics += `DTEND;VALUE=DATE:${fechaDiaSiguiente(año, mes, dia)}\r\n`;
        }

        ics += `LOCATION:${escaparICS(partido.campo)}\r\n`;

        ics += `DESCRIPTION:${escaparICS(descripcion)}\r\n`;

        ics += horaPartido ? "STATUS:CONFIRMED\r\n" : "STATUS:TENTATIVE\r\n";

        ics += "END:VEVENT\r\n";

    }

    ics += "END:VCALENDAR\r\n";

    return ics;

}

// =======================================================
// GUARDAR ARCHIVO ICS
// =======================================================

async function generarArchivoICS(partidos) {

    const contenido = generarICS(partidos);

    fs.writeFileSync(
        "laspistasfc_calendario.ics",
        contenido,
        "utf8"
    );

    console.log("");

    console.log("====================================");

    console.log("✅ Calendario generado correctamente");

    console.log("====================================");

    console.log(`📅 Eventos: ${partidos.length}`);

    console.log("📄 Archivo: laspistasfc_calendario.ics");

    console.log("");

}

// =======================================================
// PROGRAMA PRINCIPAL
// =======================================================

(async () => {

    try {

        console.log("");

        console.log("====================================");

        console.log("⚽ LAS PISTAS FC");

        console.log("Generador de calendario");

        console.log("====================================");

        const csv = await descargarCSV();

        const partidos = convertirCSVaJSON(csv);

        const partidosCalendario =
            obtenerPartidosCalendario(partidos);

        await generarArchivoICS(partidosCalendario);

        console.log("");

        console.log("====================================");

        console.log("🎉 PROCESO FINALIZADO");

        console.log("====================================");

        console.log(`Temporada: ${obtenerTemporadaActual()}`);

        console.log(`Partidos leídos: ${partidos.length}`);

        console.log(`Eventos generados: ${partidosCalendario.length}`);

        console.log("");

    }

    catch (error) {

        console.error("");

        console.error("❌ ERROR");

        console.error(error);

        process.exit(1);

    }

})();
