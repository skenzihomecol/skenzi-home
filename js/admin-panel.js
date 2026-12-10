/* ==========================================
   SKENZI HOME — PANEL ADMINISTRATIVO
   INVENTARIO + 3 FOTOGRAFÍAS + ETIQUETAS
   PEDIDOS / RÓTULOS / RECIBOS + VENTAS
   + COMISIONES BODEGA JH + CONSULTA RÁPIDA
   ========================================== */

"use strict";

document.addEventListener("DOMContentLoaded", iniciarPanel);

async function iniciarPanel() {

    const db = window.skenziAdminDB;

    const lista = document.getElementById("lista-productos-admin");
    const buscar = document.getElementById("buscar-admin");
    const filtro = document.getElementById("filtro-categoria");

    const modal = document.getElementById("modal-producto");
    const formulario = document.getElementById("form-producto");

    const botonNuevo = document.getElementById("nuevo-producto");
    const botonCerrar = document.getElementById("cerrar-modal-producto");
    const botonCancelar = document.getElementById("cancelar-producto");
    const botonGuardar = document.getElementById("guardar-producto");

    const mensaje = document.getElementById("mensaje-producto");
    const productoDestacado = document.getElementById("producto-destacado");
    const productoNovedad = document.getElementById("producto-novedad");
    const imagenPrincipal = document.getElementById("producto-imagen-principal");
    const imagenesAdicionales = document.getElementById("producto-imagenes-adicionales");
    const vistaPrincipal = document.getElementById("vista-imagen-principal");
    const vistaAdicionales = document.getElementById("vista-imagenes-adicionales");

    const tabs = document.querySelectorAll(".admin-tab");
    const vistas = document.querySelectorAll(".admin-vista");

    const btnLimpiarExpirados = document.getElementById("btn-limpiar-expirados");
    const btnToggleNuevoPedido = document.getElementById("btn-toggle-nuevo-pedido");
    const formNuevoPedido = document.getElementById("form-nuevo-pedido");
    const btnCancelarPedido = document.getElementById("cancelar-pedido");
    const btnImprimirFormularioPedido = document.getElementById("imprimir-formulario-pedido");
    const buscarPedido = document.getElementById("buscar-pedido");
    const filtroEstadoPedido = document.getElementById("filtro-estado-pedido");
    const listaPedidosEl = document.getElementById("lista-pedidos-admin");
    const listaNotificacionesTiendaEl = document.getElementById("lista-notificaciones-tienda");

    const filtroPeriodoRanking = document.getElementById("filtro-periodo-ranking");

    const modalDocumento = document.getElementById("modal-documento-pedido");
    const btnCerrarDocumento = document.getElementById("cerrar-modal-documento");
    const btnCopiarDocumento = document.getElementById("copiar-documento-pedido");
    const btnImprimirDocumento = document.getElementById("imprimir-documento-pedido");
    const etiquetaDocumento = document.getElementById("tipo-documento-etiqueta");
    const tituloDocumento = document.getElementById("titulo-documento-pedido");
    const contenidoDocumento = document.getElementById("contenido-documento-pedido");

    let productos = [];
    let categorias = [];
    let pedidos = [];
    let notificacionesTienda = [];
    let productoEnEdicion = null;
    let textoDocumentoActual = "";
    let tituloDocumentoActual = "Documento";
    let periodoReciboJH = "semana";

    const BUCKET = "productos";
    const STORAGE_PEDIDOS = "skenzi_pedidos_admin";
    const STORAGE_PEDIDOS_TIENDA = "skenzi_pedidos_tienda";
    const STORAGE_COBROS_JH_PAGADOS = "skenzi_cobros_jh_pagados_v1";
    const COMISION_VENTA_BODEGA_JH = 10000;
    const MS_72_HORAS = 72 * 60 * 60 * 1000;
    const MAX_IMAGENES_ADICIONALES = 2;
    const MAX_TAMANO_IMAGEN = 5 * 1024 * 1024;
    const correoAutorizado = "hurtado03444@gmail.com";

    const PROVEEDORES_BASE = [
        "Bodega JH",
        "Bodega Estancia",
        "Variedades Castaño",
        "Kingko Cortinas"
    ];

    const ESTADOS_VALIDOS_DB = [
        "pendiente",
        "confirmado",
        "preparando",
        "despachado",
        "entregado",
        "cancelado"
    ];

    const ETIQUETAS_ESTADO = {
        pendiente: "Pendiente",
        confirmado: "Confirmado",
        preparando: "Preparando",
        despachado: "Despachado",
        entregado: "Entregado",
        cancelado: "Cancelado"
    };

    // ======================================
    // VERIFICAR ELEMENTOS Y CONEXIÓN
    // ======================================

    if (!db) {
        if (lista) {
            lista.innerHTML = "<p class=\"mensaje-admin\">No se pudo conectar con Supabase.</p>";
        }
        console.error("No existe skenziAdminDB.");
        return;
    }

    if (!lista || !formulario || !modal) {
        console.error("Faltan elementos del panel administrativo.");
        return;
    }

    // ======================================
    // VERIFICAR SESIÓN
    // ======================================

    const { data: sesionData, error: sesionError } =
        await db.auth.getSession();

    const usuario = sesionData?.session?.user;

    if (sesionError || !usuario) {
        window.location.href = "login-admin.html";
        return;
    }

    if (usuario.email?.toLowerCase() !== correoAutorizado) {
        await db.auth.signOut();
        window.location.href = "login-admin.html";
        return;
    }

    const correoAdminEl = document.getElementById("correo-admin");
    if (correoAdminEl) {
        correoAdminEl.textContent = usuario.email;
    }

    document.getElementById("cerrar-sesion")
        ?.addEventListener("click", async () => {
            await db.auth.signOut();
            window.location.href = "login-admin.html";
        });

    // ======================================
    // UTILIDADES
    // ======================================

    function escapar(texto) {
        return String(texto ?? "").replace(/[&<>"']/g, caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[caracter]);
    }

    function formatearPrecio(valor) {
        const num = Number(valor) || 0;
        return new Intl.NumberFormat("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0
        }).format(num);
    }

    function normalizarEstadoDB(estado) {
        const val = String(estado || "").trim().toLowerCase();
        if (ESTADOS_VALIDOS_DB.includes(val)) return val;
        if (val === "por confirmar") return "pendiente";
        if (val === "empacado") return "preparando";
        if (val === "enviado") return "despachado";
        return "pendiente";
    }

    function formatearEstadoUI(estado) {
        const norm = normalizarEstadoDB(estado);
        return ETIQUETAS_ESTADO[norm] || "Pendiente";
    }

    function normalizarMetodoPagoDB(metodo) {
        const val = String(metodo || "").trim().toLowerCase();
        if (["efetivo", "efectivo"].includes(val)) return "efectivo";
        if (val.includes("nequi")) return "nequi";
        if (val.includes("transfer")) return "transferencia";
        if (val.includes("contra")) return "contra_entrega";
        return "otro";
    }

    function formatearMetodoPagoLegible(metodo) {
        const val = String(metodo || "").trim().toLowerCase();
        const mapa = {
            contra_entrega: "Contraentrega",
            contraentrega: "Contraentrega",
            nequi: "Nequi",
            transferencia: "Transferencia",
            efectivo: "Efectivo",
            efetivo: "Efectivo",
            otro: "Otro"
        };
        return mapa[val] || (metodo ? String(metodo) : "Contraentrega");
    }

    function esUuidValido(valor) {
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(valor || ""));
    }

    // ======================================
    // PROVEEDORES Y COMISIONES BODEGA JH
    // ======================================

    function prepararSelectorProveedores(valorActual = "") {
        const selectProv = document.getElementById("producto-proveedor");
        if (!selectProv) return;

        const actualLimpio = String(valorActual || "").trim();
        const existentes = new Set(
            Array.from(selectProv.options).map(opt => String(opt.value || "").trim())
        );

        const candidatos = [...PROVEEDORES_BASE];
        if (actualLimpio) candidatos.push(actualLimpio);

        candidatos.forEach(nombreProv => {
            const limpio = String(nombreProv || "").trim();
            if (!limpio || existentes.has(limpio)) return;
            const opcion = document.createElement("option");
            opcion.value = limpio;
            opcion.textContent = limpio;
            selectProv.appendChild(opcion);
            existentes.add(limpio);
        });

        if (actualLimpio) {
            selectProv.value = actualLimpio;
        }
    }

    function obtenerProveedorDeItem(item) {
        if (!item) return "";
        if (item.proveedor) return String(item.proveedor).trim();
        const prod = productos.find(
            p => String(p.id) === String(item.producto_id)
                || String(p.nombre || "").trim().toLowerCase() === String(item.nombre || "").trim().toLowerCase()
        );
        return String(prod?.proveedor || "").trim();
    }

    function esPedidoBodegaJH(pedido) {
        if (!pedido) return false;
        const provDirecto = String(pedido.proveedor || "").toLowerCase();
        if (provDirecto.includes("bodega jh")) return true;

        const items = Array.isArray(pedido.items) ? pedido.items : [];
        if (items.some(it => obtenerProveedorDeItem(it).toLowerCase().includes("bodega jh"))) {
            return true;
        }

        const texto = JSON.stringify(pedido).toLowerCase();
        return texto.includes("bodega jh");
    }

    function leerCobrosPagadosJH() {
        try {
            const raw = localStorage.getItem(STORAGE_COBROS_JH_PAGADOS);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr.map(String) : [];
        } catch (_) {
            return [];
        }
    }

    function guardarCobrosPagadosJH(ids) {
        try {
            localStorage.setItem(STORAGE_COBROS_JH_PAGADOS, JSON.stringify([...new Set(ids.map(String))]));
        } catch (_) {}
    }

    function estaEnPeriodoJH(fechaStr, periodo = "semana") {
        const fecha = new Date(fechaStr || 0);
        if (isNaN(fecha.getTime())) return false;
        const ahora = new Date();

        if (periodo === "mes") {
            return fecha.getFullYear() === ahora.getFullYear() && fecha.getMonth() === ahora.getMonth();
        }

        const hace7Dias = ahora.getTime() - (7 * 24 * 60 * 60 * 1000);
        return fecha.getTime() >= hace7Dias;
    }

    function obtenerResumenCobrosJH(periodo = "semana") {
        const pagadosSet = new Set(leerCobrosPagadosJH());
        const validos = pedidos.filter(p => normalizarEstadoDB(p.estado) !== "cancelado");

        const filas = validos
            .filter(p => esPedidoBodegaJH(p) && estaEnPeriodoJH(p.creado_en, periodo))
            .map(p => {
                const idCobro = String(p.id || p.codigo);
                const pagado = pagadosSet.has(idCobro);
                return {
                    id: idCobro,
                    codigo: p.codigo || p.id,
                    fecha: p.creado_en,
                    comision: COMISION_VENTA_BODEGA_JH,
                    pagado
                };
            });

        const pendientes = filas.filter(f => !f.pagado);
        const pagados = filas.filter(f => f.pagado);

        return {
            periodo,
            filas,
            pendientes,
            pagados,
            totalPendiente: pendientes.length * COMISION_VENTA_BODEGA_JH,
            totalPagado: pagados.length * COMISION_VENTA_BODEGA_JH
        };
    }

    function confirmarCobrosPeriodoJH(periodo = "semana") {
        const resumen = obtenerResumenCobrosJH(periodo);
        if (!resumen.pendientes.length) return resumen;
        const actual = leerCobrosPagadosJH();
        guardarCobrosPagadosJH([...actual, ...resumen.pendientes.map(f => f.id)]);
        return obtenerResumenCobrosJH(periodo);
    }

    function construirTextoReciboJH(periodo = "semana") {
        const resumen = obtenerResumenCobrosJH(periodo);
        const etiquetaPeriodo = periodo === "mes" ? "MES ACTUAL" : "ÚLTIMA SEMANA";

        const detalle = resumen.filas.length
            ? resumen.filas.map(f =>
                `- Venta #${f.codigo}: ${formatearPrecio(f.comision)} [${f.pagado ? "PAGADA / INACTIVA" : "PENDIENTE"}]`
            ).join("\n")
            : "- Sin ventas de Bodega JH en este período.";

        return [
            "SKENZI HOME — RECIBO DE COMISIONES BODEGA JH",
            `Período: ${etiquetaPeriodo}`,
            `Comisión por venta: ${formatearPrecio(COMISION_VENTA_BODEGA_JH)}`,
            detalle,
            `Pendiente por cobrar: ${formatearPrecio(resumen.totalPendiente)} (${resumen.pendientes.length} venta(s))`,
            `Ya canceladas / inactivas: ${formatearPrecio(resumen.totalPagado)} (${resumen.pagados.length} venta(s))`
        ].join("\n");
    }

    function renderizarBloqueComisionesJH() {
        const vistaVentas = document.getElementById("vista-ventas");
        if (!vistaVentas) return;

        let bloque = document.getElementById("bloque-comisiones-bodega-jh");
        if (!bloque) {
            bloque = document.createElement("section");
            bloque.id = "bloque-comisiones-bodega-jh";
            bloque.className = "panel-caja";
            bloque.style.marginTop = "18px";
            bloque.style.padding = "16px";
            bloque.style.borderRadius = "10px";
            bloque.style.border = "1px solid rgba(0,0,0,0.12)";
            vistaVentas.appendChild(bloque);
        }

        const resumen = obtenerResumenCobrosJH(periodoReciboJH);

        bloque.innerHTML = `
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
                <div>
                    <h3 style="margin:0;">Comisiones Bodega JH (Solo ganancia por venta)</h3>
                    <small style="opacity:0.8;">Excluidas de las ventas generales · ${formatearPrecio(COMISION_VENTA_BODEGA_JH)} por venta</small>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                    <select id="select-periodo-jh" style="padding:6px 10px;">
                        <option value="semana" ${periodoReciboJH === "semana" ? "selected" : ""}>Esta semana</option>
                        <option value="mes" ${periodoReciboJH === "mes" ? "selected" : ""}>Este mes</option>
                    </select>
                    <button type="button" id="btn-confirmar-cobros-jh" class="boton-editar-producto">
                        Confirmar cobros (${resumen.pendientes.length})
                    </button>
                    <button type="button" id="btn-recibo-jh-modal" class="boton-imprimir-etiqueta">
                        Recibo JH
                    </button>
                </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:20px;margin-bottom:12px;">
                <div>
                    <small>Pendiente por cobrar:</small>
                    <div><strong>${formatearPrecio(resumen.totalPendiente)}</strong> (${resumen.pendientes.length} venta(s))</div>
                </div>
                <div>
                    <small>Canceladas / Inactivas:</small>
                    <div><strong>${formatearPrecio(resumen.totalPagado)}</strong> (${resumen.pagados.length} venta(s))</div>
                </div>
            </div>

            ${resumen.filas.length ? `
                <ul style="padding-left:18px;margin:0;">
                    ${resumen.filas.map(f => `
                        <li style="${f.pagado ? "opacity:0.55;text-decoration:line-through;" : ""}">
                            Venta #${escapar(f.codigo)} — ${formatearPrecio(f.comision)}
                            <strong>(${f.pagado ? "Pagada / Inactiva" : "Pendiente"})</strong>
                        </li>
                    `).join("")}
                </ul>
            ` : `<p style="margin:0;opacity:0.75;">No hay ventas de Bodega JH en este período.</p>`}
        `;

        document.getElementById("select-periodo-jh")?.addEventListener("change", e => {
            periodoReciboJH = e.target.value === "mes" ? "mes" : "semana";
            renderizarBloqueComisionesJH();
        });

        document.getElementById("btn-confirmar-cobros-jh")?.addEventListener("click", () => {
            const actual = obtenerResumenCobrosJH(periodoReciboJH);
            if (!actual.pendientes.length) {
                alert("No hay cobros pendientes para confirmar en este período.");
                return;
            }
            const ok = window.confirm(
                `¿Confirmar como pagados ${actual.pendientes.length} cobro(s) de Bodega JH por ${formatearPrecio(actual.totalPendiente)}? Quedarán marcados como inactivos.`
            );
            if (!ok) return;
            confirmarCobrosPeriodoJH(periodoReciboJH);
            renderizarBloqueComisionesJH();
            alert("Cobros confirmados y marcados como inactivos.");
        });

        document.getElementById("btn-recibo-jh-modal")?.addEventListener("click", () => {
            if (!modalDocumento || !contenidoDocumento) return;
            textoDocumentoActual = construirTextoReciboJH(periodoReciboJH);
            tituloDocumentoActual = "Recibo Comisiones Bodega JH";
            if (etiquetaDocumento) etiquetaDocumento.textContent = "RECIBO COMISIONES JH";
            if (tituloDocumento) tituloDocumento.textContent = periodoReciboJH === "mes" ? "Mes actual" : "Última semana";
            contenidoDocumento.innerHTML = `<pre style="white-space:pre-wrap;font-family:inherit;margin:0;">${escapar(textoDocumentoActual)}</pre>`;
            modalDocumento.hidden = false;
        });
    }

    prepararSelectorProveedores("");

    function generarHuellaCliente(cliente, telefono) {
        const telLimpio = String(telefono || "").replace(/\D+/g, "");
        const base = telLimpio.length >= 7
            ? `tel:${telLimpio.slice(-10)}`
            : `nom:${String(cliente || "")
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, " ")
                .trim()}`;

        if (!base || base === "tel:" || base === "nom:") return "";

        let hash = 0x811c9dc5;
        for (let i = 0; i < base.length; i++) {
            hash ^= base.charCodeAt(i);
            hash = Math.imul(hash, 0x01000193);
        }
        return "cf_" + (hash >>> 0).toString(16).padStart(8, "0");
    }

    function obtenerInfoClienteFiel(pedidoActual) {
        if (!pedidoActual) return { esFiel: false, totalCompras: 0, etiqueta: "" };

        const huellaActual = pedidoActual.huella_cliente
            || generarHuellaCliente(pedidoActual.cliente, pedidoActual.telefono);

        if (!huellaActual) return { esFiel: false, totalCompras: 0, etiqueta: "" };

        const comprasValidas = pedidos.filter(p => {
            if (normalizarEstadoDB(p.estado) === "cancelado") return false;
            const h = p.huella_cliente || generarHuellaCliente(p.cliente, p.telefono);
            return h && h === huellaActual;
        });

        const totalCompras = comprasValidas.length;
        if (totalCompras >= 2) {
            return {
                esFiel: true,
                totalCompras,
                etiqueta: `Cliente fiel (${totalCompras} compras)`
            };
        }

        return { esFiel: false, totalCompras, etiqueta: "" };
    }

    // ======================================
    // NAVEGACIÓN ENTRE VISTAS / PESTAÑAS
    // ======================================

    async function cambiarVista(idVista) {
        tabs.forEach(tab => {
            const activa = tab.dataset.vista === idVista;
            tab.classList.toggle("activa", activa);
        });

        vistas.forEach(vista => {
            const esActiva = vista.id === idVista;
            vista.hidden = !esActiva;
            vista.classList.toggle("activa", esActiva);
        });

        if (idVista === "vista-pedidos") {
            poblarSelectProductosPedido();
            await sincronizarPedidosYNotificaciones();
            purgarDatosClientesAntiguos(false);
            mostrarNotificacionesTienda();
            mostrarPedidos();
        } else if (idVista === "vista-ventas") {
            await sincronizarPedidosYNotificaciones();
            actualizarMetricasYRanking();
        }
    }

    tabs.forEach(tab => {
        tab.addEventListener("click", () => {
            if (tab.dataset.vista) {
                cambiarVista(tab.dataset.vista);
            }
        });
    });

    // ======================================
    // LECTOR DE CÓDIGOS (PC FÍSICO + CELULAR + MANUAL)
    // ======================================

    const inputCodigoBarras = document.getElementById("producto-codigo");
    const btnCamaraCodigo = document.getElementById("btn-escanear-codigo-camara");
    const btnCerrarCamaraCodigo = document.getElementById("btn-cerrar-camara-producto");
    const contenedorCamaraCodigo = document.getElementById("contenedor-camara-producto");
    const estadoLectorCodigo = document.getElementById("estado-lector-codigo");

    let escannerCamara = null;
    let camaraEncendida = false;
    let ultimoCodigoEscaneado = "";
    let tiempoUltimoEscaneo = 0;
    let bufferTecladoLector = "";
    let timerTecladoLector = null;

    function actualizarEstadoLector(texto) {
        if (estadoLectorCodigo) {
            estadoLectorCodigo.textContent = texto;
        }
    }

    function emitirBipLector() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.07);
        } catch (_) {}
    }

    function cargarProductoEnFormulario(prod, sumarStock = false) {
        if (!prod) return;
        productoEnEdicion = prod;

        document.getElementById("producto-nombre").value = prod.nombre || "";
        document.getElementById("producto-descripcion").value = prod.descripcion || "";
        document.getElementById("producto-categoria").value = prod.categoria_id || "";
        prepararSelectorProveedores(prod.proveedor || "");
        document.getElementById("producto-costo").value = prod.costo_compra ?? 0;
        document.getElementById("producto-precio").value = prod.precio_venta ?? 0;
        if (typeof actualizarIndicadorMargenProducto === "function") {
            actualizarIndicadorMargenProducto();
        }

        const stockActual = Number(prod.existencias) || 0;
        document.getElementById("producto-stock").value = sumarStock
            ? stockActual + 1
            : stockActual;
        document.getElementById("producto-stock-minimo").value = prod.stock_minimo ?? 2;
        if (inputCodigoBarras) {
            inputCodigoBarras.value = prod.codigo_barras || "";
        }

        document.getElementById("producto-activo").checked = !!prod.activo;
        const prodPublicado = document.getElementById("producto-publicado");
        if (prodPublicado) prodPublicado.checked = !!prod.activo;
        if (productoDestacado) productoDestacado.checked = !!prod.es_destacado;
        if (productoNovedad) productoNovedad.checked = !!prod.es_novedad;

        vistaPrincipal.innerHTML = prod.imagen_url
            ? `<img src="${escapar(prod.imagen_url)}" style="max-width:150px;max-height:150px;object-fit:contain">`
            : "";

        const adicionales = Array.isArray(prod.imagenes_adicionales)
            ? prod.imagenes_adicionales
            : [];
        vistaAdicionales.innerHTML = adicionales.map(url =>
            `<img src="${escapar(url)}" style="max-width:120px;max-height:120px;object-fit:contain">`
        ).join("");

        botonGuardar.textContent = "ACTUALIZAR PRODUCTO";
    }

    function aplicarCodigoAlFormulario(codigoCrudo) {
        const codigo = String(codigoCrudo || "").trim();
        if (!codigo || !inputCodigoBarras) return;

        const ahora = Date.now();
        if (codigo === ultimoCodigoEscaneado && ahora - tiempoUltimoEscaneo < 800) {
            return;
        }
        ultimoCodigoEscaneado = codigo;
        tiempoUltimoEscaneo = ahora;

        inputCodigoBarras.value = codigo;
        emitirBipLector();

        const existente = productos.find(
            p => String(p.codigo_barras || "").trim() === codigo
        );

        if (existente) {
            cargarProductoEnFormulario(existente, true);
            actualizarEstadoLector(
                `Encontrado: "${existente.nombre}". Stock actualizado a ${Number(existente.existencias) + 1} (revisa y guarda).`
            );
        } else {
            actualizarEstadoLector(`Código ${codigo} listo. Completa el producto y guarda.`);
            const inputNombre = document.getElementById("producto-nombre");
            if (inputNombre && !inputNombre.value.trim()) {
                inputNombre.focus();
            }
        }
    }

    inputCodigoBarras?.addEventListener("keydown", evento => {
        if (evento.key === "Enter") {
            evento.preventDefault();
            aplicarCodigoAlFormulario(inputCodigoBarras.value);
        }
    });

    document.addEventListener("keydown", evento => {
        if (!modal || modal.hidden) return;
        const activo = document.activeElement;
        if (activo === inputCodigoBarras) return;

        const etiquetaActiva = activo?.tagName || "";
        if (["INPUT", "TEXTAREA", "SELECT"].includes(etiquetaActiva)) return;

        if (evento.key === "Enter" && bufferTecladoLector.length >= 3) {
            evento.preventDefault();
            aplicarCodigoAlFormulario(bufferTecladoLector);
            bufferTecladoLector = "";
            return;
        }

        if (evento.key.length === 1) {
            bufferTecladoLector += evento.key;
            clearTimeout(timerTecladoLector);
            timerTecladoLector = setTimeout(() => {
                bufferTecladoLector = "";
            }, 80);
        }
    });

    async function iniciarCamaraCodigo() {
        if (!contenedorCamaraCodigo || camaraEncendida) return;
        if (typeof Html5Qrcode === "undefined") {
            actualizarEstadoLector("Lector de cámara no disponible. Escribe el código manual.");
            return;
        }

        contenedorCamaraCodigo.hidden = false;
        actualizarEstadoLector("Abriendo cámara...");

        try {
            escannerCamara = new Html5Qrcode("lector-camara-producto");
            await escannerCamara.start(
                { facingMode: "environment" },
                {
                    fps: 12,
                    qrbox: { width: 250, height: 120 },
                    aspectRatio: 1.5
                },
                async textoDecodificado => {
                    aplicarCodigoAlFormulario(textoDecodificado);
                    await detenerCamaraCodigo();
                },
                () => {}
            );
            camaraEncendida = true;
            actualizarEstadoLector("Apunta al código de barras...");
        } catch (err) {
            console.error("Error iniciando cámara:", err);
            contenedorCamaraCodigo.hidden = true;
            actualizarEstadoLector("Sin permiso de cámara. Usa lector físico o escritura manual.");
        }
    }

    async function detenerCamaraCodigo() {
        if (escannerCamara && camaraEncendida) {
            try {
                await escannerCamara.stop();
                escannerCamara.clear();
            } catch (err) {
                console.warn("Error deteniendo cámara:", err);
            }
        }
        camaraEncendida = false;
        if (contenedorCamaraCodigo) {
            contenedorCamaraCodigo.hidden = true;
        }
    }

    btnCamaraCodigo?.addEventListener("click", () => {
        if (camaraEncendida) {
            detenerCamaraCodigo();
        } else {
            iniciarCamaraCodigo();
        }
    });

    btnCerrarCamaraCodigo?.addEventListener("click", detenerCamaraCodigo);
    botonCerrar?.addEventListener("click", detenerCamaraCodigo);
    botonCancelar?.addEventListener("click", detenerCamaraCodigo);

    // ======================================
    // CARGAR CATEGORÍAS REALES
    // ======================================

    async function cargarCategorias() {
        const { data, error } = await db
            .from("categorias")
            .select("id, nombre, activa")
            .eq("activa", true)
            .order("nombre");

        if (error) throw error;

        categorias = data || [];

        const selectCategoria =
            document.getElementById("producto-categoria");

        if (selectCategoria) {
            selectCategoria.innerHTML = `
                <option value="">Seleccionar categoría</option>
                ${categorias.map(categoria => `
                    <option value="${escapar(categoria.id)}">
                        ${escapar(categoria.nombre)}
                    </option>
                `).join("")}
            `;
        }

        if (filtro) {
            filtro.innerHTML = `
                <option value="">Todas las categorías</option>
                ${categorias.map(categoria => `
                    <option value="${escapar(categoria.id)}">
                        ${escapar(categoria.nombre)}
                    </option>
                `).join("")}
            `;
        }
    }

    // ======================================
    // CARGAR INVENTARIO
    // ======================================

    async function cargarProductos() {
        lista.innerHTML = `
            <p class="mensaje-admin">Cargando inventario...</p>
        `;

        try {
            const { data, error } = await db
                .from("productos")
                .select(`
                    id,
                    codigo_barras,
                    sku,
                    nombre,
                    descripcion,
                    categoria_id,
                    costo_compra,
                    precio_venta,
                    existencias,
                    stock_minimo,
                    proveedor,
                    imagen_url,
                    imagenes_adicionales,
                    es_novedad,
                    es_destacado,
                    en_oferta,
                    activo,
                    creado_en
                `)
                .order("creado_en", { ascending: false });

            if (error) throw error;

            productos = (data || []).map(producto => {
                const categoria = categorias.find(
                    item => item.id === producto.categoria_id
                );

                return {
                    ...producto,
                    categoria_nombre: categoria
                        ? categoria.nombre
                        : "Sin categoría"
                };
            });

            window.SK_ADMIN_PRODUCTOS = productos;

            actualizarResumen();
            mostrarProductos();
            poblarSelectProductosPedido();
            actualizarMetricasYRanking();

        } catch (error) {
            console.error("Error cargando inventario:", error);

            lista.innerHTML = `
                <p class="mensaje-admin">
                    No fue posible cargar los productos:
                    ${escapar(error.message)}
                </p>
            `;
        }
    }

    // ======================================
    // RESUMEN DEL INVENTARIO
    // ======================================

    function actualizarResumen() {
        const totalEl = document.getElementById("total-productos");
        const pubEl = document.getElementById("productos-publicados");
        const agoEl = document.getElementById("productos-agotados");

        if (totalEl) totalEl.textContent = productos.length;
        if (pubEl) pubEl.textContent = productos.filter(p => p.activo === true).length;
        if (agoEl) agoEl.textContent = productos.filter(p => Number(p.existencias) <= 0).length;
    }

    // ======================================
    // MOSTRAR PRODUCTOS
    // ======================================

    function mostrarProductos() {
        const texto = buscar?.value.trim().toLowerCase() || "";
        const categoriaId = filtro?.value || "";

        const filtrados = productos.filter(p => {
            const coincideNombre =
                (p.nombre || "").toLowerCase().includes(texto);

            const coincideCodigo =
                (p.codigo_barras || "").toLowerCase().includes(texto);

            const coincideCategoria =
                !categoriaId || p.categoria_id === categoriaId;

            return (coincideNombre || coincideCodigo) && coincideCategoria;
        });

        if (!filtrados.length) {
            lista.innerHTML = `
                <p class="mensaje-admin">
                    No se encontraron productos.
                </p>
            `;
            return;
        }

        lista.innerHTML = filtrados.map(p => {
            const imagenes = [
                p.imagen_url,
                ...(Array.isArray(p.imagenes_adicionales)
                    ? p.imagenes_adicionales
                    : [])
            ].filter(Boolean);

            return `
                <article class="producto-admin-card">

                    <div class="producto-admin-info">

                        ${p.imagen_url ? `
                            <img
                                src="${escapar(p.imagen_url)}"
                                alt="${escapar(p.nombre)}"
                                class="producto-admin-imagen"
                            >
                        ` : ""}

                        <div>

                            <h3>${escapar(p.nombre)}</h3>

                            <p>
                                ${escapar(p.categoria_nombre)}
                            </p>

                            <strong>
                                ${formatearPrecio(p.precio_venta)}
                            </strong>

                            <p>
                                Stock: ${Number(p.existencias) || 0}
                            </p>

                            <small>
                                ${p.activo ? "Activo" : "Inactivo"}
                                · ${imagenes.length} fotografía(s)
                            </small>

                        </div>

                    </div>

                    <button
                        type="button"
                        class="boton-imprimir-etiqueta"
                        data-id="${escapar(p.id)}"
                    >
                        Imprimir etiqueta
                    </button>

                    <div class="acciones-producto-admin">

                        <button
                            type="button"
                            class="boton-editar-producto"
                            data-id="${escapar(p.id)}">
                            Editar producto
                        </button>

                        <button
                            type="button"
                            class="boton-eliminar-producto"
                            data-id="${escapar(p.id)}">
                            Eliminar
                        </button>

                    </div>

                </article>
            `;
        }).join("");

        lista.querySelectorAll(".boton-imprimir-etiqueta")
            .forEach(boton => {
                boton.addEventListener("click", () => {
                    const producto = productos.find(
                        p => String(p.id) === String(boton.dataset.id)
                    );
                    if (producto) imprimirEtiqueta(producto);
                });
            });

        lista.querySelectorAll(".boton-editar-producto")
            .forEach(boton => {
                boton.addEventListener("click", () => {
                    const p = productos.find(
                        item => String(item.id) === String(boton.dataset.id)
                    );

                    if (!p) return;

                    formulario.reset();
                    imagenPrincipal.value = "";
                    imagenesAdicionales.value = "";
                    cargarProductoEnFormulario(p, false);
                    actualizarEstadoLector("Listo para lector físico (PC), cámara (celular) o escritura manual.");
                    mensaje.textContent = "";
                    modal.hidden = false;
                });
            });

        lista.querySelectorAll(".boton-eliminar-producto")
            .forEach(boton => {
                boton.addEventListener("click", async () => {
                    const p = productos.find(
                        item => String(item.id) === String(boton.dataset.id)
                    );

                    if (!p) return;

                    if (!confirm(`¿Deseas eliminar "${p.nombre}"?`)) return;

                    try {
                        boton.disabled = true;

                        const { error } = await db
                            .from("productos")
                            .delete()
                            .eq("id", p.id);

                        if (error) throw error;

                        alert("Producto eliminado correctamente.");
                        await cargarProductos();

                    } catch (error) {
                        console.error("Error eliminando:", error);
                        alert("No se pudo eliminar: " + error.message);
                        boton.disabled = false;
                    }
                });
            });
    }

    buscar?.addEventListener("input", mostrarProductos);
    filtro?.addEventListener("change", mostrarProductos);

    // ======================================
    // SUBIR IMÁGENES Y GUARDAR PRODUCTO
    // ======================================

    async function subirImagenProducto(archivo, prefijo = "prod") {
        if (!archivo) return null;

        if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) {
            throw new Error("Solo se permiten imágenes JPG, PNG o WEBP.");
        }

        if (archivo.size > MAX_TAMANO_IMAGEN) {
            throw new Error("Cada imagen debe pesar máximo 5 MB.");
        }

        const extension = (archivo.name.split(".").pop() || "jpg").toLowerCase();
        const ruta = `${prefijo}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

        const { error } = await db.storage
            .from(BUCKET)
            .upload(ruta, archivo, {
                cacheControl: "3600",
                upsert: false
            });

        if (error) throw error;

        const { data: urlData } = db.storage
            .from(BUCKET)
            .getPublicUrl(ruta);

        return urlData?.publicUrl || null;
    }

    imagenPrincipal?.addEventListener("change", () => {
        const archivo = imagenPrincipal.files?.[0];
        if (!archivo) {
            vistaPrincipal.innerHTML = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            vistaPrincipal.innerHTML = `<img src="${reader.result}" style="max-width:150px;max-height:150px;object-fit:contain">`;
        };
        reader.readAsDataURL(archivo);
    });

    imagenesAdicionales?.addEventListener("change", () => {
        const archivos = Array.from(imagenesAdicionales.files || []).slice(0, MAX_IMAGENES_ADICIONALES);
        vistaAdicionales.innerHTML = "";
        archivos.forEach(archivo => {
            const reader = new FileReader();
            reader.onload = () => {
                vistaAdicionales.innerHTML += `<img src="${reader.result}" style="max-width:120px;max-height:120px;object-fit:contain">`;
            };
            reader.readAsDataURL(archivo);
        });
    });

    botonNuevo?.addEventListener("click", () => {
        productoEnEdicion = null;
        formulario.reset();
        prepararSelectorProveedores("");
        vistaPrincipal.innerHTML = "";
        vistaAdicionales.innerHTML = "";
        actualizarEstadoLector("Listo para lector físico (PC), cámara (celular) o escritura manual.");
        mensaje.textContent = "";
        botonGuardar.textContent = "GUARDAR PRODUCTO";
        modal.hidden = false;
    });

    botonCerrar?.addEventListener("click", () => {
        modal.hidden = true;
    });

    botonCancelar?.addEventListener("click", () => {
        modal.hidden = true;
    });

    formulario.addEventListener("submit", async evento => {
        evento.preventDefault();

        try {
            botonGuardar.disabled = true;
            mensaje.textContent = "Guardando producto...";

            const nombre = document.getElementById("producto-nombre").value.trim();
            const categoriaId = document.getElementById("producto-categoria").value;
            const proveedorIngresado = document.getElementById("producto-proveedor").value.trim();
            const proveedor = proveedorIngresado || String(productoEnEdicion?.proveedor || "").trim();
            const descripcion = document.getElementById("producto-descripcion").value.trim();
            const costoCompra = Number(document.getElementById("producto-costo").value) || 0;
            const precioVenta = Number(document.getElementById("producto-precio").value) || 0;
            const existencias = Math.max(0, Math.floor(Number(document.getElementById("producto-stock").value) || 0));
            const stockMinimo = Math.max(0, Math.floor(Number(document.getElementById("producto-stock-minimo").value) || 0));
            const codigoBarras = document.getElementById("producto-codigo").value.trim() || null;
            const activo = document.getElementById("producto-activo").checked;
            const esDestacado = !!productoDestacado?.checked;
            const esNovedad = !!productoNovedad?.checked;

            if (!nombre || !categoriaId || !proveedor) {
                throw new Error("Completa los campos obligatorios.");
            }

            let urlPrincipal = productoEnEdicion?.imagen_url || null;
            const archivoPrincipal = imagenPrincipal?.files?.[0];
            if (archivoPrincipal) {
                urlPrincipal = await subirImagenProducto(archivoPrincipal, "principal");
            }

            let urlsAdicionales = Array.isArray(productoEnEdicion?.imagenes_adicionales)
                ? [...productoEnEdicion.imagenes_adicionales]
                : [];

            const archivosExtra = Array.from(imagenesAdicionales?.files || []).slice(0, MAX_IMAGENES_ADICIONALES);
            if (archivosExtra.length) {
                const subidasExtra = [];
                for (const file of archivosExtra) {
                    const urlExtra = await subirImagenProducto(file, "galeria");
                    if (urlExtra) subidasExtra.push(urlExtra);
                }
                urlsAdicionales = subidasExtra;
            }

            const payload = {
                nombre,
                categoria_id: categoriaId,
                proveedor,
                descripcion: descripcion || null,
                costo_compra: costoCompra,
                precio_venta: precioVenta,
                existencias,
                stock_minimo: stockMinimo,
                codigo_barras: codigoBarras,
                imagen_url: urlPrincipal,
                imagenes_adicionales: urlsAdicionales,
                activo,
                es_destacado: esDestacado,
                es_novedad: esNovedad
            };

            if (productoEnEdicion?.id) {
                const { error } = await db
                    .from("productos")
                    .update(payload)
                    .eq("id", productoEnEdicion.id);
                if (error) throw error;
            } else {
                const { error } = await db
                    .from("productos")
                    .insert([payload]);
                if (error) throw error;
            }

            modal.hidden = true;
            alert("Producto guardado correctamente.");
            await cargarProductos();

        } catch (error) {
            console.error("Error guardando producto:", error);
            mensaje.textContent = "Error: " + (error.message || "No se pudo guardar.");
        } finally {
            botonGuardar.disabled = false;
        }
    });

    function imprimirEtiqueta(producto) {
        const codigo = producto.codigo_barras || producto.sku || producto.id || "SKENZI";
        const ventana = window.open("", "_blank", "width=420,height=320");
        if (!ventana) return;

        ventana.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Etiqueta - ${escapar(producto.nombre)}</title>
                <style>
                    body { font-family: Arial, sans-serif; text-align: center; padding: 14px; }
                    .etiqueta { border: 1px dashed #333; padding: 12px; max-width: 300px; margin: 0 auto; }
                    h3 { margin: 4px 0; font-size: 15px; }
                    p { margin: 4px 0; font-size: 16px; font-weight: bold; }
                </style>
            </head>
            <body>
                <div class="etiqueta">
                    <small>SKENZI HOME</small>
                    <h3>${escapar(producto.nombre)}</h3>
                    <p>${formatearPrecio(producto.precio_venta)}</p>
                    <svg id="barcode"></svg>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
                <script>
                    JsBarcode("#barcode", "${escapar(codigo)}", {
                        format: "CODE128",
                        width: 1.6,
                        height: 45,
                        displayValue: true,
                        fontSize: 12
                    });
                    window.onload = () => { window.print(); };
                <\/script>
            </body>
            </html>
        `);
        ventana.document.close();
    }

    // ======================================
    // PEDIDOS, RÓTULOS, RECIBOS Y LIMPIEZA 72H
    // ======================================

    function esDatoClienteBorrado(valor) {
        const txt = String(valor || "").trim().toLowerCase();
        return !txt || txt === "—" || txt.startsWith("cliente #") || txt.includes("eliminad");
    }

    function leerPedidosLocales() {
        try {
            const raw = localStorage.getItem(STORAGE_PEDIDOS);
            const parsed = JSON.parse(raw || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.error("Error leyendo pedidos locales:", error);
            return [];
        }
    }

    function guardarPedidosLocales() {
        try {
            localStorage.setItem(STORAGE_PEDIDOS, JSON.stringify(pedidos));
        } catch (error) {
            console.warn("No se pudo guardar en localStorage:", error);
        }
    }

    function leerNotificacionesTiendaLocales() {
        try {
            const rawTienda = localStorage.getItem(STORAGE_PEDIDOS_TIENDA);
            const entrantes = JSON.parse(rawTienda || "[]");
            return Array.isArray(entrantes) ? entrantes : [];
        } catch (error) {
            console.warn("Error leyendo notificaciones locales de tienda:", error);
            return [];
        }
    }

    async function cargarPedidosDesdeSupabase() {
        try {
            const { data: ventasData, error: ventasError } = await db
                .from("ventas")
                .select("*")
                .order("fecha", { ascending: false })
                .limit(150);

            if (ventasError) throw ventasError;

            const listaVentas = Array.isArray(ventasData) ? ventasData : [];
            if (!listaVentas.length) return [];

            const ventaIds = listaVentas.map(v => v.id).filter(Boolean);
            let detallesPorVenta = new Map();

            if (ventaIds.length) {
                const { data: detallesData, error: detallesError } = await db
                    .from("detalles_venta")
                    .select("venta_id, producto_id, nombre_producto, cantidad, precio_unitario")
                    .in("venta_id", ventaIds);

                if (!detallesError && Array.isArray(detallesData)) {
                    detallesData.forEach(det => {
                        const key = String(det.venta_id);
                        if (!detallesPorVenta.has(key)) {
                            detallesPorVenta.set(key, []);
                        }
                        detallesPorVenta.get(key).push({
                            producto_id: det.producto_id,
                            nombre: det.nombre_producto || "Producto Skenzi Home",
                            cantidad: Number(det.cantidad) || 1,
                            precio: Number(det.precio_unitario) || 0
                        });
                    });
                }
            }

            return listaVentas.map(v => {
                const items = detallesPorVenta.get(String(v.id)) || [];
                const subtotalProductos = items.reduce(
                    (acc, item) => acc + ((Number(item.cantidad) || 1) * (Number(item.precio) || 0)),
                    0
                );
                const domicilio = Number(v.costo_envio ?? v.domicilio ?? 0) || 0;
                const subtotal = Number(v.subtotal) > 0 ? Number(v.subtotal) : subtotalProductos;
                const total = Number(v.total) > 0 ? Number(v.total) : (subtotal + domicilio);

                const codigo = v.numero_venta != null
                    ? String(v.numero_venta)
                    : String(v.codigo || v.id || "").slice(0, 8);

                const fechaCreacion = v.fecha || v.creado_en || v.created_at || new Date().toISOString();
                const clienteRaw = v.cliente_nombre || v.cliente || v.nombre_cliente || "";
                const dirRaw = v.cliente_direccion || v.direccion || "—";
                const yaBorrado = esDatoClienteBorrado(clienteRaw) || esDatoClienteBorrado(dirRaw);

                return {
                    id: String(v.id || codigo),
                    codigo,
                    origen: v.canal === "tienda" || v.origen === "pagina" ? "pagina" : (v.origen || "supabase"),
                    estado: normalizarEstadoDB(v.estado_pedido ?? v.estado),
                    creado_en: fechaCreacion,
                    datos_limpiados: yaBorrado,
                    cliente: yaBorrado ? `Cliente #${codigo}` : clienteRaw,
                    telefono: yaBorrado ? "—" : (v.cliente_telefono || v.telefono || v.celular || "—"),
                    ciudad: v.ciudad || "Cali",
                    barrio: yaBorrado ? "" : (v.barrio || ""),
                    direccion: yaBorrado ? "—" : dirRaw,
                    nota: yaBorrado ? "" : (v.notas || v.observaciones || v.nota || ""),
                    metodo_pago: v.metodo_pago || "contra_entrega",
                    subtotal,
                    domicilio,
                    total,
                    items
                };
            });
        } catch (error) {
            console.warn("No se pudieron cargar pedidos desde Supabase:", error);
            return null;
        }
    }

    async function sincronizarPedidosYNotificaciones() {
        const remotos = await cargarPedidosDesdeSupabase();
        const locales = leerPedidosLocales();

        if (Array.isArray(remotos)) {
            const mapa = new Map();
            locales.forEach(p => {
                if (p && (p.id || p.codigo)) {
                    mapa.set(String(p.id || p.codigo), p);
                }
            });
            remotos.forEach(r => {
                const key = String(r.id || r.codigo);
                const localExistente = mapa.get(key);
                const limpiado = Boolean(localExistente?.datos_limpiados || r.datos_limpiados);
                const nombreLimpio = limpiado || esDatoClienteBorrado(r.cliente)
                    ? `Cliente #${r.codigo || r.id}`
                    : r.cliente;
                const dirLimpia = limpiado || esDatoClienteBorrado(r.direccion) ? "—" : r.direccion;

                mapa.set(key, {
                    ...(localExistente || {}),
                    ...r,
                    cliente: nombreLimpio,
                    telefono: limpiado ? "—" : r.telefono,
                    direccion: dirLimpia,
                    barrio: limpiado ? "" : r.barrio,
                    nota: limpiado ? "" : r.nota,
                    datos_limpiados: limpiado
                });
            });
            pedidos = Array.from(mapa.values()).sort(
                (a, b) => new Date(b.creado_en || 0) - new Date(a.creado_en || 0)
            );
            guardarPedidosLocales();
        } else {
            pedidos = locales;
        }

        notificacionesTienda = leerNotificacionesTiendaLocales();
    }

    async function purgarDatosClientesAntiguos(mostrarAviso = false) {
        const limiteMs = typeof MS_72_HORAS === "number" ? MS_72_HORAS : (72 * 60 * 60 * 1000);
        const ahora = Date.now();
        let modificados = 0;

        for (let i = 0; i < pedidos.length; i++) {
            const p = pedidos[i];
            const creadoMs = new Date(p.creado_en || 0).getTime();
            if (!creadoMs || (ahora - creadoMs < limiteMs)) continue;

            const yaEstabaLimpio = p.datos_limpiados
                && esDatoClienteBorrado(p.cliente)
                && (p.telefono === "—" || !p.telefono)
                && esDatoClienteBorrado(p.direccion)
                && !p.nota;

            if (yaEstabaLimpio) continue;

            const nombreRespaldo = `Cliente #${p.codigo || p.id}`;
            modificados += 1;

            pedidos[i] = {
                ...p,
                cliente: nombreRespaldo,
                telefono: "—",
                direccion: "—",
                barrio: "",
                nota: "",
                datos_limpiados: true
            };

            if (esUuidValido(p.id)) {
                try {
                    await db
                        .from("ventas")
                        .update({
                            cliente_nombre: nombreRespaldo,
                            cliente_telefono: "—",
                            cliente_direccion: "—",
                            notas: null
                        })
                        .eq("id", p.id);
                } catch (err) {
                    console.warn("No se pudo limpiar datos en Supabase:", p.id, err);
                }
            }
        }

        if (modificados > 0) {
            guardarPedidosLocales();
        }

        if (mostrarAviso) {
            alert(
                modificados > 0
                    ? `Se limpiaron los datos personales de ${modificados} pedido(s) con más de 3 días (conservando su registro contable).`
                    : "No hay pedidos con más de 3 días pendientes de limpieza."
            );
        }
    }

    function poblarSelectProductosPedido() {
        const select = document.getElementById("pedido-producto");
        if (!select) return;

        select.innerHTML = `
            <option value="">Seleccionar producto del catálogo</option>
            ${productos.map(p => `
                <option value="${escapar(p.id)}">
                    ${escapar(p.nombre)} — ${formatearPrecio(p.precio_venta)} (Stock: ${Number(p.existencias) || 0})
                </option>
            `).join("")}
        `;
    }

    function mostrarNotificacionesTienda() {
        if (!listaNotificacionesTiendaEl) return;
        if (!notificacionesTienda.length) {
            listaNotificacionesTiendaEl.innerHTML = "";
            return;
        }
        listaNotificacionesTiendaEl.innerHTML = notificacionesTienda.map(n => `
            <div class="panel-caja" style="margin-bottom:10px;">
                <strong>Nuevo pedido desde la tienda:</strong> ${escapar(n.codigo || n.id || "")}
            </div>
        `).join("");
    }

    function mostrarPedidos() {
        if (!listaPedidosEl) return;

        const texto = buscarPedido?.value.trim().toLowerCase() || "";
        const estadoFiltro = filtroEstadoPedido?.value.trim().toLowerCase() || "";

        const filtrados = pedidos.filter(p => {
            const coincideTexto = !texto
                || String(p.codigo || "").toLowerCase().includes(texto)
                || String(p.cliente || "").toLowerCase().includes(texto)
                || String(p.telefono || "").toLowerCase().includes(texto);

            const estadoUI = formatearEstadoUI(p.estado).toLowerCase();
            const coincideEstado = !estadoFiltro
                || normalizarEstadoDB(p.estado) === normalizarEstadoDB(estadoFiltro)
                || estadoUI === estadoFiltro;

            return coincideTexto && coincideEstado;
        });

        if (!filtrados.length) {
            listaPedidosEl.innerHTML = `
                <p class="mensaje-admin">No hay pedidos que coincidan con el filtro.</p>
            `;
            return;
        }

        listaPedidosEl.innerHTML = filtrados.map(p => {
            const infoFiel = obtenerInfoClienteFiel(p);
            const resumenItems = Array.isArray(p.items) && p.items.length
                ? p.items.map(it => `${escapar(it.nombre)} (x${Number(it.cantidad) || 1})`).join(", ")
                : "Producto Skenzi Home";
            const domicilio = Number(p.domicilio) || 0;

            return `
                <article class="producto-admin-card">
                    <div class="producto-admin-info">
                        <div>
                            <h3>Pedido #${escapar(p.codigo || p.id)} · ${escapar(p.cliente)}</h3>
                            <p>${resumenItems}</p>
                            <strong>${formatearPrecio(p.total)}</strong>
                            ${domicilio > 0 ? `<small> (Domicilio: ${formatearPrecio(domicilio)})</small>` : ""}
                            <p>Tel: ${escapar(p.telefono)} · Ciudad: ${escapar(p.ciudad || "Cali")}</p>
                            <small>
                                Estado: <strong>${escapar(formatearEstadoUI(p.estado))}</strong>
                                · Pago: ${escapar(formatearMetodoPagoLegible(p.metodo_pago))}
                                ${infoFiel.esFiel ? ` · ⭐ ${escapar(infoFiel.etiqueta)}` : ""}
                            </small>
                        </div>
                    </div>
                    <div class="acciones-producto-admin">
                        <button type="button" class="boton-editar-producto btn-ver-rotulo" data-id="${escapar(p.id)}">
                            Rótulo
                        </button>
                        <button type="button" class="boton-imprimir-etiqueta btn-ver-recibo" data-id="${escapar(p.id)}">
                            Recibo
                        </button>
                        <button type="button" class="boton-eliminar-producto btn-eliminar-venta-completa" data-id="${escapar(p.id)}">
                            Eliminar venta
                        </button>
                    </div>
                </article>
            `;
        }).join("");

        listaPedidosEl.querySelectorAll(".btn-ver-rotulo").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(x => String(x.id) === String(btn.dataset.id));
                if (ped) abrirDocumentoPedido(ped, "rotulo");
            });
        });

        listaPedidosEl.querySelectorAll(".btn-ver-recibo").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(x => String(x.id) === String(btn.dataset.id));
                if (ped) abrirDocumentoPedido(ped, "recibo");
            });
        });

        listaPedidosEl.querySelectorAll(".btn-eliminar-venta-completa").forEach(btn => {
            btn.addEventListener("click", async e => {
                e.preventDefault();
                e.stopPropagation();

                const idBuscado = String(btn.dataset.id || "");
                const ped = pedidos.find(
                    x => String(x.id) === idBuscado || String(x.codigo) === idBuscado
                );
                if (!ped) return;

                const confirmar = window.confirm(
                    `¿Eliminar definitivamente la venta #${ped.codigo || ped.id}?\n\nSe quitará del historial y dejará de sumar en las ventas y en la planilla de domicilios.`
                );
                if (!confirmar) return;

                btn.disabled = true;
                const textoOriginal = btn.textContent;
                btn.textContent = "Eliminando...";

                try {
                    let ventaRemota = null;

                    if (esUuidValido(ped.id)) {
                        const { data, error } = await db
                            .from("ventas")
                            .select("id")
                            .eq("id", ped.id)
                            .maybeSingle();
                        if (error) throw error;
                        ventaRemota = data;
                    }

                    if (!ventaRemota && ped.codigo) {
                        const { data, error } = await db
                            .from("ventas")
                            .select("id")
                            .eq("numero_venta", String(ped.codigo))
                            .limit(1)
                            .maybeSingle();
                        if (error) throw error;
                        ventaRemota = data;
                    }

                    if (ventaRemota?.id) {
                        const { error: errorDetalles } = await db
                            .from("detalles_venta")
                            .delete()
                            .eq("venta_id", ventaRemota.id);
                        if (errorDetalles) throw errorDetalles;

                        const { data: ventaEliminada, error: errorVenta } = await db
                            .from("ventas")
                            .delete()
                            .eq("id", ventaRemota.id)
                            .select("id");
                        if (errorVenta) throw errorVenta;

                        if (!ventaEliminada || ventaEliminada.length === 0) {
                            throw new Error("Supabase no confirmó la eliminación de la venta.");
                        }
                    }

                    pedidos = pedidos.filter(
                        x => String(x.id) !== String(ped.id)
                            && String(x.codigo) !== String(ped.codigo)
                    );

                    guardarPedidosLocales();
                    mostrarPedidos();
                    actualizarMetricasYRanking();
                    alert(`La venta #${ped.codigo || ped.id} fue eliminada.`);
                } catch (err) {
                    console.error("Error al eliminar la venta:", err);
                    alert("No se pudo eliminar la venta.\n\n" + (err.message || "Revisa los permisos de Supabase."));
                    btn.disabled = false;
                    btn.textContent = textoOriginal || "Eliminar venta";
                }
            });
        });
    }

    function abrirDocumentoPedido(ped, tipo = "recibo") {
        if (!modalDocumento || !contenidoDocumento) return;

        const esRotulo = tipo === "rotulo";
        if (etiquetaDocumento) etiquetaDocumento.textContent = esRotulo ? "RÓTULO DE ENVÍO" : "RECIBO DE VENTA";
        if (tituloDocumento) tituloDocumento.textContent = `Pedido #${ped.codigo || ped.id}`;
        tituloDocumentoActual = tituloDocumento?.textContent || "Documento";

        const itemsTexto = Array.isArray(ped.items) && ped.items.length
            ? ped.items.map(it => `- ${it.nombre} x${it.cantidad || 1}: ${formatearPrecio((it.cantidad || 1) * (it.precio || 0))}`).join("\n")
            : `- Producto Skenzi Home: ${formatearPrecio(ped.total)}`;

        textoDocumentoActual = esRotulo
            ? [
                "SKENZI HOME — RÓTULO DE DESPACHO",
                `Pedido: #${ped.codigo || ped.id}`,
                `Destinatario: ${ped.cliente}`,
                `Teléfono: ${ped.telefono}`,
                `Ciudad: ${ped.ciudad || "Cali"}`,
                `Dirección: ${ped.direccion || "—"}`,
                ped.nota ? `Nota: ${ped.nota}` : ""
            ].filter(Boolean).join("\n")
            : [
                "SKENZI HOME — RECIBO",
                `Pedido: #${ped.codigo || ped.id}`,
                `Cliente: ${ped.cliente}`,
                `Pago: ${formatearMetodoPagoLegible(ped.metodo_pago)}`,
                itemsTexto,
                `Domicilio: ${formatearPrecio(Number(ped.domicilio) || 0)}`,
                `Total: ${formatearPrecio(ped.total)}`
            ].filter(Boolean).join("\n");

        contenidoDocumento.innerHTML = `<pre style="white-space:pre-wrap;font-family:inherit;margin:0;">${escapar(textoDocumentoActual)}</pre>`;
        modalDocumento.hidden = false;
    }

    btnCerrarDocumento?.addEventListener("click", () => {
        if (modalDocumento) modalDocumento.hidden = true;
    });

    btnCopiarDocumento?.addEventListener("click", async () => {
        if (!textoDocumentoActual) return;
        try {
            await navigator.clipboard.writeText(textoDocumentoActual);
            alert("Texto copiado.");
        } catch (_) {
            alert("No se pudo copiar automáticamente.");
        }
    });

    btnImprimirDocumento?.addEventListener("click", () => {
        window.print();
    });

    btnToggleNuevoPedido?.addEventListener("click", () => {
        if (formNuevoPedido) formNuevoPedido.hidden = !formNuevoPedido.hidden;
    });

    btnCancelarPedido?.addEventListener("click", () => {
        if (formNuevoPedido) {
            formNuevoPedido.reset();
            formNuevoPedido.hidden = true;
        }
    });

    btnImprimirFormularioPedido?.addEventListener("click", () => {
        window.print();
    });

    btnLimpiarExpirados?.addEventListener("click", async () => {
        await purgarDatosClientesAntiguos(true);
        mostrarPedidos();
    });

    buscarPedido?.addEventListener("input", mostrarPedidos);
    filtroEstadoPedido?.addEventListener("change", mostrarPedidos);

    formNuevoPedido?.addEventListener("submit", async evento => {
        evento.preventDefault();

        const cliente = document.getElementById("pedido-cliente")?.value.trim();
        const telefono = document.getElementById("pedido-telefono")?.value.trim();
        const ciudad = document.getElementById("pedido-ciudad")?.value.trim() || "Cali";
        const direccion = document.getElementById("pedido-direccion")?.value.trim();
        const productoId = document.getElementById("pedido-producto")?.value;
        const cantidad = Math.max(1, Math.floor(Number(document.getElementById("pedido-cantidad")?.value) || 1));
        const domicilio = Math.max(0, Number(document.getElementById("pedido-envio")?.value) || 0);
        const metodoPagoRaw = document.getElementById("pedido-pago")?.value || "Contraentrega";
        const nota = document.getElementById("pedido-nota")?.value.trim() || "";

        if (!cliente || !telefono || !direccion || !productoId) {
            alert("Completa los campos obligatorios del pedido.");
            return;
        }

        const prod = productos.find(p => String(p.id) === String(productoId));
        const precioUnitario = Number(prod?.precio_venta) || 0;
        const subtotal = precioUnitario * cantidad;
        const total = subtotal + domicilio;
        const codigo = `SK-${Date.now().toString().slice(-6)}`;

        const nuevoPedido = {
            id: codigo,
            codigo,
            origen: "admin",
            estado: "pendiente",
            creado_en: new Date().toISOString(),
            datos_limpiados: false,
            huella_cliente: generarHuellaCliente(cliente, telefono),
            cliente,
            telefono,
            ciudad,
            direccion,
            nota,
            metodo_pago: normalizarMetodoPagoDB(metodoPagoRaw),
            subtotal,
            domicilio,
            total,
            items: [
                {
                    producto_id: prod?.id || productoId,
                    nombre: prod?.nombre || "Producto Skenzi Home",
                    cantidad,
                    precio: precioUnitario
                }
            ]
        };

        try {
            const ventaPayload = {
                numero_venta: codigo,
                fecha: nuevoPedido.creado_en,
                canal: "admin",
                cliente_nombre: cliente,
                cliente_telefono: telefono,
                cliente_direccion: `${direccion} (${ciudad})`,
                notas: nota || null,
                metodo_pago: normalizarMetodoPagoDB(metodoPagoRaw),
                estado_pedido: "pendiente",
                subtotal,
                costo_envio: domicilio,
                total
            };

            const { data: ventaInsertada, error: ventaErr } = await db
                .from("ventas")
                .insert([ventaPayload])
                .select("id")
                .single();

            if (!ventaErr && ventaInsertada?.id && esUuidValido(prod?.id)) {
                await db.from("detalles_venta").insert([{
                    venta_id: ventaInsertada.id,
                    producto_id: prod.id,
                    nombre_producto: prod.nombre,
                    cantidad,
                    precio_unitario: precioUnitario
                }]);
                nuevoPedido.id = String(ventaInsertada.id);
            }
        } catch (err) {
            console.warn("Guardado local de respaldo por error en BD:", err);
        }

        pedidos.unshift(nuevoPedido);
        guardarPedidosLocales();
        formNuevoPedido.reset();
        formNuevoPedido.hidden = true;
        mostrarPedidos();
        actualizarMetricasYRanking();
        alert(`Pedido #${codigo} registrado.`);
    });

    // ======================================
    // VENTAS Y PLANILLA DE DOMICILIOS
    // ======================================

    function actualizarMetricasYRanking() {
        const ventasSemanaEl = document.getElementById("ventas-semana");
        const pedidosSemanaEl = document.getElementById("pedidos-semana");
        const ventasMesEl = document.getElementById("ventas-mes");
        const pedidosMesEl = document.getElementById("pedidos-mes");
        const ventasAnioEl = document.getElementById("ventas-anio");
        const pedidosAnioEl = document.getElementById("pedidos-anio");

        const domiciliosDiaEl = document.getElementById("domicilios-dia");
        const cantDomiciliosDiaEl = document.getElementById("cantidad-domicilios-dia");
        const domiciliosMesEl = document.getElementById("domicilios-mes");
        const cantDomiciliosMesEl = document.getElementById("cantidad-domicilios-mes");

        const estrellaNombreEl = document.getElementById("producto-estrella-nombre");
        const estrellaMetricasEl = document.getElementById("producto-estrella-metricas");
        const topMasVendidosEl = document.getElementById("top-mas-vendidos");
        const listaPorImpulsarEl = document.getElementById("lista-por-impulsar");

        const validos = pedidos.filter(p => normalizarEstadoDB(p.estado) !== "cancelado");
        const ahora = new Date();
        const hace7Dias = ahora.getTime() - (7 * 24 * 60 * 60 * 1000);
        const diaActual = ahora.getDate();
        const mesActual = ahora.getMonth();
        const anioActual = ahora.getFullYear();

        let sumSemana = 0, cntSemana = 0;
        let sumMes = 0, cntMes = 0;
        let sumAnio = 0, cntAnio = 0;
        let sumDomiciliosDia = 0, cntDomiciliosDia = 0;
        let sumDomiciliosMes = 0, cntDomiciliosMes = 0;

        validos.forEach(p => {
            const esJH = esPedidoBodegaJH(p);
            const costoDomicilio = Number(p.domicilio) || 0;
            const ventaProductos = esJH
                ? 0
                : (Array.isArray(p.items) && p.items.length
                    ? p.items.reduce((acc, it) => acc + ((Number(it.cantidad) || 1) * (Number(it.precio) || 0)), 0)
                    : Math.max(0, (Number(p.total) || 0) - costoDomicilio));

            const f = new Date(p.creado_en || 0);
            if (!isNaN(f.getTime())) {
                if (f.getTime() >= hace7Dias) {
                    sumSemana += ventaProductos;
                    if (!esJH) cntSemana += 1;
                }
                if (f.getFullYear() === anioActual && f.getMonth() === mesActual) {
                    sumMes += ventaProductos;
                    if (!esJH) cntMes += 1;
                    if (costoDomicilio > 0) {
                        sumDomiciliosMes += costoDomicilio;
                        cntDomiciliosMes += 1;
                    }
                    if (f.getDate() === diaActual && costoDomicilio > 0) {
                        sumDomiciliosDia += costoDomicilio;
                        cntDomiciliosDia += 1;
                    }
                }
                if (f.getFullYear() === anioActual) {
                    sumAnio += ventaProductos;
                    if (!esJH) cntAnio += 1;
                }
            }
        });

        if (ventasSemanaEl) ventasSemanaEl.textContent = formatearPrecio(sumSemana);
        if (pedidosSemanaEl) pedidosSemanaEl.textContent = `${cntSemana} pedido(s)`;
        if (ventasMesEl) ventasMesEl.textContent = formatearPrecio(sumMes);
        if (pedidosMesEl) pedidosMesEl.textContent = `${cntMes} pedido(s)`;
        if (ventasAnioEl) ventasAnioEl.textContent = formatearPrecio(sumAnio);
        if (pedidosAnioEl) pedidosAnioEl.textContent = `${cntAnio} pedido(s)`;

        if (domiciliosDiaEl) domiciliosDiaEl.textContent = formatearPrecio(sumDomiciliosDia);
        if (cantDomiciliosDiaEl) cantDomiciliosDiaEl.textContent = `${cntDomiciliosDia} domicilio(s) hoy`;
        if (domiciliosMesEl) domiciliosMesEl.textContent = formatearPrecio(sumDomiciliosMes);
        if (cantDomiciliosMesEl) cantDomiciliosMesEl.textContent = `${cntDomiciliosMes} domicilio(s) mes`;

        renderizarBloqueComisionesJH();

        const periodo = filtroPeriodoRanking?.value || "mes";
        const filtradosPeriodo = validos.filter(p => {
            if (periodo === "todo") return true;
            const f = new Date(p.creado_en || 0);
            if (isNaN(f.getTime())) return false;
            if (periodo === "semana") return f.getTime() >= hace7Dias;
            if (periodo === "mes") return f.getFullYear() === anioActual && f.getMonth() === mesActual;
            if (periodo === "anio") return f.getFullYear() === anioActual;
            return true;
        });

        const ventasPorProd = new Map();
        filtradosPeriodo.forEach(p => {
            const items = Array.isArray(p.items) ? p.items : [];
            items.forEach(it => {
                const key = String(it.producto_id || it.nombre || "");
                if (!key) return;
                const cant = Number(it.cantidad) || 1;
                const monto = cant * (Number(it.precio) || 0);
                const actual = ventasPorProd.get(key) || {
                    id: it.producto_id,
                    nombre: it.nombre || "Producto",
                    unidades: 0,
                    ingresos: 0
                };
                actual.unidades += cant;
                actual.ingresos += monto;
                ventasPorProd.set(key, actual);
            });
        });

        const ranking = Array.from(ventasPorProd.values()).sort((a, b) => b.unidades - a.unidades);

        if (estrellaNombreEl && estrellaMetricasEl) {
            if (ranking.length) {
                estrellaNombreEl.textContent = ranking[0].nombre;
                estrellaMetricasEl.textContent = `${ranking[0].unidades} unidades · ${formatearPrecio(ranking[0].ingresos)}`;
            } else {
                estrellaNombreEl.textContent = "Sin ventas aún";
                estrellaMetricasEl.textContent = "0 unidades · $0";
            }
        }

        if (topMasVendidosEl) {
            topMasVendidosEl.innerHTML = ranking.length
                ? `<ul style="padding-left:18px;margin:8px 0 0;">${ranking.slice(0, 5).map(r =>
                    `<li><strong>${escapar(r.nombre)}</strong> — ${r.unidades} und. (${formatearPrecio(r.ingresos)})</li>`
                ).join("")}</ul>`
                : `<p style="opacity:0.75;">Sin ventas registradas en este período.</p>`;
        }

        if (listaPorImpulsarEl) {
            const bajaRotacion = productos.filter(p => {
                const stat = ventasPorProd.get(String(p.id)) || ventasPorProd.get(String(p.nombre || ""));
                return !stat || stat.unidades <= 1;
            });

            listaPorImpulsarEl.innerHTML = bajaRotacion.length
                ? `<ul style="padding-left:18px;margin:8px 0 0;">${bajaRotacion.slice(0, 6).map(p =>
                    `<li>${escapar(p.nombre)} <small>(Stock: ${Number(p.existencias) || 0})</small></li>`
                ).join("")}</ul>`
                : `<p style="opacity:0.75;">Todos los productos tienen buena rotación.</p>`;
        }
    }

    filtroPeriodoRanking?.addEventListener("change", actualizarMetricasYRanking);

    // ======================================
    // ARRANQUE INICIAL DEL PANEL
    // ======================================

    try {
        await cargarCategorias();
        await cargarProductos();
        await sincronizarPedidosYNotificaciones();
        purgarDatosClientesAntiguos(false);
        actualizarMetricasYRanking();
    } catch (error) {
        console.error("Error inicializando panel:", error);
        lista.innerHTML = `
            <p class="mensaje-admin">
                Error al iniciar el panel: ${escapar(error.message)}
            </p>
        `;
    }
}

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
            return formatoCOP.format(Number(valor) || 0);
        }

        function escaparSeguro(texto) {
            return String(texto ?? "").replace(/[&<>"']/g, c => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[c]);
        }

        function obtenerListaProductos() {
            return Array.isArray(window.SK_ADMIN_PRODUCTOS) ? window.SK_ADMIN_PRODUCTOS : [];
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

            formProd.reset();
            const setVal = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.value = val;
            };
            const setChk = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.checked = Boolean(val);
            };

            const selectProv = document.getElementById("producto-proveedor");
            const provVal = String(prod.proveedor || "").trim();
            if (selectProv && provVal && !Array.from(selectProv.options).some(o => o.value === provVal)) {
                const opt = document.createElement("option");
                opt.value = provVal;
                opt.textContent = provVal;
                selectProv.appendChild(opt);
            }

            setVal("producto-nombre", prod.nombre || "");
            setVal("producto-descripcion", prod.descripcion || "");
            setVal("producto-categoria", prod.categoria_id || "");
            setVal("producto-proveedor", provVal);
            setVal("producto-costo", prod.costo_compra ?? 0);
            setVal("producto-precio", prod.precio_venta ?? 0);
            setVal("producto-stock", Number(prod.existencias) || 0);
            setVal("producto-stock-minimo", Number(prod.stock_minimo) || 2);
            setVal("producto-codigo", prod.codigo_barras || "");
            if (typeof actualizarIndicadorMargenProducto === "function") {
                actualizarIndicadorMargenProducto();
            }

            setChk("producto-activo", prod.activo !== false);
            setChk("producto-publicado", prod.activo !== false);
            setChk("producto-destacado", Boolean(prod.es_destacado));
            setChk("producto-novedad", Boolean(prod.es_novedad));

            const vistaPrincipal = document.getElementById("vista-imagen-principal");
            const vistaAdicionales = document.getElementById("vista-imagenes-adicionales");
            if (vistaPrincipal) {
                vistaPrincipal.innerHTML = prod.imagen_url
                    ? `<img src="${escaparSeguro(prod.imagen_url)}" style="max-width:150px;max-height:150px;object-fit:contain">`
                    : "";
            }
            const adicionales = Array.isArray(prod.imagenes_adicionales)
                ? prod.imagenes_adicionales
                : [];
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
                String(p.codigo_barras || "").trim().toLowerCase() === termino
            );

            const coincidencias = exactoCodigo
                ? [exactoCodigo]
                : lista.filter(p =>
                    String(p.codigo_barras || "").toLowerCase().includes(termino) ||
                    String(p.sku || "").toLowerCase().includes(termino) ||
                    String(p.nombre || "").toLowerCase().includes(termino) ||
                    String(p.proveedor || "").toLowerCase().includes(termino)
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

            const codigoMostrado = coincidencias[0].codigo_barras || "sin código";
            actualizarEstadoConsulta(
                coincidencias.length === 1
                    ? `Producto encontrado (${codigoMostrado}).`
                    : `Se encontraron ${coincidencias.length} coincidencias.`
            );

            resultadoConsultaPrecio.innerHTML = coincidencias.map(p => {
                const stock = Number(p.existencias) || 0;
                const stockMin = Number(p.stock_minimo) || 0;
                const estadoStock = stock <= 0
                    ? "Agotado"
                    : stock <= stockMin
                        ? `Stock bajo (${stock} und. — mín. ${stockMin})`
                        : `${stock} unidades disponibles`;
                const provTexto = p.proveedor && String(p.proveedor).trim()
                    ? escaparSeguro(p.proveedor)
                    : "No registrado";

                return `
                    <article class="producto-admin-card" style="margin-bottom: 12px;">
                        <div class="producto-admin-info">
                            ${p.imagen_url ? `
                                <img
                                    src="${escaparSeguro(p.imagen_url)}"
                                    alt="${escaparSeguro(p.nombre)}"
                                    class="producto-admin-imagen"
                                >
                            ` : ""}
                            <div>
                                <h3>${escaparSeguro(p.nombre)}</h3>
                                <p>${escaparSeguro(p.categoria_nombre || "Sin categoría")} · Código: <strong>${escaparSeguro(p.codigo_barras || "No registrado")}</strong></p>
                                <p style="font-size: 1.15rem; margin: 6px 0;">
                                    Precio venta: <strong>${formatPrecioSeguro(p.precio_venta)}</strong>
                                    <span style="font-size: 0.85rem; opacity: 0.8; margin-left: 8px;">
                                        (Costo: ${formatPrecioSeguro(p.costo_compra)})
                                    </span>
                                </p>
                                <p style="font-size: 0.9rem; margin: 4px 0;">
                                    <strong>Proveedor:</strong> ${provTexto}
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

function actualizarIndicadorMargenProducto() {
  const inputCosto = document.getElementById("producto-costo");
  const inputPrecio = document.getElementById("producto-precio");
  const textoMargen = document.getElementById("texto-margen-producto");

  if (!inputCosto || !inputPrecio || !textoMargen) return;

  const normalizarNumero = (val) => {
    if (typeof val === "number") return Number.isFinite(val) ? val : NaN;
    const limpio = String(val ?? "").trim().replace(/\s+/g, "");
    if (!limpio) return NaN;
    const conPunto = limpio.includes(",") && !limpio.includes(".")
     ? limpio.replace(",", ".")
     : limpio.replace(/,/g, "");
    return Number(conPunto);
  };

  const costo = normalizarNumero(inputCosto.value);
  const precio = normalizarNumero(inputPrecio.value);

  if (!Number.isFinite(costo) || !Number.isFinite(precio) || (costo === 0 && precio === 0)) {
    textoMargen.textContent = "Ingresa costo y precio de venta";
    return;
  }

  const ganancia = precio - costo;
  const margenPct = precio > 0 ? (ganancia / precio) * 100 : 0;
  const formatoCOP = (n) =>
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 2
    }).format(n);

  textoMargen.textContent = `${formatoCOP(ganancia)} (${margenPct.toFixed(1)}%)`;
}

function inicializarIndicadorMargenProducto() {
  const elCosto = document.getElementById("producto-costo");
  const elPrecio = document.getElementById("producto-precio");

  elCosto?.addEventListener("input", actualizarIndicadorMargenProducto);
  elPrecio?.addEventListener("input", actualizarIndicadorMargenProducto);
  elCosto?.addEventListener("change", actualizarIndicadorMargenProducto);
  elPrecio?.addEventListener("change", actualizarIndicadorMargenProducto);

  actualizarIndicadorMargenProducto();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", inicializarIndicadorMargenProducto);
} else {
  inicializarIndicadorMargenProducto();
}
