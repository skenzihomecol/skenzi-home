/* ==========================================
   SKENZI HOME — PANEL ADMINISTRATIVO
   INVENTARIO + 3 FOTOGRAFÍAS + ETIQUETAS
   PEDIDOS / RÓTULOS / RECIBOS + VENTAS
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

    // Pestañas y nuevas secciones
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
    let productoEnEdicion = null;
    let textoDocumentoActual = "";
    let tituloDocumentoActual = "Documento";

    const BUCKET = "productos";
    const STORAGE_PEDIDOS = "skenzi_pedidos_admin";
    const STORAGE_PEDIDOS_TIENDA = "skenzi_pedidos_tienda";
    const MS_48_HORAS = 48 * 60 * 60 * 1000;
    const MAX_IMAGENES_ADICIONALES = 2;
    const MAX_TAMANO_IMAGEN = 5 * 1024 * 1024;
    const correoAutorizado = "hurtado03444@gmail.com";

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
            lista.innerHTML = "<p>No se pudo conectar con Supabase.</p>";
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

        if (existente && !productoEnEdicion) {
            actualizarEstadoLector(
                `Código ${codigo} ya existe en "${existente.nombre}" (stock: ${Number(existente.existencias) || 0}).`
            );
        } else {
            actualizarEstadoLector(`Código ${codigo} listo para guardar.`);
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
            actualizarEstadoLector("No se cargó el lector de cámara. Puedes escribir el código manual.");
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
            actualizarEstadoLector("Sin acceso a cámara. Puedes usar lector físico o escribir manual.");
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
        document.getElementById("total-productos").textContent =
            productos.length;

        document.getElementById("productos-publicados").textContent =
            productos.filter(p => p.activo === true).length;

        document.getElementById("productos-agotados").textContent =
            productos.filter(p => Number(p.existencias) <= 0).length;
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
                        p => p.id === boton.dataset.id
                    );
                    if (producto) imprimirEtiqueta(producto);
                });
            });

        lista.querySelectorAll(".boton-editar-producto")
            .forEach(boton => {
                boton.addEventListener("click", () => {
                    const p = productos.find(
                        item => item.id === boton.dataset.id
                    );

                    if (!p) return;

                    productoEnEdicion = p;
                    formulario.reset();

                    document.getElementById("producto-nombre").value = p.nombre || "";
                    document.getElementById("producto-descripcion").value = p.descripcion || "";
                    document.getElementById("producto-categoria").value = p.categoria_id || "";
                    document.getElementById("producto-proveedor").value = p.proveedor || "";
                    document.getElementById("producto-costo").value = p.costo_compra;
                    document.getElementById("producto-precio").value = p.precio_venta;
                    document.getElementById("producto-stock").value = p.existencias;
                    document.getElementById("producto-stock-minimo").value = p.stock_minimo;
                    document.getElementById("producto-codigo").value = p.codigo_barras || "";

                    document.getElementById("producto-activo").checked = !!p.activo;
                    document.getElementById("producto-publicado").checked = !!p.activo;
                    if (productoDestacado) {
                        productoDestacado.checked = !!p.es_destacado;
                    }
                    if (productoNovedad) {
                        productoNovedad.checked = !!p.es_novedad;
                    }
                    imagenPrincipal.value = "";
                    imagenesAdicionales.value = "";

                    vistaPrincipal.innerHTML = p.imagen_url
                        ? `<img src="${escapar(p.imagen_url)}" style="max-width:150px;max-height:150px;object-fit:contain">`
                        : "";

                    const adicionales = Array.isArray(p.imagenes_adicionales)
                        ? p.imagenes_adicionales : [];

                    vistaAdicionales.innerHTML = adicionales.map(url =>
                        `<img src="${escapar(url)}" style="max-width:120px;max-height:120px;object-fit:contain">`
                    ).join("");

                    actualizarEstadoLector("Listo para lector físico (PC), cámara (celular) o escritura manual.");
                    mensaje.textContent = "";
                    botonGuardar.textContent = "ACTUALIZAR PRODUCTO";
                    modal.hidden = false;
                });
            });

        lista.querySelectorAll(".boton-eliminar-producto")
            .forEach(boton => {
                boton.addEventListener("click", async () => {
                    const p = productos.find(
                        item => item.id === boton.dataset.id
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
            const proveedor = document.getElementById("producto-proveedor").value;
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
                .select(`
                    id,
                    numero_venta,
                    fecha,
                    creado_en,
                    canal,
                    cliente_nombre,
                    cliente_telefono,
                    cliente_direccion,
                    notas,
                    metodo_pago,
                    estado_pedido,
                    costo_envio
                `)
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
                    .select("venta_id, producto_id, nombre_producto, cantidad, precio_unitario, subtotal")
                    .in("venta_id", ventaIds);

                if (detallesError) {
                    console.warn("No se pudieron cargar detalles_venta:", detallesError);
                } else {
                    (detallesData || []).forEach(det => {
                        const actual = detallesPorVenta.get(det.venta_id) || [];
                        actual.push(det);
                        detallesPorVenta.set(det.venta_id, actual);
                    });
                }
            }

            return listaVentas.map(v => {
                const items = detallesPorVenta.get(v.id) || [];
                const primerItem = items[0] || {};
                const totalCalculado = items.reduce(
                    (acc, item) => acc + (Number(item.subtotal) || (Number(item.cantidad) || 0) * (Number(item.precio_unitario) || 0)),
                    0
                ) + (Number(v.costo_envio) || 0);

                return {
                    id: v.id,
                    codigo: v.numero_venta || String(v.id || "").slice(0, 8),
                    fecha: v.creado_en || v.fecha,
                    cliente: v.cliente_nombre || "",
                    telefono: v.cliente_telefono || "",
                    direccion: v.cliente_direccion || "",
                    nota: v.notas || "",
                    metodoPago: formatearMetodoPagoLegible(v.metodo_pago),
                    estado: normalizarEstadoDB(v.estado_pedido),
                    productoId: primerItem.producto_id || "",
                    productoNombre: primerItem.nombre_producto || "Producto",
                    cantidad: items.reduce((acc, item) => acc + (Number(item.cantidad) || 0), 0) || 1,
                    total: totalCalculado,
                    items
                };
            });
        } catch (error) {
            console.warn("No se pudieron cargar ventas desde Supabase:", error);
            return [];
        }
    }

    function poblarSelectProductosPedido() {
        const selectPedido = document.getElementById("pedido-producto");
        if (!selectPedido) return;
        const valorActual = selectPedido.value;
        selectPedido.innerHTML = `
            <option value="">Seleccionar producto del catálogo</option>
            ${productos.map(p => `
                <option value="${escapar(p.id)}">
                    ${escapar(p.nombre)} (${formatearPrecio(p.precio_venta)})
                </option>
            `).join("")}
        `;
        if (valorActual) {
            selectPedido.value = valorActual;
        }
    }

    async function sincronizarPedidosYNotificaciones() {
        const remotos = await cargarPedidosDesdeSupabase();
        const locales = leerPedidosLocales();
        pedidos = remotos.length ? remotos : locales;
        guardarPedidosLocales();
    }

    function purgarDatosClientesAntiguos(mostrarAviso = false) {
        const ahora = Date.now();
        let limpiados = 0;

        pedidos = pedidos.map(p => {
            const marcaTiempo = new Date(p.fecha || Date.now()).getTime();
            if (!Number.isNaN(marcaTiempo) && (ahora - marcaTiempo) > MS_48_HORAS) {
                if (p.cliente || p.telefono || p.direccion) {
                    limpiados++;
                    return {
                        ...p,
                        cliente: "Dato expirado (>48h)",
                        telefono: "",
                        direccion: ""
                    };
                }
            }
            return p;
        });

        guardarPedidosLocales();
        if (mostrarAviso) {
            alert(limpiados > 0
                ? `Se limpiaron datos personales de ${limpiados} pedido(s) con más de 48h.`
                : "No había datos personales de clientes con más de 48h por limpiar.");
        }
    }

    function mostrarNotificacionesTienda() {
        if (!listaNotificacionesTiendaEl) return;
        const entrantes = leerNotificacionesTiendaLocales();
        if (!entrantes.length) {
            listaNotificacionesTiendaEl.innerHTML = "";
        }
    }

    function mostrarPedidos() {
        if (!listaPedidosEl) return;
        const termino = (buscarPedido?.value || "").trim().toLowerCase();
        const estadoFiltro = (filtroEstadoPedido?.value || "").trim().toLowerCase();

        const filtrados = pedidos.filter(p => {
            const coincideTexto = !termino
                || String(p.codigo || "").toLowerCase().includes(termino)
                || String(p.cliente || "").toLowerCase().includes(termino)
                || String(p.telefono || "").toLowerCase().includes(termino);

            const coincideEstado = !estadoFiltro
                || formatearEstadoUI(p.estado).toLowerCase() === estadoFiltro
                || String(p.estado || "").toLowerCase() === estadoFiltro;

            return coincideTexto && coincideEstado;
        });

        if (!filtrados.length) {
            listaPedidosEl.innerHTML = `<p class="mensaje-admin">No hay pedidos para mostrar.</p>`;
            return;
        }

        listaPedidosEl.innerHTML = filtrados.map(p => `
            <article class="producto-admin-card">
                <div>
                    <h3>Pedido #${escapar(p.codigo)} — ${escapar(p.cliente || "Sin nombre")}</h3>
                    <p>${escapar(p.productoNombre)} × ${Number(p.cantidad) || 1} · <strong>${formatearPrecio(p.total)}</strong></p>
                    <small>Estado: ${escapar(formatearEstadoUI(p.estado))} · Pago: ${escapar(p.metodoPago || "Contraentrega")}</small>
                </div>
            </article>
        `).join("");
    }

    function actualizarMetricasYRanking() {
        const ventasSemanaEl = document.getElementById("ventas-semana");
        const ventasMesEl = document.getElementById("ventas-mes");
        const ventasAnioEl = document.getElementById("ventas-anio");
        const pedidosSemanaEl = document.getElementById("pedidos-semana");
        const pedidosMesEl = document.getElementById("pedidos-mes");
        const pedidosAnioEl = document.getElementById("pedidos-anio");

        const validos = pedidos.filter(p => normalizarEstadoDB(p.estado) !== "cancelado");
        const totalGeneral = validos.reduce((acc, p) => acc + (Number(p.total) || 0), 0);
        const totalCantidad = validos.length;

        if (ventasSemanaEl) ventasSemanaEl.textContent = formatearPrecio(totalGeneral);
        if (ventasMesEl) ventasMesEl.textContent = formatearPrecio(totalGeneral);
        if (ventasAnioEl) ventasAnioEl.textContent = formatearPrecio(totalGeneral);
        if (pedidosSemanaEl) pedidosSemanaEl.textContent = `${totalCantidad} pedido(s)`;
        if (pedidosMesEl) pedidosMesEl.textContent = `${totalCantidad} pedido(s)`;
        if (pedidosAnioEl) pedidosAnioEl.textContent = `${totalCantidad} pedido(s)`;
    }

    // ======================================
    // EVENTOS DE BÚSQUEDA, FILTROS Y PEDIDOS
    // ======================================

    buscar?.addEventListener("input", mostrarProductos);
    filtro?.addEventListener("change", mostrarProductos);
    buscarPedido?.addEventListener("input", mostrarPedidos);
    filtroEstadoPedido?.addEventListener("change", mostrarPedidos);
    filtroPeriodoRanking?.addEventListener("change", actualizarMetricasYRanking);

    btnLimpiarExpirados?.addEventListener("click", () => {
        purgarDatosClientesAntiguos(true);
        mostrarPedidos();
    });

    btnToggleNuevoPedido?.addEventListener("click", () => {
        if (formNuevoPedido) {
            formNuevoPedido.hidden = !formNuevoPedido.hidden;
        }
    });

    btnCancelarPedido?.addEventListener("click", () => {
        if (formNuevoPedido) {
            formNuevoPedido.hidden = true;
            formNuevoPedido.reset();
        }
    });

    btnCerrarDocumento?.addEventListener("click", () => {
        if (modalDocumento) modalDocumento.hidden = true;
    });

    btnCopiarDocumento?.addEventListener("click", async () => {
        if (!textoDocumentoActual) return;
        try {
            await navigator.clipboard.writeText(textoDocumentoActual);
            alert("Texto copiado.");
        } catch (_) {}
    });

    btnImprimirDocumento?.addEventListener("click", () => {
        window.print();
    });

    // ======================================
    // CARGA INICIAL
    // ======================================

    try {
        await cargarCategorias();
        await cargarProductos();
        await sincronizarPedidosYNotificaciones();
        purgarDatosClientesAntiguos(false);
    } catch (error) {
        console.error("Error inicializando el panel:", error);
    }
}
