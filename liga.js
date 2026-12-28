(() => {
    const miEquipo = "Las Pistas FC";
    const contenedor = document.getElementById("liga-contenido");
    const temporadaEl = document.getElementById("liga-temporada");

    const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[caracter]);

    function nombreArchivoEscudo(nombre) {
        return String(nombre || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim()
            .replace(/\s+/g, "_")
            .replace(/[^a-z0-9_]/g, "");
    }

    function linkEquipo(nombre, temporada) {
        return `equipo.html?${new URLSearchParams({ nombre, temporada })}`;
    }

    function mostrarEquipo(nombre, temporada, enlazar = true, posicion = null) {
        const archivo = nombreArchivoEscudo(nombre);
        const puesto = posicion == null ? "" : ` <small class="liga-posicion" title="Posición antes del partido" aria-label="Posición antes del partido ${posicion}">(${posicion}.º)</small>`;
        const contenido = `<img src="img/equipos/${archivo}.png" data-fallback="img/equipos/${archivo}.jpg" alt="" onerror="if(this.dataset.fallback){this.src=this.dataset.fallback;this.dataset.fallback=''}else{this.remove()}"><span class="liga-nombre-equipo" title="${escapar(nombre)}">${escapar(nombre)}${puesto}</span>`;
        return enlazar
            ? `<a class="liga-equipo" href="${escapar(linkEquipo(nombre, temporada))}">${contenido}</a>`
            : `<span class="liga-equipo">${contenido}</span>`;
    }

    function ordenarPartidosPorFecha(a, b) {
        const fechaA = String(a.fecha || "").split("/").reverse().join("");
        const fechaB = String(b.fecha || "").split("/").reverse().join("");
        return fechaA.localeCompare(fechaB) || String(a.hora || "").localeCompare(String(b.hora || ""));
    }

    function fechaYHora(partido) {
        const fecha = String(partido.fecha || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (!fecha) return null;
        const dia = Date.UTC(Number(fecha[3]), Number(fecha[2]) - 1, Number(fecha[1]));
        const hora = String(partido.hora || "").match(/^(\d{1,2}):(\d{2})/);
        return { dia, minutos: hora ? Number(hora[1]) * 60 + Number(hora[2]) : null };
    }

    function fueAnterior(otro, partido) {
        if (otro === partido || !partidoJugado(otro)) return false;
        const fechaOtro = fechaYHora(otro);
        const fechaPartido = fechaYHora(partido);
        if (!fechaOtro || !fechaPartido) return Number(otro.jornada) < Number(partido.jornada);
        if (fechaOtro.dia !== fechaPartido.dia) return fechaOtro.dia < fechaPartido.dia;
        return fechaOtro.minutos !== null && fechaPartido.minutos !== null
            && fechaOtro.minutos < fechaPartido.minutos;
    }

    function posicionesAntes(partido, partidosLiga) {
        const anteriores = partidosLiga.filter(otro => fueAnterior(otro, partido));
        const tabla = calcularClasificacion(anteriores);
        const equipos = new Set(partidosLiga.flatMap(p => [p.local, p.visitante])
            .map(nombre => String(nombre || "").trim()).filter(Boolean));
        const filas = [...equipos].map(equipo => {
            const datos = tabla[equipo] || { pts: 0, gf: 0, gc: 0 };
            return { equipo, pts: datos.pts, dg: datos.gf - datos.gc, gf: datos.gf };
        }).sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf);
        const posiciones = new Map();
        let posicion = 1;
        filas.forEach((fila, indice) => {
            const anterior = filas[indice - 1];
            if (anterior && (fila.pts !== anterior.pts || fila.dg !== anterior.dg || fila.gf !== anterior.gf)) {
                posicion = indice + 1;
            }
            posiciones.set(fila.equipo, posicion);
        });
        return posiciones;
    }

    function renderizarPartido(partido, temporada, posiciones) {
        const jugado = partidoJugado(partido);
        const id = String(partido.id || "").trim();
        const contenido = `
            <div class="liga-partido-equipos">
                ${mostrarEquipo(partido.local, temporada, false, posiciones.get(String(partido.local || "").trim()))}
                <span class="liga-marcador">${jugado
                    ? `${escapar(partido.goles_local)} - ${escapar(partido.goles_visitante)}`
                    : "VS"}</span>
                ${mostrarEquipo(partido.visitante, temporada, false, posiciones.get(String(partido.visitante || "").trim()))}
            </div>
            <div class="liga-partido-datos">
                <span>${partido.fecha ? `📅 ${escapar(partido.fecha)}` : "Fecha por confirmar"}</span>
                <span>${partido.hora ? `🕒 ${escapar(partido.hora)}` : "🕒 Hora por confirmar"}</span>
                ${partido.campo ? `<span>📍 ${escapar(partido.campo)}</span>` : ""}
            </div>
        `;
        return id
            ? `<article class="liga-partido"><a class="liga-partido-acta" href="partido.html?${new URLSearchParams({ id, temporada })}">${contenido}</a></article>`
            : `<article class="liga-partido">${contenido}</article>`;
    }

    function ajustarFilasDePartidos() {
        const filas = [...contenedor.querySelectorAll(".liga-partido-equipos")];
        let pendiente = false;
        const ajustar = () => {
            if (pendiente) return;
            pendiente = true;
            requestAnimationFrame(() => {
                pendiente = false;
                filas.forEach(fila => { fila.style.fontSize = ""; });
                const tamaños = filas.map(fila => {
                    const base = parseFloat(getComputedStyle(fila).fontSize);
                    const nombres = [...fila.querySelectorAll(".liga-nombre-equipo")];
                    const escala = Math.min(1, ...nombres.map(nombre =>
                        nombre.scrollWidth ? nombre.clientWidth / nombre.scrollWidth : 1
                    ));
                    return escala < 1 ? Math.max(9, base * escala * .97) : base;
                });
                filas.forEach((fila, indice) => { fila.style.fontSize = `${tamaños[indice]}px`; });
            });
        };
        if (typeof ResizeObserver !== "undefined") {
            const observador = new ResizeObserver(ajustar);
            filas.forEach(fila => observador.observe(fila));
        } else {
            window.addEventListener("resize", ajustar);
        }
        ajustar();
        if (document.fonts) document.fonts.ready.then(ajustar);
    }

    function renderizarJornadas(jornadas, temporada, posiciones) {
        const grupos = [...jornadas.entries()].sort((a, b) => a[0] - b[0]);
        if (!grupos.length) return `<p class="liga-vacio">No hay jornadas.</p>`;

        return `
            <section class="liga-columna">
                <div class="liga-lista-jornadas">
                    ${grupos.map(([jornada, partidos]) => `
                        <section class="liga-jornada" data-jornada="${jornada}" style="--orden-movil:${jornada}">
                            <h4>Jornada ${jornada}</h4>
                            <div class="liga-partidos">
                                ${partidos.sort(ordenarPartidosPorFecha).map(partido => renderizarPartido(partido, temporada, posiciones.get(partido))).join("")}
                            </div>
                        </section>
                    `).join("")}
                </div>
            </section>
        `;
    }

    function renderizarClasificacion(partidosLiga, temporada) {
        const hayJornadaUno = partidosLiga.some(partido => Number(partido.jornada) === 1);
        const partidosJugados = partidosLiga.filter(partidoJugado);
        const partidosTabla = hayJornadaUno ? partidosLiga : partidosJugados;
        const tabla = calcularClasificacion(partidosTabla, Infinity, hayJornadaUno);
        const filas = Object.entries(tabla)
            .map(([equipo, datos]) => ({ equipo, ...datos, dg: datos.gf - datos.gc }))
            .sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf);

        if (!filas.length) {
            return `<aside class="liga-clasificacion"><h3>Clasificación</h3><p class="liga-vacio">Aún no hay jornadas publicadas.</p></aside>`;
        }

        return `
            <aside class="liga-clasificacion">
                <h3>Clasificación</h3>
                <div class="liga-tabla-scroll">
                    <table class="liga-tabla">
                        <thead><tr><th>Pos</th><th>Equipo</th><th>PJ</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th></tr></thead>
                        <tbody>
                            ${filas.map((fila, indice) => `
                                <tr class="${fila.equipo === miEquipo ? "mi-equipo" : ""}">
                                    <td>${indice + 1}</td>
                                    <td>${mostrarEquipo(fila.equipo, temporada)}</td>
                                    <td>${fila.pj}</td>
                                    <td>${fila.gf}</td>
                                    <td>${fila.gc}</td>
                                    <td>${fila.dg > 0 ? "+" : ""}${fila.dg}</td>
                                    <td><strong>${fila.pts}</strong></td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
                <p class="liga-leyenda">PJ: partidos jugados · DG: diferencia de goles · Pts: puntos</p>
            </aside>
        `;
    }

    async function cargarLiga() {
        try {
            const temporada = obtenerTemporadaActualCsv();
            temporadaEl.textContent = temporada;
            const partidosRaw = await fetchCSV(obtenerUrlPartidosTemporadaActual());
            const partidosTemporada = filtrarTemporadaActual(partidosRaw);
            const partidosLiga = partidosTemporada.filter(partido => /^\d+$/.test(String(partido.jornada || "").trim()));
            const jornadas = new Map();

            partidosLiga.forEach(partido => {
                const jornada = Number(partido.jornada);
                if (!jornadas.has(jornada)) jornadas.set(jornada, []);
                jornadas.get(jornada).push(partido);
            });

            const impares = new Map([...jornadas].filter(([jornada]) => jornada % 2 === 1));
            const pares = new Map([...jornadas].filter(([jornada]) => jornada % 2 === 0));
            const posiciones = new Map(partidosLiga.map(partido => [partido, posicionesAntes(partido, partidosLiga)]));

            contenedor.innerHTML = `
                <div class="liga-jornadas">
                    ${renderizarJornadas(impares, temporada, posiciones)}
                    ${renderizarJornadas(pares, temporada, posiciones)}
                </div>
                ${renderizarClasificacion(partidosLiga, temporada)}
            `;
            ajustarFilasDePartidos();
        } catch (error) {
            console.error("No se pudo cargar la liga:", error);
            contenedor.innerHTML = `<p class="liga-error">No se pudieron cargar las jornadas y la clasificación.</p>`;
        }
    }

    cargarLiga();
})();
