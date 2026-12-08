/* ==========================================
   CONSULTA RÁPIDA DE PRECIO Y STOCK (MODAL)
   ========================================== */
(function () {
    "use strict";

    function inicializarConsultaRapida() {
        const btnAbrirConsulta = document.getElementById("btn-consultar-precio");
        const modalConsulta = document.getElementById("modal-consulta-precio");
        if (!btnAbrirConsulta || !modalConsulta) return;
        if (modalConsulta.dataset.consultaInicializada === "1") return;
        modalConsulta.dataset.consultaInicializada = "1";

        const btnCerrarConsulta = document.getElementById("cerrar-modal-consulta");
        const btnCerrarConsultaInferior = document.getElementById("cerrar-consulta-inferior");
        const formConsultaPrecio = document.getElementById("form-consulta-precio");
        const inputConsultaCodigo = document.getElementById("input-consulta-codigo");
        const btnCamaraConsulta = document.getElementById("btn-camara-consulta");
        const btnCerrarCamaraConsulta = document.getElementById("btn-cerrar-camara-consulta");
        const contenedorCamaraConsulta = document.getElementById("contenedor-camara-consulta");
        const estadoConsultaCodigo = document.getElementById("estado-consulta-codigo");
        const resultadoConsultaPrecio = document.getElementById("resultado-consulta-precio");

        let escannerCamaraConsulta = null;
        let camaraConsultaEncendida = false;
        let bufferTecladoConsulta = "";
        let timerTecladoConsulta = null;

        const formatoCOP = new Intl.NumberFormat("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0
        });

        function formatPrecioSeguro(valor) {
            if (typeof formatearPrecio === "function") {
                return formatearPrecio(valor);
            }
            return formatoCOP.format(Number(valor) || 0);
        }

        function escaparSeguro(texto) {
            if (typeof escapar === "function") {
                return escapar(texto);
            }
            return String(texto ?? "").replace(/[&<>"']/g, c => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[c]);
        }

        function beepSeguro() {
            if (typeof emitirBipLector === "function") {
                emitirBipLector();
            }
        }

        function obtenerListaProductos() {
            if (typeof productos !== "undefined" && Array.isArray(productos)) {
                return productos;
            }
            return Array.isArray(window.SK_PRODUCTOS) ? window.SK_PRODUCTOS : [];
        }

        function actualizarEstadoConsulta(texto) {
            if (estadoConsultaCodigo) {
                estadoConsultaCodigo.textContent = texto;
            }
        }

        function abrirProductoEnFormulario(prod) {
            const modalProd = document.getElementById("modal-producto");
            const formProd = document.getElementById("form-producto");
            const btnGuardarProd = document.getElementById("guardar-producto");
            const msgProd = document.getElementById("mensaje-producto");
            if (!prod || !modalProd || !formProd) return;

            if (typeof productoEnEdicion !== "undefined") {
                productoEnEdicion = prod;
            }
            modalProd.dataset.editandoId = String(prod.id ?? "");

            formProd.reset();
            const setVal = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.value = val;
            };
            const setChk = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.checked = Boolean(val);
            };

            setVal("producto-nombre", prod.nombre || "");
            setVal("producto-descripcion", prod.descripcion || "");
            setVal("producto-categoria", prod.categoria_id || prod.categoria_nombre || prod.categoria || "");
            setVal("producto-proveedor", prod.proveedor || "");
            setVal("producto-costo", prod.costo_compra ?? prod.costo ?? 0);
            setVal("producto-precio", prod.precio_venta ?? prod.precio ?? 0);
            setVal("producto-stock", Number(prod.existencias) || 0);
            setVal("producto-stock-minimo", Number(prod.stock_minimo ?? prod.stockMinimo) || 0);
            setVal("producto-codigo", prod.codigo_barras || prod.codigoBarras || "");

            setChk("producto-activo", prod.activo !== false);
            setChk("producto-publicado", prod.activo !== false);
            setChk("producto-destacado", Boolean(prod.es_destacado ?? prod.esDestacado));
            setChk("producto-novedad", Boolean(prod.es_novedad ?? prod.esNovedad));

            const vistaPrincipal = document.getElementById("vista-imagen-principal");
            const vistaAdicionales = document.getElementById("vista-imagenes-adicionales");
            const imgUrl = prod.imagen_url || prod.imagen || "";
            if (vistaPrincipal) {
                vistaPrincipal.innerHTML = imgUrl
                    ? `<img src="${escaparSeguro(imgUrl)}" style="max-width:150px;max-height:150px;object-fit:contain">`
                    : "";
            }
            const adicionales = Array.isArray(prod.imagenes_adicionales)
                ? prod.imagenes_adicionales
                : (Array.isArray(prod.imagenesAdicionales) ? prod.imagenesAdicionales : []);
            if (vistaAdicionales) {
                vistaAdicionales.innerHTML = adicionales.map(url =>
                    `<img src="${escaparSeguro(url)}" style="max-width:120px;max-height:120px;object-fit:contain">`
                ).join("");
            }

            if (msgProd) msgProd.textContent = "";
            if (btnGuardarProd) btnGuardarProd.textContent = "ACTUALIZAR PRODUCTO";
            modalProd.hidden = false;
        }

        function renderizarResultadoConsulta(terminoCrudo) {
            if (!resultadoConsultaPrecio) return;
            const termino = String(terminoCrudo || "").trim().toLowerCase();

            if (!termino) {
                resultadoConsultaPrecio.innerHTML = `
                    <p class="mensaje-admin">Ingresa o escanea un código para consultar el producto.</p>
                `;
                return;
            }

            const lista = obtenerListaProductos();

            const exactoCodigo = lista.find(p =>
                String(p.codigo_barras || p.codigoBarras || "").trim().toLowerCase() === termino
            );

            const coincidencias = exactoCodigo
                ? [exactoCodigo]
                : lista.filter(p =>
                    String(p.codigo_barras || p.codigoBarras || "").toLowerCase().includes(termino) ||
                    String(p.sku || "").toLowerCase().includes(termino) ||
                    String(p.nombre || "").toLowerCase().includes(termino)
                );

            if (!coincidencias.length) {
                resultadoConsultaPrecio.innerHTML = `
                    <p class="mensaje-admin">
                        No se encontró ningún producto con "<strong>${escaparSeguro(terminoCrudo)}</strong>".
                    </p>
                `;
                actualizarEstadoConsulta("Producto no encontrado.");
                return;
            }

            beepSeguro();
            const codigoMostrado = coincidencias[0].codigo_barras || coincidencias[0].codigoBarras || "sin código";
            actualizarEstadoConsulta(
                coincidencias.length === 1
                    ? `Producto encontrado (${codigoMostrado}).`
                    : `Se encontraron ${coincidencias.length} coincidencias.`
            );

            resultadoConsultaPrecio.innerHTML = coincidencias.map(p => {
                const stock = Number(p.existencias) || 0;
                const stockMin = Number(p.stock_minimo ?? p.stockMinimo) || 0;
                const estadoStock = stock <= 0
                    ? "Agotado"
                    : stock <= stockMin
                        ? `Stock bajo (${stock} und. — mín. ${stockMin})`
                        : `${stock} unidades disponibles`;

                const imgSrc = p.imagen_url || p.imagen || "";
                const categoriaTexto = p.categoria_nombre || p.categoria || "Sin categoría";
                const codigoTexto = p.codigo_barras || p.codigoBarras || "No registrado";
                const precioVenta = p.precio_venta ?? p.precio ?? 0;
                const costoCompra = p.costo_compra ?? p.costo ?? 0;

                return `
                    <article class="producto-admin-card" style="margin-bottom: 12px;">
                        <div class="producto-admin-info">
                            ${imgSrc ? `
                                <img
                                    src="${escaparSeguro(imgSrc)}"
                                    alt="${escaparSeguro(p.nombre)}"
                                    class="producto-admin-imagen"
                                >
                            ` : ""}
                            <div>
                                <h3>${escaparSeguro(p.nombre)}</h3>
                                <p>${escaparSeguro(categoriaTexto)} · Código: <strong>${escaparSeguro(codigoTexto)}</strong></p>
                                <p style="font-size: 1.15rem; margin: 6px 0;">
                                    Precio venta: <strong>${formatPrecioSeguro(precioVenta)}</strong>
                                    <span style="font-size: 0.85rem; opacity: 0.8; margin-left: 8px;">
                                        (Costo: ${formatPrecioSeguro(costoCompra)})
                                    </span>
                                </p>
                                <small>
                                    ${escaparSeguro(estadoStock)} · ${p.activo !== false ? "Activo" : "Inactivo"}
                                </small>
                            </div>
                        </div>
                        <div class="acciones-producto-admin">
                            <button
                                type="button"
                                class="boton-editar-producto btn-editar-desde-consulta"
                                data-id="${escaparSeguro(p.id)}"
                            >
                                Editar producto
                            </button>
                        </div>
                    </article>
                `;
            }).join("");

            resultadoConsultaPrecio.querySelectorAll(".btn-editar-desde-consulta").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const prod = obtenerListaProductos().find(item => String(item.id) === String(btn.dataset.id));
                    if (!prod) return;
                    await detenerCamaraConsulta();
                    modalConsulta.hidden = true;
                    abrirProductoEnFormulario(prod);
                });
            });
        }

        async function detenerCamaraConsulta() {
            if (escannerCamaraConsulta && camaraConsultaEncendida) {
                try {
                    await escannerCamaraConsulta.stop();
                    escannerCamaraConsulta.clear();
                } catch (err) {
                    console.warn("Error deteniendo cámara de consulta:", err);
                }
            }
            camaraConsultaEncendida = false;
            if (contenedorCamaraConsulta) {
                contenedorCamaraConsulta.hidden = true;
            }
        }

        async function iniciarCamaraConsulta() {
            if (!contenedorCamaraConsulta || camaraConsultaEncendida) return;
            if (typeof Html5Qrcode === "undefined") {
                actualizarEstadoConsulta("Lector de cámara no disponible. Escribe el código o nombre.");
                return;
            }

            contenedorCamaraConsulta.hidden = false;
            actualizarEstadoConsulta("Abriendo cámara...");

            try {
                escannerCamaraConsulta = new Html5Qrcode("lector-camara-consulta");
                await escannerCamaraConsulta.start(
                    { facingMode: "environment" },
                    {
                        fps: 12,
                        qrbox: { width: 250, height: 120 },
                        aspectRatio: 1.5
                    },
                    async textoDecodificado => {
                        const codigo = String(textoDecodificado || "").trim();
                        if (inputConsultaCodigo) inputConsultaCodigo.value = codigo;
                        renderizarResultadoConsulta(codigo);
                        await detenerCamaraConsulta();
                    },
                    () => {}
                );
                camaraConsultaEncendida = true;
                actualizarEstadoConsulta("Apunta al código de barras para consultar...");
            } catch (err) {
                console.error("Error iniciando cámara de consulta:", err);
                contenedorCamaraConsulta.hidden = true;
                actualizarEstadoConsulta("Sin permiso de cámara. Usa lector físico o escritura manual.");
            }
        }

        async function cerrarModalConsulta() {
            await detenerCamaraConsulta();
            modalConsulta.hidden = true;
        }

        btnAbrirConsulta.addEventListener("click", () => {
            modalConsulta.hidden = false;
            if (inputConsultaCodigo) {
                inputConsultaCodigo.value = "";
                inputConsultaCodigo.focus();
            }
            actualizarEstadoConsulta("Listo para lector físico (PC), cámara (celular) o escritura manual.");
            if (resultadoConsultaPrecio) {
                resultadoConsultaPrecio.innerHTML = `
                    <p class="mensaje-admin">Ingresa o escanea un código para consultar el producto.</p>
                `;
            }
        });

        formConsultaPrecio?.addEventListener("submit", evento => {
            evento.preventDefault();
            renderizarResultadoConsulta(inputConsultaCodigo?.value || "");
            if (inputConsultaCodigo) {
                inputConsultaCodigo.select();
            }
        });

        document.addEventListener("keydown", evento => {
            if (modalConsulta.hidden) return;
            const activo = document.activeElement;
            if (activo === inputConsultaCodigo) return;

            const etiquetaActiva = activo?.tagName || "";
            if (["INPUT", "TEXTAREA", "SELECT"].includes(etiquetaActiva)) return;

            if (evento.key === "Enter" && bufferTecladoConsulta.length >= 3) {
                evento.preventDefault();
                const codigoLeido = bufferTecladoConsulta;
                bufferTecladoConsulta = "";
                if (inputConsultaCodigo) inputConsultaCodigo.value = codigoLeido;
                renderizarResultadoConsulta(codigoLeido);
                return;
            }

            if (evento.key.length === 1) {
                bufferTecladoConsulta += evento.key;
                clearTimeout(timerTecladoConsulta);
                timerTecladoConsulta = setTimeout(() => {
                    bufferTecladoConsulta = "";
                }, 80);
            }
        });

        btnCamaraConsulta?.addEventListener("click", () => {
            if (camaraConsultaEncendida) {
                detenerCamaraConsulta();
            } else {
                iniciarCamaraConsulta();
            }
        });

        btnCerrarCamaraConsulta?.addEventListener("click", detenerCamaraConsulta);
        btnCerrarConsulta?.addEventListener("click", cerrarModalConsulta);
        btnCerrarConsultaInferior?.addEventListener("click", cerrarModalConsulta);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", inicializarConsultaRapida);
    } else {
        inicializarConsultaRapida();
    }
})();
