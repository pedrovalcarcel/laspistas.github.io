(() => {
    const pagina = location.pathname.split("/").pop().toLocaleLowerCase("es") || "index.html";
    const secciones = {
        "index.html": "index.html",
        "resultados.html": "resultados.html",
        "partido.html": "resultados.html",
        "jugadores.html": "jugadores.html",
        "jugador.html": "jugadores.html",
        "alineacion.html": "jugadores.html",
        "estadisticas.html": "estadisticas.html",
        "equipo.html": "estadisticas.html",
        "historico.html": "historico.html",
        "liga.html": "liga.html"
    };
    const destinoActivo = secciones[pagina] || pagina;

    document.querySelectorAll(".cabecera-centro nav").forEach(nav => {
        if (!nav.querySelector('a[href="liga.html"]')) {
            const enlaceLiga = document.createElement("a");
            enlaceLiga.href = "liga.html";
            enlaceLiga.textContent = "Liga";
            const enlacePlantilla = nav.querySelector('a[href="jugadores.html"]');
            nav.insertBefore(enlaceLiga, enlacePlantilla || null);
        }
    });

    document.querySelectorAll(".cabecera-centro nav a").forEach(enlace => {
        const destino = new URL(enlace.href, location.href).pathname.split("/").pop().toLocaleLowerCase("es");
        if (destino !== destinoActivo) return;
        enlace.classList.add("seccion-activa");
        enlace.setAttribute("aria-current", "location");
    });
})();

(() => {
    const pagina = location.pathname.split("/").pop().toLocaleLowerCase("es") || "index.html";
    if (pagina === "partido.html") return;
    if (typeof fetchCSV !== "function" || typeof obtenerUrlPartidosTemporadaActual !== "function") return;

    const equipoPropio = "Las Pistas FC";

    function fechaLocal(fecha) {
        const partes = String(fecha || "").trim().split("/").map(Number);
        if (partes.length !== 3 || partes.some(n => !Number.isFinite(n))) return null;
        const [dia, mes, ano] = partes;
        const resultado = new Date(ano, mes - 1, dia);
        return resultado.getFullYear() === ano && resultado.getMonth() === mes - 1 && resultado.getDate() === dia
            ? resultado
            : null;
    }

    function generarClaveDelDia(fecha) {
        return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
    }

    function yaEmpezo(partido, ahora) {
        const hora = String(partido.hora || "").trim().match(/^(\d{1,2}):(\d{2})/);
        if (!hora) return false;
        const minutosPartido = Number(hora[1]) * 60 + Number(hora[2]);
        return ahora.getHours() * 60 + ahora.getMinutes() >= minutosPartido;
    }

    function crearModal(partidos, temporada, claveSesion) {
        const overlay = document.createElement("div");
        overlay.className = "aviso-partido-overlay";
        overlay.setAttribute("role", "presentation");

        const modal = document.createElement("section");
        modal.className = "aviso-partido-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "aviso-partido-titulo");

        const cerrar = document.createElement("button");
        cerrar.type = "button";
        cerrar.className = "aviso-partido-cerrar";
        cerrar.setAttribute("aria-label", "Cerrar aviso");
        cerrar.textContent = "×";

        const titulo = document.createElement("h2");
        titulo.id = "aviso-partido-titulo";
        titulo.textContent = "¡Hoy juega Las Pistas!";

        const lista = document.createElement("div");
        lista.className = "aviso-partido-lista";

        partidos.forEach(partido => {
            const tarjeta = document.createElement("article");
            tarjeta.className = "aviso-partido-detalle";

            const competicion = document.createElement("p");
            competicion.className = "aviso-partido-competicion";
            const jornada = String(partido.jornada || "").trim();
            competicion.textContent = /^\d+$/.test(jornada) ? `Liga · Jornada ${jornada}` : (jornada || "Partido");

            const enfrentamiento = document.createElement("div");
            enfrentamiento.className = "aviso-partido-enfrentamiento";

            const crearEquipo = nombre => {
                const equipo = document.createElement("div");
                equipo.className = "aviso-partido-equipo";
                const escudo = document.createElement("img");
                const nombreLimpio = String(nombre || "").trim();
                const archivoEscudo = nombreLimpio
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .toLowerCase()
                    .replace(/\s+/g, "_")
                    .replace(/[^a-z0-9_]/g, "");
                escudo.src = `img/equipos/${archivoEscudo}.png`;
                escudo.alt = "";
                escudo.setAttribute("aria-hidden", "true");
                escudo.dataset.fallback = `img/equipos/${archivoEscudo}.jpg`;
                escudo.addEventListener("error", function () {
                    if (this.dataset.fallback) {
                        this.src = this.dataset.fallback;
                        this.dataset.fallback = "";
                    } else {
                        this.remove();
                    }
                });
                const texto = document.createElement("span");
                texto.textContent = nombreLimpio;
                equipo.append(escudo, texto);
                return equipo;
            };

            const separador = document.createElement("span");
            separador.className = "aviso-partido-vs";
            separador.textContent = "VS";
            enfrentamiento.append(
                crearEquipo(partido.local),
                separador,
                crearEquipo(partido.visitante)
            );

            const datos = document.createElement("div");
            datos.className = "aviso-partido-datos";
            const hora = document.createElement("span");
            hora.textContent = partido.hora ? `🕒 ${partido.hora}` : "🕒 Hora por confirmar";
            const campo = document.createElement("span");
            campo.textContent = partido.campo ? `📍 ${partido.campo}` : "📍 Campo por confirmar";
            datos.append(hora, campo);

            const boton = document.createElement("a");
            boton.className = "aviso-partido-boton";
            boton.textContent = "Ir a ver los detalles";
            const parametros = new URLSearchParams({ id: String(partido.id || "") });
            parametros.set("temporada", temporada);
            boton.href = `partido.html?${parametros.toString()}`;

            tarjeta.append(competicion, enfrentamiento, datos, boton);
            lista.appendChild(tarjeta);
        });

        modal.append(cerrar, titulo, lista);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        const cerrarModal = () => {
            overlay.remove();
            document.body.classList.remove("aviso-partido-abierto");
            document.removeEventListener("keydown", alPulsarTecla);
        };
        const alPulsarTecla = evento => {
            if (evento.key === "Escape") cerrarModal();
        };

        cerrar.addEventListener("click", cerrarModal);
        overlay.addEventListener("click", evento => {
            if (evento.target === overlay) cerrarModal();
        });
        document.addEventListener("keydown", alPulsarTecla);
        document.body.classList.add("aviso-partido-abierto");
        cerrar.focus();

        try {
            sessionStorage.setItem(claveSesion, "visto");
        } catch (_) {
            // El aviso sigue funcionando si el navegador bloquea el almacenamiento de sesión.
        }
    }

    async function comprobarPartidoDeHoy() {
        try {
            const ahora = new Date();
            const claveDia = generarClaveDelDia(ahora);
            const temporada = obtenerTemporadaActualCsv();
            const datos = await fetchCSV(obtenerUrlPartidosTemporadaActual());
            const partidosTemporada = typeof filtrarTemporadaActual === "function"
                ? filtrarTemporadaActual(datos)
                : datos;

            const partidosHoy = partidosTemporada.filter(partido => {
                const fecha = fechaLocal(partido.fecha);
                if (!fecha || generarClaveDelDia(fecha) !== claveDia) return false;
                const participaLasPistas =
                    String(partido.local || "").trim() === equipoPropio ||
                    String(partido.visitante || "").trim() === equipoPropio;
                const tieneResultado =
                    String(partido.goles_local || "").trim() !== "" &&
                    String(partido.goles_visitante || "").trim() !== "";
                return participaLasPistas && !tieneResultado && !yaEmpezo(partido, ahora);
            });

            if (!partidosHoy.length) return;
            const ids = partidosHoy.map(partido => String(partido.id || `${partido.local}-${partido.visitante}`)).join(",");
            const claveSesion = `aviso-partido-${claveDia}-${ids}`;
            try {
                if (sessionStorage.getItem(claveSesion) === "visto") return;
            } catch (_) {
                // Si no hay sessionStorage, se muestra igualmente.
            }
            crearModal(partidosHoy, temporada, claveSesion);
        } catch (error) {
            console.warn("No se pudo comprobar si hoy juega Las Pistas.", error);
        }
    }

    comprobarPartidoDeHoy();
})();
