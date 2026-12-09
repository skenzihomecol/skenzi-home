/* ==========================================
   SKENZI HOME — PANEL ADMINISTRATIVO
   INVENTARIO + 3 FOTOGRAFÍAS + ETIQUETAS
   PEDIDOS / RÓTULOS / RECIBOS + VENTAS
   + CONSULTA RÁPIDA Y CREACIÓN DE VENTA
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

    const inputCodigoBarras = document.getElementById("producto-codigo");
    inputCodigoBarras?.addEventListener("keydown", evento => {
        if (evento.key === "Enter") {
            evento.preventDefault();
            evento.stopPropagation();
        }
    });

    const tabs = document.querySelectorAll(".admin-tab");
    const vistas = document.querySelectorAll(".admin-vista");

    const btnLimpiarExpirados = document.getElementById("btn-limpiar-expirados");
    const btnToggleNuevoPedido = document.getElementById("btn-toggle-nuevo-pedido");
    const panelCrearVenta = document.getElementById("panel-crear-venta");
    const btnCerrarPanelCrearVenta = document.getElementById("cerrar-panel-crear-venta");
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
    let envioEditadoManualmente = false;

    const BUCKET = "productos";
    const STORAGE_PEDIDOS = "skenzi_pedidos_admin";
    const STORAGE_PEDIDOS_TIENDA = "skenzi_pedidos_tienda";
    const DIAS_RETENCION_PII = 3;
    const MS_72_HORAS = DIAS_RETENCION_PII * 24 * 60 * 60 * 1000;
    const MAX_IMAGENES_ADICIONALES = 2;
    const MAX_TAMANO_IMAGEN = 5 * 1024 * 1024;
    const correoAutorizado = "hurtado03444@gmail.com";

    const TARIFAS_BARRIOS_COP = {
        "siloé": 10000,
        "siloe": 10000,
        "las brisas": 10000,
        "belisario caicedo": 10000,
        "lourdes": 10000,
        "tierrablanca": 10000,
        "belén": 10000,
        "belen": 10000,
        "san fernando": 8000,
        "santa isabel": 8000,
        "el templete": 8000,
        "miraflores": 8000,
        "champagnat": 8000,
        "tequendama": 8000,
        "el lido": 8000,
        "colseguros": 8000,
        "centenario": 8000,
        "granada": 8000,
        "versalles": 8000,
        "san antonio": 8000,
        "el peñón": 8000,
        "el penon": 8000,
        "santa rosa": 8000,
        "sucre": 8000,
        "la merced": 8000,
        "junín": 8000,
        "junin": 8000,
        "flora industrial": 9000,
        "la flora": 9000,
        "vipasa": 9000,
        "prados del norte": 9000,
        "chipichape": 9000,
        "mengala": 10000,
        "mengalá": 10000,
        "ciudad jardín": 10000,
        "ciudad jardin": 10000,
        "pance": 13000,
        "bochalema": 12000,
        "valle del lili": 11000,
        "lili": 11000,
        "caney": 10000,
        "el caney": 10000,
        "morichal": 10000,
        "calipso": 9000,
        "alfonso lópez": 9000,
        "alfonso lopez": 9000,
        "floralia": 10000,
        "siete de agosto": 9000,
        "7 de agosto": 9000,
        "potrero grande": 11000,
        "marroquín": 11000,
        "marroquin": 11000,
        "alfonso bonilla aragón": 11000,
        "alirio mora": 11000,
        "mojica": 11000,
        "jamundí": 14000,
        "jamundi": 14000,
        "yumbo": 14000,
        "palmira": 18000,
        "candelaria": 14000
    };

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

    function escapar(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[caracter]);
    }

    function normalizarTexto(texto) {
        return String(texto || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9\s]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function formatearPrecio(valor) {
        return "$ " + Number(valor || 0).toLocaleString("es-CO");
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

    function generarHuellaCliente(cliente, telefono) {
        const telLimpio = String(telefono || "").replace(/\D+/g, "");
        const base = telLimpio.length >= 7
            ? `tel:${telLimpio.slice(-10)}`
            : `nom:${normalizarTexto(cliente)}`;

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

    function esDatoClienteBorrado(texto) {
        const val = String(texto || "").trim().toLowerCase();
        return val.includes("borrados")
            || val.includes("eliminados")
            || val.includes("eliminada automáticamente")
            || val.includes("eliminada manualmente")
            || val.includes("datos borrados");
    }

    function sanitizarTextoDocumento(valor, respaldo = "—") {
        const txt = String(valor ?? "").trim();
        if (!txt) return respaldo;
        if (esDatoClienteBorrado(txt)) return respaldo;
        return txt;
    }

    function actualizarIndicadorMargen() {
        const costoEl = document.getElementById("producto-costo");
        const precioEl = document.getElementById("producto-precio");
        const indicadorEl = document.getElementById("indicador-margen");
        if (!costoEl || !precioEl || !indicadorEl) return;

        const costo = Number(costoEl.value) || 0;
        const precio = Number(precioEl.value) || 0;
        const ganancia = precio - costo;
        const margen = precio > 0 ? ((ganancia / precio) * 100).toFixed(1) : "0.0";

        indicadorEl.textContent = `Ganancia: ${formatearPrecio(ganancia)} (${margen}%)`;
    }

    // ======================================
    // AUTOCOMPLETADO NOMBRES, BARRIOS Y SUMA EN VIVO
    // ======================================

    const inputPedidoCliente = document.getElementById("pedido-cliente");
    const inputPedidoTelefono = document.getElementById("pedido-telefono");
    const inputPedidoCiudad = document.getElementById("pedido-ciudad");
    const inputPedidoBarrio = document.getElementById("pedido-barrio");
    const inputPedidoDireccion = document.getElementById("pedido-direccion");
    const selectPedidoProducto = document.getElementById("pedido-producto");
    const inputPedidoCantidad = document.getElementById("pedido-cantidad");
    const inputPedidoEnvio = document.getElementById("pedido-envio");

    let resumenTotalesEl = document.getElementById("resumen-totales-pedido");
    let avisoBarrioEl = document.getElementById("aviso-tarifa-barrio");
    let listaSugerenciasClienteEl = document.getElementById("sugerencias-cliente-pedido");
    let listaSugerenciasBarrioEl = document.getElementById("sugerencias-barrio-pedido");

    function obtenerTarifaPorBarrio(barrioCrudo) {
        const norm = normalizarTexto(barrioCrudo);
        if (!norm) return null;

        if (Object.prototype.hasOwnProperty.call(TARIFAS_BARRIOS_COP, norm)) {
            return {
                barrio: barrioCrudo.trim(),
                tarifa: TARIFAS_BARRIOS_COP[norm],
                coincidenciaExacta: true
            };
        }

        const claves = Object.keys(TARIFAS_BARRIOS_COP);
        for (const clave of claves) {
            const claveNorm = normalizarTexto(clave);
            if (norm.includes(claveNorm) || claveNorm.includes(norm)) {
                return {
                    barrio: barrioCrudo.trim(),
                    tarifa: TARIFAS_BARRIOS_COP[clave],
                    coincidenciaExacta: false
                };
            }
        }

        const ciudadNorm = normalizarTexto(inputPedidoCiudad?.value || "Cali");
        if (ciudadNorm.includes("jamundi")) return { barrio: barrioCrudo.trim(), tarifa: 14000, coincidenciaExacta: false };
        if (ciudadNorm.includes("yumbo")) return { barrio: barrioCrudo.trim(), tarifa: 14000, coincidenciaExacta: false };
        if (ciudadNorm.includes("palmira")) return { barrio: barrioCrudo.trim(), tarifa: 18000, coincidenciaExacta: false };
        if (ciudadNorm.includes("candelaria")) return { barrio: barrioCrudo.trim(), tarifa: 14000, coincidenciaExacta: false };

        return { barrio: barrioCrudo.trim(), tarifa: 9000, coincidenciaExacta: false };
    }

    function obtenerClientesConocidos() {
        const mapa = new Map();
        pedidos.forEach(p => {
            if (!p || esDatoClienteBorrado(p.cliente)) return;
            const nombre = String(p.cliente || "").trim();
            if (!nombre) return;
            const clave = normalizarTexto(nombre);
            if (!clave) return;

            if (!mapa.has(clave)) {
                const dirLimpia = String(p.direccion || "").replace(/,\s*B\/\s*[^()]+/i, "").trim();
                mapa.set(clave, {
                    nombre,
                    telefono: p.telefono && p.telefono !== "—" ? String(p.telefono) : "",
                    ciudad: p.ciudad || "Cali",
                    barrio: p.barrio || "",
                    direccion: dirLimpia && dirLimpia !== "—" ? dirLimpia : "",
                    compras: 1
                });
            } else {
                mapa.get(clave).compras += 1;
            }
        });
        return Array.from(mapa.values());
    }

    function aplicarClienteSeleccionado(cli) {
        if (!cli) return;
        if (inputPedidoCliente) inputPedidoCliente.value = cli.nombre;
        if (inputPedidoTelefono && cli.telefono) inputPedidoTelefono.value = cli.telefono;
        if (inputPedidoCiudad && cli.ciudad) inputPedidoCiudad.value = cli.ciudad;
        if (inputPedidoDireccion && cli.direccion) inputPedidoDireccion.value = cli.direccion;
        if (inputPedidoBarrio && cli.barrio) {
            inputPedidoBarrio.value = cli.barrio;
            envioEditadoManualmente = false;
            aplicarTarifaBarrioSiCorresponde();
        }
        if (listaSugerenciasClienteEl) {
            listaSugerenciasClienteEl.innerHTML = "";
            listaSugerenciasClienteEl.hidden = true;
        }
        actualizarSumaEnVivo();
    }

    function renderizarSugerenciasCliente() {
        if (!listaSugerenciasClienteEl || !inputPedidoCliente) return;
        const q = normalizarTexto(inputPedidoCliente.value);
        const conocidos = obtenerClientesConocidos();

        const matches = q
            ? conocidos.filter(c =>
                normalizarTexto(c.nombre).includes(q)
                || normalizarTexto(c.telefono).includes(q)
            )
            : conocidos.slice(0, 5);

        if (!matches.length || !q) {
            listaSugerenciasClienteEl.innerHTML = "";
            listaSugerenciasClienteEl.hidden = true;
            return;
        }

        const yaExacto = matches.some(m => normalizarTexto(m.nombre) === q && matches.length === 1);
        if (yaExacto) {
            listaSugerenciasClienteEl.innerHTML = "";
            listaSugerenciasClienteEl.hidden = true;
            return;
        }

        listaSugerenciasClienteEl.hidden = false;
        listaSugerenciasClienteEl.innerHTML = matches.slice(0, 6).map((c, idx) => `
            <button
                type="button"
                class="item-sugerencia-cliente"
                data-idx="${idx}"
                style="display:block;width:100%;text-align:left;padding:7px 10px;border:none;border-bottom:1px solid #eee;background:#fff;cursor:pointer;font-size:13px;"
            >
                <strong>${escapar(c.nombre)}</strong>
                ${c.telefono ? `<span style="opacity:0.75;"> · ${escapar(c.telefono)}</span>` : ""}
                ${c.barrio ? `<span style="opacity:0.75;"> · B/ ${escapar(c.barrio)}</span>` : ""}
            </button>
        `).join("");

        listaSugerenciasClienteEl.querySelectorAll(".item-sugerencia-cliente").forEach(btn => {
            btn.addEventListener("click", () => {
                const elegido = matches[Number(btn.dataset.idx)];
                if (elegido) aplicarClienteSeleccionado(elegido);
            });
        });
    }

    function renderizarSugerenciasBarrio() {
        if (!listaSugerenciasBarrioEl || !inputPedidoBarrio) return;
        const q = normalizarTexto(inputPedidoBarrio.value);
        if (!q) {
            listaSugerenciasBarrioEl.innerHTML = "";
            listaSugerenciasBarrioEl.hidden = true;
            return;
        }

        const unicos = new Map();
        Object.entries(TARIFAS_BARRIOS_COP).forEach(([clave, valor]) => {
            const normClave = normalizarTexto(clave);
            if (!unicos.has(normClave) || /[éíóáñ]/.test(clave)) {
                const titulo = clave.replace(/\b\w/g, l => l.toUpperCase());
                unicos.set(normClave, { nombre: titulo, tarifa: valor });
            }
        });

        const matches = Array.from(unicos.values()).filter(item =>
            normalizarTexto(item.nombre).includes(q)
        );

        if (!matches.length) {
            listaSugerenciasBarrioEl.innerHTML = "";
            listaSugerenciasBarrioEl.hidden = true;
            return;
        }

        listaSugerenciasBarrioEl.hidden = false;
        listaSugerenciasBarrioEl.innerHTML = matches.slice(0, 6).map((item, idx) => `
            <button
                type="button"
                class="item-sugerencia-barrio"
                data-idx="${idx}"
                style="display:flex;justify-content:space-between;width:100%;text-align:left;padding:7px 10px;border:none;border-bottom:1px solid #eee;background:#fff;cursor:pointer;font-size:13px;"
            >
                <span>${escapar(item.nombre)}</span>
                <strong>${formatearPrecio(item.tarifa)}</strong>
            </button>
        `).join("");

        listaSugerenciasBarrioEl.querySelectorAll(".item-sugerencia-barrio").forEach(btn => {
            btn.addEventListener("click", () => {
                const elegido = matches[Number(btn.dataset.idx)];
                if (!elegido) return;
                inputPedidoBarrio.value = elegido.nombre;
                envioEditadoManualmente = false;
                if (inputPedidoEnvio) {
                    inputPedidoEnvio.value = String(elegido.tarifa);
                }
                if (avisoBarrioEl) {
                    avisoBarrioEl.textContent = `Tarifa aplicada para ${elegido.nombre}: ${formatearPrecio(elegido.tarifa)}`;
                }
                listaSugerenciasBarrioEl.innerHTML = "";
                listaSugerenciasBarrioEl.hidden = true;
                actualizarSumaEnVivo();
            });
        });
    }

    function aplicarTarifaBarrioSiCorresponde(forzarActualizacion = false) {
        if (!inputPedidoBarrio || !inputPedidoEnvio) return;
        const textoBarrio = inputPedidoBarrio.value.trim();

        if (!textoBarrio) {
            if (!envioEditadoManualmente || forzarActualizacion) {
                inputPedidoEnvio.value = "0";
            }
            if (avisoBarrioEl) avisoBarrioEl.textContent = "";
            actualizarSumaEnVivo();
            return;
        }

        const resultado = obtenerTarifaPorBarrio(textoBarrio);
        if (!resultado) return;

        if (!envioEditadoManualmente || forzarActualizacion) {
            inputPedidoEnvio.value = String(resultado.tarifa);
        }

        if (avisoBarrioEl) {
            avisoBarrioEl.textContent = resultado.coincidenciaExacta
                ? `Domicilio sugerido para "${resultado.barrio}": ${formatearPrecio(resultado.tarifa)}`
                : `Domicilio estimado para "${resultado.barrio}": ${formatearPrecio(resultado.tarifa)} (puedes ajustarlo si deseas)`;
        }

        actualizarSumaEnVivo();
    }

    function actualizarSumaEnVivo() {
        const prodId = selectPedidoProducto?.value || "";
        const prod = productos.find(p => String(p.id) === String(prodId));
        const precioUnitario = Number(prod?.precio_venta) || 0;
        const cantidad = Math.max(1, Math.floor(Number(inputPedidoCantidad?.value) || 1));
        const domicilio = Math.max(0, Number(inputPedidoEnvio?.value) || 0);
        const subtotal = precioUnitario * cantidad;
        const total = subtotal + domicilio;

        if (!resumenTotalesEl && formNuevoPedido) {
            resumenTotalesEl = document.createElement("div");
            resumenTotalesEl.id = "resumen-totales-pedido";
            resumenTotalesEl.style.cssText = "margin:12px 0;padding:10px 14px;border-radius:8px;background:#f8f5f0;border:1px solid #e2d9cb;display:flex;flex-wrap:wrap;gap:16px;align-items:center;font-size:14px;";
            const accionesEl = formNuevoPedido.querySelector(".acciones-pedido, .form-acciones, button[type='submit']")?.parentElement;
            if (accionesEl && accionesEl !== formNuevoPedido) {
                formNuevoPedido.insertBefore(resumenTotalesEl, accionesEl);
            } else {
                formNuevoPedido.appendChild(resumenTotalesEl);
            }
        }

        if (resumenTotalesEl) {
            resumenTotalesEl.innerHTML = `
                <span><strong>Producto:</strong> ${formatearPrecio(precioUnitario)}</span>
                <span><strong>Subtotal (${cantidad} und.):</strong> ${formatearPrecio(subtotal)}</span>
                <span><strong>Domicilio:</strong> ${formatearPrecio(domicilio)}</span>
                <span style="font-size:15px;"><strong>Total a cobrar: ${formatearPrecio(total)}</strong></span>
            `;
        }
    }

    function prepararControlesFormularioPedido() {
        if (inputPedidoCliente && !listaSugerenciasClienteEl) {
            inputPedidoCliente.setAttribute("autocomplete", "off");
            listaSugerenciasClienteEl = document.createElement("div");
            listaSugerenciasClienteEl.id = "sugerencias-cliente-pedido";
            listaSugerenciasClienteEl.hidden = true;
            listaSugerenciasClienteEl.style.cssText = "position:relative;z-index:20;background:#fff;border:1px solid #d4cbbd;border-radius:6px;margin-top:4px;box-shadow:0 4px 12px rgba(0,0,0,0.08);max-height:200px;overflow-y:auto;";
            inputPedidoCliente.insertAdjacentElement("afterend", listaSugerenciasClienteEl);
        }

        if (inputPedidoBarrio && !listaSugerenciasBarrioEl) {
            inputPedidoBarrio.setAttribute("autocomplete", "off");
            listaSugerenciasBarrioEl = document.createElement("div");
            listaSugerenciasBarrioEl.id = "sugerencias-barrio-pedido";
            listaSugerenciasBarrioEl.hidden = true;
            listaSugerenciasBarrioEl.style.cssText = "position:relative;z-index:20;background:#fff;border:1px solid #d4cbbd;border-radius:6px;margin-top:4px;box-shadow:0 4px 12px rgba(0,0,0,0.08);max-height:200px;overflow-y:auto;";
            inputPedidoBarrio.insertAdjacentElement("afterend", listaSugerenciasBarrioEl);

            avisoBarrioEl = document.createElement("small");
            avisoBarrioEl.id = "aviso-tarifa-barrio";
            avisoBarrioEl.style.cssText = "display:block;margin-top:4px;opacity:0.85;";
            listaSugerenciasBarrioEl.insertAdjacentElement("afterend", avisoBarrioEl);
        }

        actualizarSumaEnVivo();
    }

    inputPedidoCliente?.addEventListener("input", renderizarSugerenciasCliente);
    inputPedidoCliente?.addEventListener("focus", renderizarSugerenciasCliente);
    inputPedidoCliente?.addEventListener("blur", () => {
        setTimeout(() => {
            if (listaSugerenciasClienteEl) listaSugerenciasClienteEl.hidden = true;
        }, 160);
    });

    inputPedidoBarrio?.addEventListener("input", () => {
        envioEditadoManualmente = false;
        renderizarSugerenciasBarrio();
        aplicarTarifaBarrioSiCorresponde(false);
    });
    inputPedidoBarrio?.addEventListener("change", () => {
        envioEditadoManualmente = false;
        aplicarTarifaBarrioSiCorresponde(true);
    });
    inputPedidoBarrio?.addEventListener("blur", () => {
        setTimeout(() => {
            if (listaSugerenciasBarrioEl) listaSugerenciasBarrioEl.hidden = true;
            aplicarTarifaBarrioSiCorresponde(false);
        }, 160);
    });

    inputPedidoCiudad?.addEventListener("input", () => {
        if (!envioEditadoManualmente && inputPedidoBarrio?.value.trim()) {
            aplicarTarifaBarrioSiCorresponde(true);
        }
    });

    selectPedidoProducto?.addEventListener("change", actualizarSumaEnVivo);
    inputPedidoCantidad?.addEventListener("input", actualizarSumaEnVivo);
    inputPedidoCantidad?.addEventListener("change", actualizarSumaEnVivo);

    inputPedidoEnvio?.addEventListener("input", () => {
        envioEditadoManualmente = true;
        actualizarSumaEnVivo();
    });
    inputPedidoEnvio?.addEventListener("change", () => {
        envioEditadoManualmente = true;
        actualizarSumaEnVivo();
    });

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
            prepararControlesFormularioPedido();
            await sincronizarPedidosYNotificaciones();
            await purgarDatosClientesAntiguos(false);
            mostrarNotificacionesTienda();
            mostrarPedidos();
        } else if (idVista === "vista-ventas") {
            await sincronizarPedidosYNotificaciones();
            await purgarDatosClientesAntiguos(false);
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

        const selectCategoria = document.getElementById("producto-categoria");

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
        lista.innerHTML = `<p class="mensaje-admin">Cargando inventario...</p>`;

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
                const categoria = categorias.find(item => item.id === producto.categoria_id);
                return {
                    ...producto,
                    categoria_nombre: categoria ? categoria.nombre : "Sin categoría"
                };
            });

            window.SK_ADMIN_PRODUCTOS = productos;

            actualizarResumen();
            mostrarProductos();
            poblarSelectProductosPedido();
            actualizarSumaEnVivo();
            actualizarMetricasYRanking();

        } catch (error) {
            console.error("Error cargando inventario:", error);
            lista.innerHTML = `
                <p class="mensaje-admin">
                    No fue posible cargar los productos: ${escapar(error.message)}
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
            const coincideNombre = (p.nombre || "").toLowerCase().includes(texto);
            const coincideCodigo = (p.codigo_barras || "").toLowerCase().includes(texto);
            const coincideCategoria = !categoriaId || p.categoria_id === categoriaId;
            return (coincideNombre || coincideCodigo) && coincideCategoria;
        });

        if (!filtrados.length) {
            lista.innerHTML = `<p class="mensaje-admin">No se encontraron productos.</p>`;
            return;
        }

        lista.innerHTML = filtrados.map(p => {
            const imagenes = [
                p.imagen_url,
                ...(Array.isArray(p.imagenes_adicionales) ? p.imagenes_adicionales : [])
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
                            <p>${escapar(p.categoria_nombre)}</p>
                            <strong>${formatearPrecio(p.precio_venta)}</strong>
                            <p>Stock: ${Number(p.existencias) || 0}</p>
                            <small>
                                ${p.activo ? "Activo" : "Inactivo"} · ${imagenes.length} fotografía(s)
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
                            data-id="${escapar(p.id)}"
                        >
                            Editar producto
                        </button>
                        <button
                            type="button"
                            class="boton-eliminar-producto"
                            data-id="${escapar(p.id)}"
                        >
                            Eliminar
                        </button>
                    </div>
                </article>
            `;
        }).join("");

        lista.querySelectorAll(".boton-imprimir-etiqueta").forEach(boton => {
            boton.addEventListener("click", () => {
                const producto = productos.find(p => String(p.id) === String(boton.dataset.id));
                if (producto) imprimirEtiqueta(producto);
            });
        });

        lista.querySelectorAll(".boton-editar-producto").forEach(boton => {
            boton.addEventListener("click", () => {
                const p = productos.find(item => String(item.id) === String(boton.dataset.id));
                if (!p) return;

                productoEnEdicion = p;
                formulario.reset();

                document.getElementById("producto-nombre").value = p.nombre || "";
                document.getElementById("producto-descripcion").value = p.descripcion || "";
                document.getElementById("producto-categoria").value = p.categoria_id || "";
                const provEl = document.getElementById("producto-proveedor");
                if (provEl) provEl.value = p.proveedor || "";
                document.getElementById("producto-costo").value = p.costo_compra ?? 0;
                document.getElementById("producto-precio").value = p.precio_venta ?? 0;
                document.getElementById("producto-stock").value = p.existencias ?? 0;
                document.getElementById("producto-stock-minimo").value = p.stock_minimo ?? 2;
                document.getElementById("producto-codigo").value = p.codigo_barras || "";
                actualizarIndicadorMargen();

                document.getElementById("producto-activo").checked = !!p.activo;
                const pubEl = document.getElementById("producto-publicado");
                if (pubEl) pubEl.checked = !!p.activo;
                if (productoDestacado) productoDestacado.checked = !!p.es_destacado;
                if (productoNovedad) productoNovedad.checked = !!p.es_novedad;

                imagenPrincipal.value = "";
                imagenesAdicionales.value = "";

                vistaPrincipal.innerHTML = p.imagen_url
                    ? `<img src="${escapar(p.imagen_url)}" style="max-width:150px;max-height:150px;object-fit:contain">`
                    : "";

                const adicionales = Array.isArray(p.imagenes_adicionales) ? p.imagenes_adicionales : [];
                vistaAdicionales.innerHTML = adicionales.map(url =>
                    `<img src="${escapar(url)}" style="max-width:120px;max-height:120px;object-fit:contain">`
                ).join("");

                mensaje.textContent = "";
                botonGuardar.textContent = "ACTUALIZAR PRODUCTO";
                modal.hidden = false;
            });
        });

        lista.querySelectorAll(".boton-eliminar-producto").forEach(boton => {
            boton.addEventListener("click", async () => {
                const p = productos.find(item => String(item.id) === String(boton.dataset.id));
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
    // PREVISUALIZAR, VALIDAR Y SUBIR FOTOGRAFÍAS
    // ======================================

    function mostrarVistaPrincipal() {
        if (!vistaPrincipal || !imagenPrincipal) return;
        const archivo = imagenPrincipal.files?.[0];
        vistaPrincipal.innerHTML = "";
        if (!archivo) return;

        const imagen = document.createElement("img");
        imagen.src = URL.createObjectURL(archivo);
        imagen.alt = "Fotografía principal";
        imagen.style.maxWidth = "150px";
        imagen.style.maxHeight = "150px";
        imagen.style.objectFit = "contain";
        vistaPrincipal.appendChild(imagen);
    }

    function mostrarVistasAdicionales() {
        if (!vistaAdicionales || !imagenesAdicionales) return;
        const archivos = Array.from(imagenesAdicionales.files || []);
        vistaAdicionales.innerHTML = "";

        if (archivos.length > MAX_IMAGENES_ADICIONALES) {
            imagenesAdicionales.value = "";
            alert("Solo puedes seleccionar dos fotografías adicionales.");
            return;
        }

        archivos.forEach((archivo, indice) => {
            const imagen = document.createElement("img");
            imagen.src = URL.createObjectURL(archivo);
            imagen.alt = `Fotografía adicional ${indice + 1}`;
            imagen.style.maxWidth = "120px";
            imagen.style.maxHeight = "120px";
            imagen.style.objectFit = "contain";
            vistaAdicionales.appendChild(imagen);
        });
    }

    imagenPrincipal?.addEventListener("change", mostrarVistaPrincipal);
    imagenesAdicionales?.addEventListener("change", mostrarVistasAdicionales);

    function validarImagen(archivo) {
        const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];
        if (!tiposPermitidos.includes(archivo.type)) {
            throw new Error("Solo se permiten imágenes JPG, PNG o WEBP.");
        }
        if (archivo.size > MAX_TAMANO_IMAGEN) {
            throw new Error("Cada fotografía debe pesar máximo 5 MB.");
        }
    }

    async function subirImagen(archivo) {
        validarImagen(archivo);

        const extension = archivo.name
            .split(".")
            .pop()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "") || "jpg";

        const nombreArchivo = `${crypto.randomUUID()}.${extension}`;
        const ruta = `productos/${nombreArchivo}`;

        const { error } = await db.storage
            .from(BUCKET)
            .upload(ruta, archivo, {
                cacheControl: "3600",
                upsert: false,
                contentType: archivo.type
            });

        if (error) throw error;

        const { data } = db.storage
            .from(BUCKET)
            .getPublicUrl(ruta);

        return {
            ruta,
            url: data.publicUrl
        };
    }

    async function limpiarImagenesSubidas(rutas) {
        if (!rutas.length) return;
        const { error } = await db.storage.from(BUCKET).remove(rutas);
        if (error) {
            console.error("No se pudieron limpiar las imágenes:", error);
        }
    }

    function abrirFormularioProducto() {
        productoEnEdicion = null;
        formulario.reset();
        document.getElementById("producto-stock").value = 0;
        document.getElementById("producto-stock-minimo").value = 2;
        document.getElementById("producto-activo").checked = true;
        const pubEl = document.getElementById("producto-publicado");
        if (pubEl) pubEl.checked = true;
        imagenPrincipal.value = "";
        imagenesAdicionales.value = "";
        vistaPrincipal.innerHTML = "";
        vistaAdicionales.innerHTML = "";
        mensaje.textContent = "";
        actualizarIndicadorMargen();
        botonGuardar.textContent = "GUARDAR PRODUCTO";
        modal.hidden = false;
    }

    function cerrarFormularioProducto() {
        modal.hidden = true;
    }

    botonNuevo?.addEventListener("click", abrirFormularioProducto);
    botonCerrar?.addEventListener("click", cerrarFormularioProducto);
    botonCancelar?.addEventListener("click", cerrarFormularioProducto);

    // ======================================
    // GUARDAR / ACTUALIZAR PRODUCTO
    // ======================================

    formulario.addEventListener("submit", async evento => {
        evento.preventDefault();

        const rutasSubidas = [];
        mensaje.style.color = "#A34E43";
        mensaje.textContent = "";
        botonGuardar.disabled = true;
        botonGuardar.textContent = "GUARDANDO...";

        try {
            const archivoPrincipal = imagenPrincipal.files?.[0];
            const archivosAdicionales = Array.from(imagenesAdicionales.files || []);

            if (!archivoPrincipal && !productoEnEdicion?.imagen_url) {
                throw new Error("Selecciona la fotografía principal.");
            }

            if (archivosAdicionales.length > MAX_IMAGENES_ADICIONALES) {
                throw new Error("Solo puedes subir dos fotografías adicionales.");
            }

            const categoriaId = document.getElementById("producto-categoria").value;
            if (!categoriaId) {
                throw new Error("Selecciona una categoría.");
            }

            const costo = Number(document.getElementById("producto-costo").value);
            const precio = Number(document.getElementById("producto-precio").value);
            const existencias = Number(document.getElementById("producto-stock").value);
            const stockMinimo = Number(document.getElementById("producto-stock-minimo").value);

            if (
                !Number.isFinite(costo) ||
                !Number.isFinite(precio) ||
                !Number.isInteger(existencias) ||
                !Number.isInteger(stockMinimo) ||
                costo < 0 ||
                precio < 0 ||
                existencias < 0 ||
                stockMinimo < 0
            ) {
                throw new Error("Revisa los costos, precios y cantidades.");
            }

            let urlPrincipal = productoEnEdicion?.imagen_url || null;
            if (archivoPrincipal) {
                mensaje.textContent = "Subiendo fotografía principal...";
                const principal = await subirImagen(archivoPrincipal);
                rutasSubidas.push(principal.ruta);
                urlPrincipal = principal.url;
            }

            let urlsAdicionales = Array.isArray(productoEnEdicion?.imagenes_adicionales)
                ? [...productoEnEdicion.imagenes_adicionales]
                : [];

            if (archivosAdicionales.length) {
                const subidas = [];
                for (let i = 0; i < archivosAdicionales.length; i++) {
                    mensaje.textContent = `Subiendo fotografía adicional ${i + 1}...`;
                    const resultado = await subirImagen(archivosAdicionales[i]);
                    rutasSubidas.push(resultado.ruta);
                    subidas.push(resultado.url);
                }
                urlsAdicionales = subidas;
            }

            const pubEl = document.getElementById("producto-publicado");
            const activo = pubEl
                ? (document.getElementById("producto-activo").checked && pubEl.checked)
                : document.getElementById("producto-activo").checked;

            const payload = {
                nombre: document.getElementById("producto-nombre").value.trim(),
                descripcion: document.getElementById("producto-descripcion").value.trim(),
                categoria_id: categoriaId,
                costo_compra: costo,
                precio_venta: precio,
                existencias,
                stock_minimo: stockMinimo,
                codigo_barras: document.getElementById("producto-codigo").value.trim() || null,
                imagen_url: urlPrincipal,
                imagenes_adicionales: urlsAdicionales,
                activo,
                es_novedad: productoNovedad ? !!productoNovedad.checked : false,
                es_destacado: productoDestacado ? !!productoDestacado.checked : false,
                en_oferta: false
            };

            mensaje.textContent = "Guardando producto en la base de datos...";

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

            mensaje.style.color = "#394E3C";
            mensaje.textContent = "¡Producto guardado correctamente!";

            await cargarProductos();
            productoEnEdicion = null;
            formulario.reset();
            vistaPrincipal.innerHTML = "";
            vistaAdicionales.innerHTML = "";

            setTimeout(() => {
                cerrarFormularioProducto();
            }, 900);

        } catch (error) {
            console.error("Error guardando producto:", error);
            await limpiarImagenesSubidas(rutasSubidas);
            mensaje.style.color = "#A34E43";
            mensaje.textContent = "No se pudo guardar: " + error.message;
        } finally {
            botonGuardar.disabled = false;
            botonGuardar.textContent = productoEnEdicion ? "ACTUALIZAR PRODUCTO" : "GUARDAR PRODUCTO";
        }
    });

    // ======================================
    // IMPRIMIR ETIQUETA POS-80C
    // ======================================

    function imprimirEtiqueta(producto) {
        if (typeof JsBarcode === "undefined") {
            alert("No se ha cargado el generador de códigos de barras.");
            return;
        }

        const codigo = producto.codigo_barras ||
            ("SH" + String(producto.id).replace(/-/g, "").substring(0, 10)).toUpperCase();

        const ventana = window.open("", "_blank", "width=420,height=650");
        if (!ventana) {
            alert("Permite las ventanas emergentes para imprimir.");
            return;
        }

        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

        try {
            JsBarcode(svg, codigo, {
                format: "CODE128",
                width: 2,
                height: 48,
                displayValue: true,
                fontSize: 13,
                margin: 2
            });
        } catch (error) {
            ventana.close();
            alert("No se pudo generar el código de barras.");
            return;
        }

        const codigoSVG = svg.outerHTML;

        ventana.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Etiqueta Skenzi Home</title>
                <style>
                    @page {
                        size: 80mm auto;
                        margin: 3mm;
                    }
                    *, *::before, *::after {
                        box-sizing: border-box;
                    }
                    body {
                        width: 74mm;
                        margin: 0 auto;
                        padding: 3mm 0;
                        color: #111;
                        font-family: Arial, sans-serif;
                        text-align: center;
                    }
                    .marca {
                        font-size: 17px;
                        font-weight: bold;
                        letter-spacing: 2px;
                    }
                    .producto {
                        font-size: 15px;
                        font-weight: bold;
                        margin: 10px 0 6px;
                        overflow-wrap: anywhere;
                    }
                    .referencia {
                        font-size: 11px;
                        margin-bottom: 8px;
                    }
                    .precio {
                        font-size: 25px;
                        font-weight: bold;
                        margin: 8px 0;
                    }
                    .barcode {
                        width: 100%;
                        height: auto;
                        max-height: 65px;
                    }
                    .pie {
                        font-size: 10px;
                        margin-top: 8px;
                    }
                    @media screen {
                        body {
                            padding: 15px;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="marca">SKENZI HOME</div>
                <div class="producto">${escapar(producto.nombre)}</div>
                <div class="referencia">Ref: ${escapar(codigo)}</div>
                <div class="precio">${formatearPrecio(producto.precio_venta)}</div>
                ${codigoSVG}
                <div class="pie">Gracias por tu compra</div>
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 500);
                    };
                <\/script>
            </body>
            </html>
        `);

        ventana.document.close();
    }

    // ======================================
    // PEDIDOS, RÓTULOS, RECIBOS Y LIMPIEZA
    // ======================================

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
                const totalCalculado = subtotalProductos + domicilio;
                const total = Number(v.total) > 0 ? Number(v.total) : totalCalculado;
                const subtotal = Number(v.subtotal) > 0 ? Number(v.subtotal) : subtotalProductos;

                const codigo = v.numero_venta != null
                    ? String(v.numero_venta)
                    : String(v.codigo || v.id || "").slice(0, 8);

                const fechaCreacion = v.fecha || v.creado_en || v.created_at || new Date().toISOString();
                const clienteRaw = v.cliente_nombre || v.cliente || v.nombre_cliente || "";
                const clienteNombre = esDatoClienteBorrado(clienteRaw)
                    ? `Cliente #${codigo}`
                    : (clienteRaw || `Cliente #${codigo}`);
                const clienteTel = v.cliente_telefono || v.telefono || v.celular || "—";
                const dirRaw = v.cliente_direccion || v.direccion || "—";
                const clienteDir = esDatoClienteBorrado(dirRaw) ? "—" : dirRaw;
                const yaBorrado = esDatoClienteBorrado(clienteRaw) || esDatoClienteBorrado(dirRaw);

                return {
                    id: String(v.id || codigo),
                    codigo,
                    origen: v.canal === "tienda" || v.origen === "pagina" ? "pagina" : (v.origen || "supabase"),
                    estado: normalizarEstadoDB(v.estado_pedido ?? v.estado),
                    creado_en: fechaCreacion,
                    datos_limpiados: yaBorrado,
                    cliente: clienteNombre,
                    telefono: clienteTel,
                    ciudad: v.ciudad || "Cali",
                    barrio: yaBorrado ? "" : (v.barrio || ""),
                    direccion: clienteDir,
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
                const nombreLimpio = esDatoClienteBorrado(r.cliente)
                    ? `Cliente #${r.codigo || r.id}`
                    : r.cliente;
                const dirLimpia = esDatoClienteBorrado(r.direccion) ? "—" : r.direccion;

                mapa.set(key, {
                    ...(localExistente || {}),
                    ...r,
                    cliente: nombreLimpio,
                    telefono: limpiado ? "—" : r.telefono,
                    direccion: limpiado ? "—" : dirLimpia,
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
            pedidos = locales.map(p => ({
                ...p,
                cliente: esDatoClienteBorrado(p.cliente) ? `Cliente #${p.codigo || p.id}` : p.cliente,
                direccion: esDatoClienteBorrado(p.direccion) ? "—" : p.direccion
            }));
        }

        notificacionesTienda = leerNotificacionesTiendaLocales();
    }

    async function limpiarDatosPedidoIndividual(pedidoObj, confirmarPrimero = true) {
        if (!pedidoObj) return false;

        if (confirmarPrimero) {
            const ok = confirm(
                `¿Borrar los datos personales (nombre, teléfono, dirección y nota) del pedido #${pedidoObj.codigo || pedidoObj.id}?\n\nSe conservará el historial de la venta y el conteo de cliente fiel.`
            );
            if (!ok) return false;
        }

        const nombreRespaldo = `Cliente #${pedidoObj.codigo || pedidoObj.id}`;

        const indice = pedidos.findIndex(item => String(item.id) === String(pedidoObj.id));
        if (indice !== -1) {
            pedidos[indice] = {
                ...pedidos[indice],
                cliente: nombreRespaldo,
                telefono: "—",
                direccion: "—",
                barrio: "",
                nota: "",
                datos_limpiados: true
            };
        }

        if (esUuidValido(pedidoObj.id)) {
            try {
                const { error } = await db
                    .from("ventas")
                    .update({
                        cliente_nombre: nombreRespaldo,
                        cliente_telefono: "—",
                        cliente_direccion: "—",
                        notas: null
                    })
                    .eq("id", pedidoObj.id);
                if (error) throw error;
            } catch (err) {
                console.warn("No se pudo actualizar venta en Supabase:", pedidoObj.id, err);
            }
        }

        guardarPedidosLocales();
        alert(`Datos personales del pedido #${pedidoObj.codigo || pedidoObj.id} borrados.`);
        return true;
    }

    async function purgarDatosClientesAntiguos(mostrarAviso = false, forzarTodos = false) {
        const ahora = Date.now();
        let modificados = 0;

        for (let i = 0; i < pedidos.length; i++) {
            const p = pedidos[i];
            const creadoMs = new Date(p.creado_en || 0).getTime();
            const cumple3Dias = creadoMs > 0 && (ahora - creadoMs >= MS_72_HORAS);

            if (cumple3Dias || forzarTodos) {
                const nombreLimpio = esDatoClienteBorrado(p.cliente)
                    ? `Cliente #${p.codigo || p.id}`
                    : p.cliente;
                const dirLimpia = esDatoClienteBorrado(p.direccion) ? "—" : p.direccion;

                modificados += 1;
                pedidos[i] = {
                    ...p,
                    cliente: nombreLimpio,
                    telefono: "—",
                    direccion: dirLimpia,
                    barrio: "",
                    nota: "",
                    datos_limpiados: true
                };

                if (esUuidValido(p.id)) {
                    try {
                        await db
                            .from("ventas")
                            .update({
                                cliente_nombre: nombreLimpio,
                                cliente_telefono: "—",
                                cliente_direccion: dirLimpia,
                                notas: null
                            })
                            .eq("id", p.id);
                    } catch (err) {
                        console.warn("No se pudo limpiar datos en Supabase:", p.id, err);
                    }
                }
            }
        }

        if (modificados > 0) {
            guardarPedidosLocales();
        }

        if (mostrarAviso) {
            alert(
                modificados > 0
                    ? `Se limpiaron los datos personales de ${modificados} pedido(s).`
                    : "No hay datos pendientes por limpiar."
            );
        }
    }

    function poblarSelectProductosPedido() {
        if (!selectPedidoProducto) return;

        selectPedidoProducto.innerHTML = `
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
            const clienteMostrar = esDatoClienteBorrado(p.cliente)
                ? `Cliente #${p.codigo || p.id}`
                : p.cliente;
            const resumenItems = Array.isArray(p.items) && p.items.length
                ? p.items.map(it => `${escapar(it.nombre)} (x${Number(it.cantidad) || 1})`).join(", ")
                : "Producto Skenzi Home";

            return `
                <article class="producto-admin-card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
                    <div class="producto-admin-info" style="flex:1 1 320px;min-width:0;">
                        <div>
                            <h3>Pedido #${escapar(p.codigo || p.id)} · ${escapar(clienteMostrar)}</h3>
                            <p>${resumenItems}</p>
                            <strong>${formatearPrecio(p.total)}</strong>
                            <p>Tel: ${escapar(p.telefono || "—")} · Ciudad: ${escapar(p.ciudad || "Cali")}</p>
                            <small>
                                Estado: <strong>${escapar(formatearEstadoUI(p.estado))}</strong>
                                · Pago: ${escapar(formatearMetodoPagoLegible(p.metodo_pago))}
                                ${infoFiel.esFiel ? ` · ⭐ ${escapar(infoFiel.etiqueta)}` : ""}
                            </small>
                        </div>
                    </div>
                    <div class="acciones-producto-admin" style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                        <button type="button" class="boton-editar-producto btn-ver-rotulo" data-id="${escapar(p.id)}">
                            Rótulo
                        </button>
                        <button type="button" class="boton-imprimir-etiqueta btn-ver-recibo" data-id="${escapar(p.id)}">
                            Recibo
                        </button>
                        <button type="button" class="boton-eliminar-producto btn-eliminar-venta-completa" data-id="${escapar(p.id)}">
                            Eliminar venta
                        </button>
                        ${p.datos_limpiados
                            ? `<button type="button" class="boton-secundario" disabled>Datos borrados</button>`
                            : `<button type="button" class="boton-eliminar-producto btn-borrar-datos-pedido" data-id="${escapar(p.id)}">Borrar datos</button>`
                        }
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

        listaPedidosEl.querySelectorAll(".btn-borrar-datos-pedido").forEach(btn => {
            btn.addEventListener("click", async e => {
                e.preventDefault();
                e.stopPropagation();
                const idBuscado = String(btn.dataset.id || "");
                const ped = pedidos.find(x => String(x.id) === idBuscado || String(x.codigo) === idBuscado);
                if (!ped) return;
                btn.disabled = true;
                const limpiado = await limpiarDatosPedidoIndividual(ped, true);
                btn.disabled = false;
                if (limpiado) {
                    mostrarPedidos();
                    actualizarMetricasYRanking();
                }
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
            `¿Eliminar definitivamente la venta #${ped.codigo || ped.id}?\n\nSe eliminará del historial y dejará de contar en las estadísticas. Esta acción no se puede deshacer.`
        );

        if (!confirmar) return;

        btn.disabled = true;
        btn.textContent = "ELIMINANDO...";

        try {
            let ventaRemota = null;

            // Buscar primero por el ID de Supabase.
            if (esUuidValido(ped.id)) {
                const { data, error } = await db
                    .from("ventas")
                    .select("id")
                    .eq("id", ped.id)
                    .maybeSingle();

                if (error) throw error;
                ventaRemota = data;
            }

            // Si no se encontró por ID, buscar por número de venta.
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

            // Si existe en Supabase, eliminar primero sus detalles.
            if (ventaRemota?.id) {
                const { error: errorDetalles } = await db
                    .from("detalles_venta")
                    .delete()
                    .eq("venta_id", ventaRemota.id);

                if (errorDetalles) throw errorDetalles;

                // Eliminar la venta y comprobar que sí fue eliminada.
                const { data: ventaEliminada, error: errorVenta } = await db
                    .from("ventas")
                    .delete()
                    .eq("id", ventaRemota.id)
                    .select("id");

                if (errorVenta) throw errorVenta;

                if (!ventaEliminada || ventaEliminada.length === 0) {
                    throw new Error(
                        "Supabase no confirmó la eliminación de la venta."
                    );
                }
            }

            // Quitar el pedido del historial local.
            pedidos = pedidos.filter(
                x => String(x.id) !== String(ped.id)
                    && String(x.codigo) !== String(ped.codigo)
            );

            guardarPedidosLocales();
            mostrarPedidos();
            actualizarMetricasYRanking();

            alert(
                `La venta #${ped.codigo || ped.id} fue eliminada definitivamente.`
            );

        } catch (err) {
            console.error("Error al eliminar la venta:", err);

            alert(
                "No se pudo eliminar la venta.\n\n" +
                (err.message || "Revisa los permisos de Supabase.")
            );

            btn.disabled = false;
            btn.textContent = "Eliminar venta";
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

        const destinatario = sanitizarTextoDocumento(ped.cliente, `Cliente #${ped.codigo || ped.id}`);
        const telefono = sanitizarTextoDocumento(ped.telefono, "—");
        const ciudad = sanitizarTextoDocumento(ped.ciudad, "Cali");
        const barrio = sanitizarTextoDocumento(ped.barrio, "");
        const direccionBase = sanitizarTextoDocumento(ped.direccion, "—");
        const direccion = barrio && !direccionBase.toLowerCase().includes(barrio.toLowerCase())
            ? `${direccionBase} — Barrio: ${barrio}`
            : direccionBase;
        const nota = sanitizarTextoDocumento(ped.nota, "");

        const items = Array.isArray(ped.items) && ped.items.length
            ? ped.items
            : [{ nombre: "Producto Skenzi Home", cantidad: 1, precio: Number(ped.total) || 0 }];

        const itemsTexto = items.map(it => {
            const cant = Number(it.cantidad) || 1;
            const unit = Number(it.precio) || 0;
            const sub = cant * unit;
            return `- ${it.nombre} (x${cant}) — Unit: ${formatearPrecio(unit)} | Subtotal: ${formatearPrecio(sub)}`;
        }).join("\n");

        const subtotalCalc = items.reduce(
            (acc, it) => acc + ((Number(it.cantidad) || 1) * (Number(it.precio) || 0)),
            0
        );
        const subtotal = Number(ped.subtotal) > 0 ? Number(ped.subtotal) : subtotalCalc;
        const domicilio = Number(ped.domicilio) || 0;
        const total = Number(ped.total) > 0 ? Number(ped.total) : (subtotal + domicilio);

        textoDocumentoActual = esRotulo
            ? [
                "SKENZI HOME — RÓTULO DE ENVÍO",
                `Pedido: #${ped.codigo || ped.id}`,
                `Destinatario: ${destinatario}`,
                `Teléfono: ${telefono}`,
                `Ciudad: ${ciudad}`,
                `Dirección: ${direccion}`,
                nota ? `Observación: ${nota}` : ""
            ].filter(Boolean).join("\n")
            : [
                "SKENZI HOME — RECIBO DE VENTA",
                `Pedido: #${ped.codigo || ped.id}`,
                `Cliente: ${destinatario}`,
                `Método de pago: ${formatearMetodoPagoLegible(ped.metodo_pago)}`,
                "Productos:",
                itemsTexto,
                `Subtotal: ${formatearPrecio(subtotal)}`,
                `Domicilio: ${formatearPrecio(domicilio)}`,
                `Total: ${formatearPrecio(total)}`
            ].filter(Boolean).join("\n");

        contenidoDocumento.innerHTML = `<pre style="white-space:pre-wrap;font-family:inherit;margin:0;line-height:1.5;">${escapar(textoDocumentoActual)}</pre>`;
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

    function abrirVentanaCrearVenta(productoPreseleccionadoId = "") {
        poblarSelectProductosPedido();
        prepararControlesFormularioPedido();
        envioEditadoManualmente = false;
        if (panelCrearVenta) panelCrearVenta.hidden = false;
        if (formNuevoPedido) formNuevoPedido.hidden = false;

        if (productoPreseleccionadoId && selectPedidoProducto) {
            selectPedidoProducto.value = String(productoPreseleccionadoId);
            selectPedidoProducto.dispatchEvent(new Event("change"));
        }
        actualizarSumaEnVivo();
        inputPedidoCliente?.focus();
    }

    window.SK_ABRIR_CREAR_VENTA = abrirVentanaCrearVenta;

    function cerrarVentanaCrearVenta() {
        if (formNuevoPedido) formNuevoPedido.reset();
        envioEditadoManualmente = false;
        if (avisoBarrioEl) avisoBarrioEl.textContent = "";
        if (listaSugerenciasClienteEl) {
            listaSugerenciasClienteEl.innerHTML = "";
            listaSugerenciasClienteEl.hidden = true;
        }
        if (listaSugerenciasBarrioEl) {
            listaSugerenciasBarrioEl.innerHTML = "";
            listaSugerenciasBarrioEl.hidden = true;
        }
        actualizarSumaEnVivo();
        if (panelCrearVenta) panelCrearVenta.hidden = true;
    }

    btnToggleNuevoPedido?.addEventListener("click", () => {
        if (panelCrearVenta && !panelCrearVenta.hidden) {
            cerrarVentanaCrearVenta();
        } else {
            abrirVentanaCrearVenta("");
        }
    });

    btnCerrarPanelCrearVenta?.addEventListener("click", cerrarVentanaCrearVenta);
    btnCancelarPedido?.addEventListener("click", cerrarVentanaCrearVenta);

    btnImprimirFormularioPedido?.addEventListener("click", () => {
        window.print();
    });

    btnLimpiarExpirados?.addEventListener("click", async () => {
        await purgarDatosClientesAntiguos(true, false);
        mostrarPedidos();
    });

    buscarPedido?.addEventListener("input", mostrarPedidos);
    filtroEstadoPedido?.addEventListener("change", mostrarPedidos);

    formNuevoPedido?.addEventListener("submit", async evento => {
        evento.preventDefault();

        const btnSubmitPedido = document.getElementById("guardar-pedido");
        const cliente = inputPedidoCliente?.value.trim();
        const telefono = inputPedidoTelefono?.value.trim();
        const ciudad = inputPedidoCiudad?.value.trim() || "Cali";
        const barrio = inputPedidoBarrio?.value.trim() || "";
        const direccion = inputPedidoDireccion?.value.trim();
        const productoId = selectPedidoProducto?.value;
        const cantidad = Math.max(1, Math.floor(Number(inputPedidoCantidad?.value) || 1));
        const domicilio = Math.max(0, Number(inputPedidoEnvio?.value) || 0);
        const metodoPagoRaw = document.getElementById("pedido-pago")?.value || "Contraentrega";
        const canalVenta = document.getElementById("pedido-canal")?.value || "WhatsApp";
        const nota = document.getElementById("pedido-nota")?.value.trim() || "";

        if (!cliente || !telefono || !direccion || !productoId) {
            alert("Completa los campos obligatorios del pedido.");
            return;
        }

        if (btnSubmitPedido) btnSubmitPedido.disabled = true;

        try {
            const prod = productos.find(p => String(p.id) === String(productoId));
            const precioUnitario = Number(prod?.precio_venta) || 0;
            const subtotal = precioUnitario * cantidad;
            const total = subtotal + domicilio;
            const codigo = `SK-${Date.now().toString().slice(-6)}`;
            const direccionCompleta = barrio ? `${direccion}, B/ ${barrio}` : direccion;

            const nuevoPedido = {
                id: codigo,
                codigo,
                origen: canalVenta === "Tienda web" ? "pagina" : "externo",
                canal: canalVenta,
                estado: "pendiente",
                creado_en: new Date().toISOString(),
                datos_limpiados: false,
                huella_cliente: generarHuellaCliente(cliente, telefono),
                cliente,
                telefono,
                ciudad,
                barrio,
                direccion: direccionCompleta,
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
                    canal: canalVenta.toLowerCase(),
                    cliente_nombre: cliente,
                    cliente_telefono: telefono,
                    cliente_direccion: `${direccionCompleta} (${ciudad})`,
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

                    const stockActual = Number(prod.existencias);
                    if (!Number.isNaN(stockActual)) {
                        const nuevoStock = Math.max(0, stockActual - cantidad);
                        await db
                            .from("productos")
                            .update({ existencias: nuevoStock })
                            .eq("id", prod.id);
                        await cargarProductos();
                    }
                }
            } catch (err) {
                console.warn("Guardado local de respaldo por error en BD:", err);
            }

            pedidos.unshift(nuevoPedido);
            guardarPedidosLocales();
            cerrarVentanaCrearVenta();
            mostrarPedidos();
            actualizarMetricasYRanking();

            const generarRotulo = confirm(
                `Venta #${codigo} registrada para ${cliente}.\n\n¿Deseas abrir el RÓTULO ahora? (Aceptar = Rótulo / Cancelar = Recibo)`
            );
            abrirDocumentoPedido(nuevoPedido, generarRotulo ? "rotulo" : "recibo");
        } finally {
            if (btnSubmitPedido) btnSubmitPedido.disabled = false;
        }
    });

    // ======================================
    // VENTAS Y RENDIMIENTO
    // ======================================

    function actualizarMetricasYRanking() {
        const ventasSemanaEl = document.getElementById("ventas-semana");
        const pedidosSemanaEl = document.getElementById("pedidos-semana");
        const ventasMesEl = document.getElementById("ventas-mes");
        const pedidosMesEl = document.getElementById("pedidos-mes");
        const ventasAnioEl = document.getElementById("ventas-anio");
        const pedidosAnioEl = document.getElementById("pedidos-anio");
        const domiciliosMesEl = document.getElementById("domicilios-mes");
        const cantDomiciliosMesEl = document.getElementById("cantidad-domicilios-mes");

        const estrellaNombreEl = document.getElementById("producto-estrella-nombre");
        const estrellaMetricasEl = document.getElementById("producto-estrella-metricas");
        const topMasVendidosEl = document.getElementById("top-mas-vendidos");
        const listaPorImpulsarEl = document.getElementById("lista-por-impulsar");

       const estadosQueCuentan = [
    "confirmado",
    "preparando",
    "despachado",
    "entregado"
];

const validos = pedidos.filter(p =>
    estadosQueCuentan.includes(normalizarEstadoDB(p.estado))
);
        const ahora = new Date();
        const hace7Dias = ahora.getTime() - (7 * 24 * 60 * 60 * 1000);
        const mesActual = ahora.getMonth();
        const anioActual = ahora.getFullYear();

        let sumSemana = 0, cntSemana = 0;
        let sumMes = 0, cntMes = 0;
        let sumAnio = 0, cntAnio = 0;
        let sumDomiciliosMes = 0, cntDomiciliosMes = 0;

        validos.forEach(p => {
            const costoDomicilio = Number(p.domicilio) || 0;
            const ventaProductos = Array.isArray(p.items) && p.items.length
                ? p.items.reduce((acc, it) => acc + ((Number(it.cantidad) || 1) * (Number(it.precio) || 0)), 0)
                : Math.max(0, (Number(p.total) || 0) - costoDomicilio);

            const f = new Date(p.creado_en || 0);
            if (!isNaN(f.getTime())) {
                if (f.getTime() >= hace7Dias) {
                    sumSemana += ventaProductos;
                    cntSemana += 1;
                }
                if (f.getFullYear() === anioActual && f.getMonth() === mesActual) {
                    sumMes += ventaProductos;
                    cntMes += 1;
                    if (costoDomicilio > 0) {
                        sumDomiciliosMes += costoDomicilio;
                        cntDomiciliosMes += 1;
                    }
                }
                if (f.getFullYear() === anioActual) {
                    sumAnio += ventaProductos;
                    cntAnio += 1;
                }
            }
        });

        if (ventasSemanaEl) ventasSemanaEl.textContent = formatearPrecio(sumSemana);
        if (pedidosSemanaEl) pedidosSemanaEl.textContent = `${cntSemana} pedido(s)`;
        if (ventasMesEl) ventasMesEl.textContent = formatearPrecio(sumMes);
        if (pedidosMesEl) pedidosMesEl.textContent = `${cntMes} pedido(s)`;
        if (ventasAnioEl) ventasAnioEl.textContent = formatearPrecio(sumAnio);
        if (pedidosAnioEl) pedidosAnioEl.textContent = `${cntAnio} pedido(s)`;
        if (domiciliosMesEl) domiciliosMesEl.textContent = formatearPrecio(sumDomiciliosMes);
        if (cantDomiciliosMesEl) cantDomiciliosMesEl.textContent = `${cntDomiciliosMes} envío(s)`;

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
    // INICIAR PANEL
    // ======================================

   (async () => {
    try {
        prepararControlesFormularioPedido();
        await cargarCategorias();
        await cargarProductos();
        await sincronizarPedidosYNotificaciones();
        await purgarDatosClientesAntiguos(false);
        actualizarMetricasYRanking();
        console.log("Panel administrativo SKENZI HOME iniciado.");
    } catch (error) {
        console.error("Error iniciando panel:", error);
        lista.innerHTML = `
            <p class="mensaje-admin">
                No se pudo iniciar el panel: ${escapar(error.message)}
            </p>
        `;
    }
})();

/* ==========================================
   CONSULTA RÁPIDA + CREAR VENTA FUSIONADOS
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

            setVal("producto-nombre", prod.nombre || "");
            setVal("producto-descripcion", prod.descripcion || "");
            setVal("producto-categoria", prod.categoria_id || "");
            setVal("producto-costo", prod.costo_compra ?? 0);
            setVal("producto-precio", prod.precio_venta ?? 0);
            setVal("producto-stock", Number(prod.existencias) || 0);
            setVal("producto-stock-minimo", Number(prod.stock_minimo) || 2);
            setVal("producto-codigo", prod.codigo_barras || "");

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
            const adicionales = Array.isArray(prod.imagenes_adicionales) ? prod.imagenes_adicionales : [];
            if (vistaAdicionales) {
                vistaAdicionales.innerHTML = adicionales.map(url =>
                    `<img src="${escaparSeguro(url)}" style="max-width:120px;max-height:120px;object-fit:contain">`
                ).join("");
            }

            if (msgProd) msgProd.textContent = "";
            if (btnGuardarProd) btnGuardarProd.textContent = "ACTUALIZAR PRODUCTO";
            modalProd.hidden = false;
        }

        function irACrearVentaConProducto(prod) {
            document.querySelector('.admin-tab[data-vista="vista-pedidos"]')?.click();
            setTimeout(() => {
                if (typeof window.SK_ABRIR_CREAR_VENTA === "function") {
                    window.SK_ABRIR_CREAR_VENTA(prod.id);
                } else {
                    document.getElementById("btn-toggle-nuevo-pedido")?.click();
                    const selectProd = document.getElementById("pedido-producto");
                    if (selectProd) {
                        selectProd.value = String(prod.id);
                        selectProd.dispatchEvent(new Event("change"));
                    }
                }
            }, 80);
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
                                <small>
                                    ${escaparSeguro(estadoStock)} · ${p.activo !== false ? "Activo" : "Inactivo"}
                                </small>
                            </div>
                        </div>
                        <div class="acciones-producto-admin">
                            <button
                                type="button"
                                class="boton-imprimir-etiqueta btn-vender-desde-consulta"
                                data-id="${escaparSeguro(p.id)}"
                            >
                                Crear venta
                            </button>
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

            resultadoConsultaPrecio.querySelectorAll(".btn-vender-desde-consulta").forEach(btn => {
                btn.addEventListener("click", async () => {
                    const prod = obtenerListaProductos().find(item => String(item.id) === String(btn.dataset.id));
                    if (!prod) return;
                    await detenerCamaraConsulta();
                    modalConsulta.hidden = true;
                    irACrearVentaConProducto(prod);
                });
            });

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
