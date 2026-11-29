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

    document.getElementById("correo-admin").textContent = usuario.email;

    document.getElementById("cerrar-sesion")
        ?.addEventListener("click", async () => {
            await db.auth.signOut();
            window.location.href = "login-admin.html";
        });

    // ======================================
    // NAVEGACIÓN ENTRE VISTAS / PESTAÑAS
    // ======================================

    function cambiarVista(idVista) {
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
            sincronizarNotificacionesTienda();
            purgarDatosClientesAntiguos(false);
            mostrarNotificacionesTienda();
            mostrarPedidos();
        } else if (idVista === "vista-ventas") {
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
    // PEDIDOS, RÓTULOS, RECIBOS Y LIMPIEZA 48H
    // ======================================

    function leerPedidosLocales() {
        try {
            const raw = localStorage.getItem(STORAGE_PEDIDOS);
            const parsed = JSON.parse(raw || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.error("Error leyendo pedidos:", error);
            return [];
        }
    }

    function guardarPedidosLocales() {
        localStorage.setItem(STORAGE_PEDIDOS, JSON.stringify(pedidos));
    }

    function sincronizarNotificacionesTienda() {
        try {
            const rawTienda = localStorage.getItem(STORAGE_PEDIDOS_TIENDA);
            const entrantes = JSON.parse(rawTienda || "[]");
            if (!Array.isArray(entrantes) || !entrantes.length) return;

            let huboCambios = false;
            entrantes.forEach(item => {
                const codigo = String(item.codigo || item.id || "").trim();
                const existe = pedidos.some(
                    p => String(p.id) === String(item.id) || (codigo && String(p.codigo) === codigo)
                );

                if (!existe) {
                    pedidos.unshift({
                        id: String(item.id || codigo || Date.now()),
                        codigo: codigo || String(Date.now()).slice(-6),
                        origen: "pagina",
                        estado: item.estado || "Por confirmar",
                        creado_en: item.creado_en || new Date().toISOString(),
                        datos_limpiados: false,
                        cliente: item.cliente || "Cliente tienda",
                        telefono: item.telefono || "—",
                        ciudad: item.ciudad || "Cali",
                        barrio: item.barrio || "",
                        direccion: item.direccion || "—",
                        nota: item.nota || "",
                        metodo_pago: item.metodo_pago || "Contraentrega",
                        subtotal: Number(item.subtotal) || Number(item.total) || 0,
                        domicilio: Number(item.domicilio) || 0,
                        total: Number(item.total) || 0,
                        items: Array.isArray(item.items) ? item.items : []
                    });
                    huboCambios = true;
                }
            });

            if (huboCambios) {
                guardarPedidosLocales();
            }
        } catch (error) {
            console.warn("Error sincronizando notificaciones de la tienda:", error);
        }
    }

    function purgarDatosClientesAntiguos(mostrarAviso = false) {
        const ahora = Date.now();
        let limpiados = 0;

        pedidos = pedidos.map(pedido => {
            const creadaMs = new Date(pedido.creado_en || ahora).getTime();
            const supera48h = (ahora - creadaMs) >= MS_48_HORAS;

            if (supera48h && !pedido.datos_limpiados) {
                limpiados++;
                return {
                    ...pedido,
                    cliente: "Cliente eliminado (48h)",
                    telefono: "—",
                    ciudad: "—",
                    barrio: "",
                    direccion: "Datos eliminados automáticamente tras 2 días",
                    nota: "",
                    datos_limpiados: true
                };
            }
            return pedido;
        });

        if (limpiados > 0) {
            guardarPedidosLocales();
        }

        if (mostrarAviso) {
            alert(
                limpiados > 0
                    ? `Se eliminaron los datos personales de ${limpiados} pedido(s) con más de 48 horas.`
                    : "No hay pedidos con más de 48 horas pendientes de limpieza."
            );
        }

        mostrarNotificacionesTienda();
        mostrarPedidos();
        actualizarMetricasYRanking();
    }

    function poblarSelectProductosPedido() {
        const selectProd = document.getElementById("pedido-producto");
        if (!selectProd) return;

        selectProd.innerHTML = `
            <option value="">Seleccionar producto del catálogo</option>
            ${productos.map(p => `
                <option value="${escapar(p.id)}">
                    ${escapar(p.nombre)} (${formatearPrecio(p.precio_venta)} · Stock: ${Number(p.existencias) || 0})
                </option>
            `).join("")}
        `;
    }

    function mostrarNotificacionesTienda() {
        if (!listaNotificacionesTiendaEl) return;

        const porConfirmar = pedidos.filter(
            p => p.origen === "pagina" && p.estado === "Por confirmar"
        );

        if (!porConfirmar.length) {
            listaNotificacionesTiendaEl.innerHTML = `
                <p class="mensaje-admin">
                    No hay notificaciones de pedidos por confirmar desde la página.
                </p>
            `;
            return;
        }

        listaNotificacionesTiendaEl.innerHTML = porConfirmar.map(ped => {
            const itemsTexto = (ped.items || [])
                .map(i => `${escapar(i.nombre)} x${Number(i.cantidad) || 1}`)
                .join(", ") || "Productos Skenzi Home";

            return `
                <article class="producto-admin-card pedido-card">
                    <div class="producto-admin-info">
                        <div>
                            <strong>Notificación #${escapar(ped.codigo)}</strong>
                            <span class="badge-estado">Por confirmar · Tienda</span>
                            <small> · ${escapar(new Date(ped.creado_en).toLocaleString("es-CO"))}</small>
                            <h3>${escapar(ped.cliente)} · ${escapar(ped.telefono)}</h3>
                            <p>${escapar(ped.direccion)}${ped.barrio ? ` · Barrio: ${escapar(ped.barrio)}` : ""} (${escapar(ped.ciudad)})</p>
                            <p><strong>Productos:</strong> ${itemsTexto}</p>
                            <strong>Total: ${formatearPrecio(ped.total)}</strong>
                        </div>
                    </div>

                    <div class="acciones-producto-admin">
                        <button type="button" class="boton-imprimir-etiqueta" data-confirmar-pedido="${escapar(ped.id)}">
                            Confirmar pedido
                        </button>
                        <button type="button" class="btn-rotulo" data-id="${escapar(ped.id)}">
                            Rótulo envío
                        </button>
                        <button type="button" class="btn-recibo" data-id="${escapar(ped.id)}">
                            Recibo
                        </button>
                    </div>
                </article>
            `;
        }).join("");

        listaNotificacionesTiendaEl.querySelectorAll("[data-confirmar-pedido]").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(item => String(item.id) === String(btn.dataset.confirmarPedido));
                if (ped) {
                    ped.estado = "Confirmado";
                    guardarPedidosLocales();
                    mostrarNotificacionesTienda();
                    mostrarPedidos();
                    actualizarMetricasYRanking();
                }
            });
        });

        listaNotificacionesTiendaEl.querySelectorAll(".btn-rotulo").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(item => String(item.id) === String(btn.dataset.id));
                if (ped) abrirDocumentoPedido(ped, "rotulo");
            });
        });

        listaNotificacionesTiendaEl.querySelectorAll(".btn-recibo").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(item => String(item.id) === String(btn.dataset.id));
                if (ped) abrirDocumentoPedido(ped, "recibo");
            });
        });
    }

    function mostrarPedidos() {
        if (!listaPedidosEl) return;

        const texto = (buscarPedido?.value || "").trim().toLowerCase();
        const estado = filtroEstadoPedido?.value || "";

        const filtrados = pedidos.filter(ped => {
            const coincideTexto =
                !texto ||
                String(ped.codigo || "").toLowerCase().includes(texto) ||
                String(ped.cliente || "").toLowerCase().includes(texto) ||
                String(ped.telefono || "").toLowerCase().includes(texto);

            const coincideEstado = !estado || ped.estado === estado;
            return coincideTexto && coincideEstado;
        });

        if (!filtrados.length) {
            listaPedidosEl.innerHTML = `
                <p class="mensaje-admin">
                    No hay pedidos registrados para mostrar.
                </p>
            `;
            return;
        }

        listaPedidosEl.innerHTML = filtrados.map(ped => {
            const itemsTexto = (ped.items || [])
                .map(i => `${escapar(i.nombre)} x${Number(i.cantidad) || 1}`)
                .join(", ");

            return `
                <article class="producto-admin-card pedido-card">
                    <div class="producto-admin-info">
                        <div>
                            <strong>Pedido #${escapar(ped.codigo)}</strong>
                            <span class="badge-estado">${escapar(ped.estado || "Pendiente")}</span>
                            ${ped.datos_limpiados ? `<small> · Datos cliente borrados (&gt;48h)</small>` : `<small> · ${escapar(new Date(ped.creado_en).toLocaleString("es-CO"))}</small>`}
                            <h3>${escapar(ped.cliente)} · ${escapar(ped.telefono)}</h3>
                            <p>${escapar(ped.direccion)}${ped.barrio ? ` · ${escapar(ped.barrio)}` : ""} (${escapar(ped.ciudad)})</p>
                            <p><strong>Productos:</strong> ${itemsTexto}</p>
                            <strong>Total: ${formatearPrecio(ped.total)}</strong>
                        </div>
                    </div>

                    <div class="acciones-producto-admin">
                        <select class="select-estado-pedido" data-id="${escapar(ped.id)}">
                            ${["Por confirmar", "Pendiente", "Confirmado", "Empacado", "Enviado", "Entregado"].map(est => `
                                <option value="${est}" ${ped.estado === est ? "selected" : ""}>${est}</option>
                            `).join("")}
                        </select>

                        <button type="button" class="btn-rotulo" data-id="${escapar(ped.id)}">
                            Rótulo envío
                        </button>

                        <button type="button" class="btn-recibo" data-id="${escapar(ped.id)}">
                            Recibo
                        </button>
                    </div>
                </article>
            `;
        }).join("");

        listaPedidosEl.querySelectorAll(".select-estado-pedido").forEach(sel => {
            sel.addEventListener("change", () => {
                const ped = pedidos.find(item => String(item.id) === String(sel.dataset.id));
                if (ped) {
                    ped.estado = sel.value;
                    guardarPedidosLocales();
                    mostrarNotificacionesTienda();
                    mostrarPedidos();
                }
            });
        });

        listaPedidosEl.querySelectorAll(".btn-rotulo").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(item => String(item.id) === String(btn.dataset.id));
                if (ped) abrirDocumentoPedido(ped, "rotulo");
            });
        });

        listaPedidosEl.querySelectorAll(".btn-recibo").forEach(btn => {
            btn.addEventListener("click", () => {
                const ped = pedidos.find(item => String(item.id) === String(btn.dataset.id));
                if (ped) abrirDocumentoPedido(ped, "recibo");
            });
        });
    }

    // Rótulo compacto para impresora térmica de 80 mm
    function construirTextoRotulo(ped) {
        const items = (ped.items || [])
            .map(i => `${i.nombre} x${Number(i.cantidad) || 1}`)
            .join(", ");

        return [
            "SKENZI HOME · ENVÍO",
            "Tel/WA: 3137541978 | Cali",
            `Pedido: #${ped.codigo}`,
            `Para: ${ped.cliente}`,
            `Cel: ${ped.telefono}`,
            `Ciudad/Barrio: ${ped.ciudad}${ped.barrio ? " - " + ped.barrio : ""}`,
            `Dir: ${ped.direccion}`,
            ped.nota ? `Nota: ${ped.nota}` : "",
            `Prod: ${items || "Productos Skenzi Home"}`,
            `Pago: ${ped.metodo_pago || "Contraentrega"} | Total: ${formatearPrecio(ped.total)}`
        ].filter(Boolean).join("\n");
    }

    function abrirDocumentoPedido(ped, tipo) {
        if (!modalDocumento || !contenidoDocumento) return;

        const items = Array.isArray(ped.items) ? ped.items : [];
        const lineasItems = items
            .map(i => `- ${i.nombre} (x${i.cantidad}) — ${formatearPrecio((Number(i.precio) || 0) * (Number(i.cantidad) || 1))}`)
            .join("\n");

        if (tipo === "rotulo") {
            etiquetaDocumento.textContent = "RÓTULO DE ENVÍO";
            tituloDocumentoActual = `Pedido #${ped.codigo}`;
            tituloDocumento.textContent = tituloDocumentoActual;
            textoDocumentoActual = construirTextoRotulo(ped);
        } else {
            etiquetaDocumento.textContent = "RECIBO DE VENTA";
            tituloDocumentoActual = `Recibo #${ped.codigo}`;
            tituloDocumento.textContent = tituloDocumentoActual;
            textoDocumentoActual = [
                "SKENZI HOME · RECIBO",
                `Pedido: #${ped.codigo}`,
                `Fecha: ${new Date(ped.creado_en).toLocaleString("es-CO")}`,
                `Cliente: ${ped.cliente}`,
                `Pago: ${ped.metodo_pago || "Contraentrega"}`,
                "----------------------",
                lineasItems || `Total: ${formatearPrecio(ped.total)}`,
                "----------------------",
                `TOTAL: ${formatearPrecio(ped.total)}`,
                "Gracias por tu compra"
            ].join("\n");
        }

        contenidoDocumento.innerHTML = `<pre class="texto-documento">${escapar(textoDocumentoActual)}</pre>`;
        modalDocumento.hidden = false;
    }
// Rótulo legible y compacto para impresora térmica de 80 mm
    function construirTextoRotulo(ped) {
        const items = (ped.items || [])
            .map(i => `${i.nombre} x${Number(i.cantidad) || 1}`)
            .join(", ");

        return [
            "SKENZI HOME · ENVÍO",
            "Tel/WA: 3137541978 | Cali",
            `Pedido: #${ped.codigo}`,
            `Para: ${ped.cliente}`,
            `Cel: ${ped.telefono}`,
            `Ciudad/Barrio: ${ped.ciudad}${ped.barrio ? " - " + ped.barrio : ""}`,
            `Dir: ${ped.direccion}`,
            ped.nota ? `Nota: ${ped.nota}` : "",
            `Prod: ${items || "Productos Skenzi Home"}`,
            `Pago: ${ped.metodo_pago || "Contraentrega"} | Total: ${formatearPrecio(ped.total)}`
        ].filter(Boolean).join("\n");
    }

    // Impresión térmica 80 mm con letra legible y menos espacio sobrante
    function imprimirTextoEnVentana(titulo, texto) {
        const win = window.open("", "_blank", "width=380,height=520");
        if (!win) {
            alert("Permite las ventanas emergentes para imprimir.");
            return;
        }

        const lineas = String(texto || "").split("\n");
        const htmlLineas = lineas.map((linea, idx) => {
            if (idx === 0) {
                return `<div class="rotulo-titulo">${escapar(linea)}</div>`;
            }
            const esDestacado =
                linea.startsWith("Pedido:") ||
                linea.startsWith("Para:") ||
                linea.startsWith("Dir:") ||
                linea.includes("Total:");
            return `<div class="${esDestacado ? "rotulo-destacado" : "rotulo-linea"}">${escapar(linea)}</div>`;
        }).join("");

        win.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>${escapar(titulo)}</title>
                <style>
                    @page {
                        size: 80mm auto;
                        margin: 1.5mm 2mm;
                    }
                    * {
                        box-sizing: border-box;
                    }
                    html, body {
                        margin: 0;
                        padding: 0;
                        width: 74mm;
                        height: auto;
                    }
                    body {
                        color: #000;
                        font-family: Arial, Helvetica, sans-serif;
                        padding: 1mm 0;
                    }
                    .rotulo-titulo {
                        font-size: 16px;
                        font-weight: 800;
                        text-align: center;
                        border-bottom: 1.5px solid #000;
                        padding-bottom: 3px;
                        margin-bottom: 5px;
                        letter-spacing: 0.5px;
                    }
                    .rotulo-linea {
                        font-size: 12.5px;
                        line-height: 1.28;
                        margin-bottom: 2px;
                        overflow-wrap: anywhere;
                    }
                    .rotulo-destacado {
                        font-size: 14px;
                        font-weight: 700;
                        line-height: 1.28;
                        margin: 3px 0;
                        overflow-wrap: anywhere;
                    }
                    @media screen {
                        body {
                            margin: 10px auto;
                            padding: 8px;
                            border: 1px dashed #999;
                        }
                    }
                </style>
            </head>
            <body>${htmlLineas}<script>
                window.onload = function () {
                    setTimeout(function () {
                        window.print();
                    }, 250);
                };
            <\/script></body>
            </html>
        `);
        win.document.close();
    }

    btnToggleNuevoPedido?.addEventListener("click", () => {
        if (!formNuevoPedido) return;
        poblarSelectProductosPedido();
        formNuevoPedido.hidden = !formNuevoPedido.hidden;
    });

    btnCancelarPedido?.addEventListener("click", () => {
        if (formNuevoPedido) {
            formNuevoPedido.reset();
            formNuevoPedido.hidden = true;
        }
    });

    btnImprimirFormularioPedido?.addEventListener("click", () => {
        const cliente = (document.getElementById("pedido-cliente")?.value || "").trim() || "Cliente";
        const telefono = (document.getElementById("pedido-telefono")?.value || "").trim() || "—";
        const ciudad = (document.getElementById("pedido-ciudad")?.value || "").trim() || "Cali";
        const direccion = (document.getElementById("pedido-direccion")?.value || "").trim() || "—";
        const prodId = document.getElementById("pedido-producto")?.value || "";
        const prod = productos.find(p => String(p.id) === String(prodId));
        const cantidad = Math.max(1, Number(document.getElementById("pedido-cantidad")?.value) || 1);
        const pago = document.getElementById("pedido-pago")?.value || "Contraentrega";
        const nota = (document.getElementById("pedido-nota")?.value || "").trim();
        const total = (Number(prod?.precio_venta) || 0) * cantidad;

        const borrador = construirTextoRotulo({
            codigo: "BORRADOR",
            cliente,
            telefono,
            ciudad,
            barrio: "",
            direccion,
            nota,
            metodo_pago: pago,
            total,
            items: [{ nombre: prod ? prod.nombre : "Producto", cantidad }]
        });

        imprimirTextoEnVentana("Rótulo de envío", borrador);
    });

    btnLimpiarExpirados?.addEventListener("click", () => {
        purgarDatosClientesAntiguos(true);
    });

    buscarPedido?.addEventListener("input", mostrarPedidos);
    filtroEstadoPedido?.addEventListener("change", mostrarPedidos);

    formNuevoPedido?.addEventListener("submit", async evento => {
        evento.preventDefault();

        const prodId = document.getElementById("pedido-producto").value;
        const cantidad = Math.max(1, Number(document.getElementById("pedido-cantidad").value) || 1);
        const prod = productos.find(p => String(p.id) === String(prodId));

        if (!prod) {
            alert("Selecciona un producto válido.");
            return;
        }

        const stockActual = Number(prod.existencias) || 0;
        if (stockActual < cantidad) {
            alert(`Stock insuficiente. Disponible: ${stockActual}`);
            return;
        }

        const precioUnitario = Number(prod.precio_venta) || 0;
        const nuevoStock = stockActual - cantidad;

        try {
            const { error } = await db
                .from("productos")
                .update({ existencias: nuevoStock })
                .eq("id", prod.id);

            if (error) throw error;

            const nuevoPedido = {
                id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
                codigo: "SK-" + String(Date.now()).slice(-6),
                origen: "manual",
                cliente: document.getElementById("pedido-cliente").value.trim(),
                telefono: document.getElementById("pedido-telefono").value.trim(),
                ciudad: document.getElementById("pedido-ciudad").value.trim(),
                barrio: "",
                direccion: document.getElementById("pedido-direccion").value.trim(),
                metodo_pago: document.getElementById("pedido-pago").value,
                nota: document.getElementById("pedido-nota").value.trim(),
                estado: "Confirmado",
                creado_en: new Date().toISOString(),
                datos_limpiados: false,
                items: [{
                    producto_id: prod.id,
                    nombre: prod.nombre,
                    cantidad,
                    precio: precioUnitario
                }],
                total: precioUnitario * cantidad
            };

            pedidos.unshift(nuevoPedido);
            guardarPedidosLocales();

            formNuevoPedido.reset();
            formNuevoPedido.hidden = true;

            await cargarProductos();
            mostrarNotificacionesTienda();
            mostrarPedidos();
            alert(`Pedido #${nuevoPedido.codigo} registrado y stock actualizado.`);

        } catch (error) {
            console.error("Error registrando pedido:", error);
            alert("No se pudo registrar el pedido: " + error.message);
        }
    });

    btnCerrarDocumento?.addEventListener("click", () => {
        if (modalDocumento) modalDocumento.hidden = true;
    });

    btnCopiarDocumento?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(textoDocumentoActual);
            alert("Copiado al portapapeles.");
        } catch {
            alert("Selecciona el texto y cópialo manualmente.");
        }
    });

    btnImprimirDocumento?.addEventListener("click", () => {
        imprimirTextoEnVentana(tituloDocumentoActual, textoDocumentoActual);
    });

    // ======================================
    // VENTAS (SEMANA / MES / AÑO) + RANKING
    // ======================================

    function obtenerInicioPeriodo(tipo) {
        const ahora = new Date();
        if (tipo === "semana") {
            const inicio = new Date(ahora);
            const dia = inicio.getDay() || 7;
            inicio.setDate(inicio.getDate() - (dia - 1));
            inicio.setHours(0, 0, 0, 0);
            return inicio.getTime();
        }
        if (tipo === "mes") {
            return new Date(ahora.getFullYear(), ahora.getMonth(), 1).getTime();
        }
        if (tipo === "anio") {
            return new Date(ahora.getFullYear(), 0, 1).getTime();
        }
        return 0;
    }

    function actualizarMetricasYRanking() {
        const elVentasSemana = document.getElementById("ventas-semana");
        const elPedidosSemana = document.getElementById("pedidos-semana");
        const elVentasMes = document.getElementById("ventas-mes");
        const elPedidosMes = document.getElementById("pedidos-mes");
        const elVentasAnio = document.getElementById("ventas-anio");
        const elPedidosAnio = document.getElementById("pedidos-anio");

        const inicioSemana = obtenerInicioPeriodo("semana");
        const inicioMes = obtenerInicioPeriodo("mes");
        const inicioAnio = obtenerInicioPeriodo("anio");

        let totalSemana = 0, cantSemana = 0;
        let totalMes = 0, cantMes = 0;
        let totalAnio = 0, cantAnio = 0;

        pedidos.forEach(ped => {
            const ms = new Date(ped.creado_en || 0).getTime();
            const monto = Number(ped.total) || 0;
            if (ms >= inicioSemana) { totalSemana += monto; cantSemana++; }
            if (ms >= inicioMes) { totalMes += monto; cantMes++; }
            if (ms >= inicioAnio) { totalAnio += monto; cantAnio++; }
        });

        if (elVentasSemana) elVentasSemana.textContent = formatearPrecio(totalSemana);
        if (elPedidosSemana) elPedidosSemana.textContent = `${cantSemana} pedido(s)`;
        if (elVentasMes) elVentasMes.textContent = formatearPrecio(totalMes);
        if (elPedidosMes) elPedidosMes.textContent = `${cantMes} pedido(s)`;
        if (elVentasAnio) elVentasAnio.textContent = formatearPrecio(totalAnio);
        if (elPedidosAnio) elPedidosAnio.textContent = `${cantAnio} pedido(s)`;

        const periodoSel = filtroPeriodoRanking?.value || "mes";
        const desdeMs = obtenerInicioPeriodo(periodoSel);

        const vendidosPorProd = new Map();
        pedidos.forEach(ped => {
            const ms = new Date(ped.creado_en || 0).getTime();
            if (ms < desdeMs) return;
            (ped.items || []).forEach(item => {
                const key = String(item.producto_id || item.nombre);
                const actual = vendidosPorProd.get(key) || { unidades: 0, ingresos: 0 };
                const cant = Number(item.cantidad) || 0;
                const prec = Number(item.precio) || 0;
                actual.unidades += cant;
                actual.ingresos += cant * prec;
                vendidosPorProd.set(key, actual);
            });
        });

        const estadisticas = productos.map(p => {
            const stat = vendidosPorProd.get(String(p.id)) || { unidades: 0, ingresos: 0 };
            return {
                id: p.id,
                nombre: p.nombre,
                stock: Number(p.existencias) || 0,
                unidades: stat.unidades,
                ingresos: stat.ingresos
            };
        });

        const ordenadosDesc = [...estadisticas].sort((a, b) => b.unidades - a.unidades);
        const estrella = ordenadosDesc[0];

        const elEstrellaNombre = document.getElementById("producto-estrella-nombre");
        const elEstrellaMetricas = document.getElementById("producto-estrella-metricas");
        const elTopMasVendidos = document.getElementById("top-mas-vendidos");
        const elPorImpulsar = document.getElementById("lista-por-impulsar");

        if (estrella && estrella.unidades > 0) {
            if (elEstrellaNombre) elEstrellaNombre.textContent = estrella.nombre;
            if (elEstrellaMetricas) {
                elEstrellaMetricas.textContent = `${estrella.unidades} unidad(es) vendida(s) · ${formatearPrecio(estrella.ingresos)}`;
            }
        } else {
            if (elEstrellaNombre) elEstrellaNombre.textContent = "Sin ventas en el período";
            if (elEstrellaMetricas) elEstrellaMetricas.textContent = "0 unidades · $ 0";
        }

        if (elTopMasVendidos) {
            const top5 = ordenadosDesc.filter(x => x.unidades > 0).slice(0, 5);
            elTopMasVendidos.innerHTML = top5.length
                ? `<ul>${top5.map(x => `<li><strong>${escapar(x.nombre)}</strong> — ${x.unidades} uds (${formatearPrecio(x.ingresos)})</li>`).join("")}</ul>`
                : `<p class="mensaje-admin">Aún no hay ventas registradas en este rango.</p>`;
        }

        if (elPorImpulsar) {
            const impulsar = [...estadisticas]
                .sort((a, b) => a.unidades - b.unidades || b.stock - a.stock)
                .slice(0, 6);

            elPorImpulsar.innerHTML = impulsar.length
                ? `<ul>${impulsar.map(x => `<li><strong>${escapar(x.nombre)}</strong> — ${x.unidades} venta(s) · Stock: ${x.stock}</li>`).join("")}</ul>`
                : `<p class="mensaje-admin">Sin productos para mostrar.</p>`;
        }
    }

    filtroPeriodoRanking?.addEventListener("change", actualizarMetricasYRanking);

    // ======================================
    // FORMATO DE PRECIO Y PROTECCIÓN HTML
    // ======================================

    function formatearPrecio(valor) {
        return "$ " + Number(valor || 0).toLocaleString("es-CO");
    }

    function escapar(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[caracter]);
    }

    // ======================================
    // PREVISUALIZAR FOTOGRAFÍAS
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

    // ======================================
    // VALIDAR Y SUBIR FOTOGRAFÍAS
    // ======================================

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
            .replace(/[^a-z0-9]/g, "");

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

        return { ruta, url: data.publicUrl };
    }

    async function limpiarImagenesSubidas(rutas) {
        if (!rutas.length) return;
        const { error } = await db.storage
            .from(BUCKET)
            .remove(rutas);

        if (error) {
            console.error("No se pudieron limpiar las imágenes:", error);
        }
    }

    // ======================================
    // ABRIR / CERRAR FORMULARIO DE PRODUCTO
    // ======================================

    function abrirFormularioProducto() {
        productoEnEdicion = null;
        botonGuardar.textContent = "GUARDAR PRODUCTO";
        formulario.reset();

        document.getElementById("producto-stock").value = 0;
        document.getElementById("producto-stock-minimo").value = 2;
        document.getElementById("producto-activo").checked = true;
        document.getElementById("producto-publicado").checked = false;
        if (productoDestacado) productoDestacado.checked = false;
        if (productoNovedad) productoNovedad.checked = false;

        imagenPrincipal.value = "";
        imagenesAdicionales.value = "";
        vistaPrincipal.innerHTML = "";
        vistaAdicionales.innerHTML = "";
        mensaje.textContent = "";

        modal.hidden = false;
    }

    botonNuevo?.addEventListener("click", abrirFormularioProducto);

    function cerrarFormularioProducto() {
        modal.hidden = true;
    }

    botonCerrar?.addEventListener("click", cerrarFormularioProducto);
    botonCancelar?.addEventListener("click", cerrarFormularioProducto);

    formulario.addEventListener("submit", async evento => {
        evento.preventDefault();
        const rutasSubidas = [];

        mensaje.style.color = "#A34E43";
        mensaje.textContent = "";

        botonGuardar.disabled = true;
        botonGuardar.textContent = productoEnEdicion
            ? "ACTUALIZANDO..."
            : "GUARDANDO...";

        try {
            const archivoPrincipal = imagenPrincipal.files?.[0];
            const archivosAdicionales = Array.from(imagenesAdicionales.files || []);

            if (!productoEnEdicion && !archivoPrincipal) {
                throw new Error("Selecciona la fotografía principal.");
            }

            if (archivosAdicionales.length > 2) {
                throw new Error("Solo puedes subir dos fotografías adicionales.");
            }

            const categoriaId = document.getElementById("producto-categoria").value;
            const proveedor = document.getElementById("producto-proveedor").value;

            if (!proveedor) {
                throw new Error("Selecciona un proveedor.");
            }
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

            let imagenUrl = productoEnEdicion?.imagen_url || null;

            if (archivoPrincipal) {
                mensaje.textContent = "Subiendo fotografía principal...";
                const principal = await subirImagen(archivoPrincipal);
                rutasSubidas.push(principal.ruta);
                imagenUrl = principal.url;
            }

            let urlsAdicionales = Array.isArray(productoEnEdicion?.imagenes_adicionales)
                ? [...productoEnEdicion.imagenes_adicionales]
                : [];

            if (archivosAdicionales.length > 0) {
                urlsAdicionales = [];
                for (let i = 0; i < archivosAdicionales.length; i++) {
                    mensaje.textContent = `Subiendo fotografía adicional ${i + 1}...`;
                    const resultado = await subirImagen(archivosAdicionales[i]);
                    rutasSubidas.push(resultado.ruta);
                    urlsAdicionales.push(resultado.url);
                }
            }

            const activo =
                document.getElementById("producto-activo").checked &&
                document.getElementById("producto-publicado").checked;

            const datosProducto = {
                nombre: document.getElementById("producto-nombre").value.trim(),
                descripcion: document.getElementById("producto-descripcion").value.trim(),
                categoria_id: categoriaId,
                proveedor: proveedor,
                costo_compra: costo,
                precio_venta: precio,
                existencias: existencias,
                stock_minimo: stockMinimo,
                codigo_barras: document.getElementById("producto-codigo").value.trim() || null,
                imagen_url: imagenUrl,
                imagenes_adicionales: urlsAdicionales,
                activo: activo,
                es_novedad: productoNovedad?.checked ?? false,
                es_destacado: productoDestacado?.checked ?? false,
                en_oferta: productoEnEdicion?.en_oferta ?? false
            };

            mensaje.textContent = productoEnEdicion
                ? "Actualizando producto..."
                : "Guardando producto...";

            let resultado;

            if (productoEnEdicion) {
                resultado = await db
                    .from("productos")
                    .update(datosProducto)
                    .eq("id", productoEnEdicion.id);
            } else {
                resultado = await db
                    .from("productos")
                    .insert([datosProducto]);
            }

            if (resultado.error) {
                throw resultado.error;
            }

            if (datosProducto.es_destacado) {
                let consulta = db
                    .from("productos")
                    .update({ es_destacado: false })
                    .eq("es_destacado", true);

                if (productoEnEdicion) {
                    consulta = consulta.neq("id", productoEnEdicion.id);
                }

                const { error: errorDestacados } = await consulta;
                if (errorDestacados) throw errorDestacados;
            }

            mensaje.style.color = "#394E3C";
            mensaje.textContent = productoEnEdicion
                ? "¡Producto actualizado correctamente!"
                : "¡Producto guardado correctamente!";

            productoEnEdicion = null;
            await cargarProductos();

            formulario.reset();
            imagenPrincipal.value = "";
            imagenesAdicionales.value = "";
            vistaPrincipal.innerHTML = "";
            vistaAdicionales.innerHTML = "";

            setTimeout(() => {
                cerrarFormularioProducto();
            }, 1200);

        } catch (error) {
            console.error("Error guardando producto:", error);
            await limpiarImagenesSubidas(rutasSubidas);
            mensaje.style.color = "#A34E43";
            mensaje.textContent = "No se pudo guardar: " + error.message;
        } finally {
            botonGuardar.disabled = false;
            botonGuardar.textContent = "GUARDAR PRODUCTO";
        }
    });

    // ======================================
    // BÚSQUEDA Y FILTROS
    // ======================================

    buscar?.addEventListener("input", mostrarProductos);
    filtro?.addEventListener("change", mostrarProductos);

    // ======================================
    // IMPRIMIR ETIQUETA POS-80C
    // ======================================

    function imprimirEtiqueta(producto) {

        if (typeof JsBarcode === "undefined") {
            alert("No se ha cargado el generador de códigos de barras.");
            return;
        }

        const codigo = producto.codigo_barras ||
            ("SH" + producto.id.replace(/-/g, "").substring(0, 10)).toUpperCase();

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
                    @page { size: 80mm auto; margin: 2mm; }
                    * { box-sizing: border-box; }
                    body { width: 72mm; margin: 0 auto; padding: 2mm 0; color: #111; font-family: Arial, sans-serif; text-align: center; }
                    .marca { font-size: 16px; font-weight: bold; letter-spacing: 2px; }
                    .producto { font-size: 14px; font-weight: bold; margin: 6px 0 4px; overflow-wrap: anywhere; }
                    .referencia { font-size: 10.5px; margin-bottom: 6px; }
                    .precio { font-size: 22px; font-weight: bold; margin: 6px 0; }
                    .barcode { width: 100%; height: auto; max-height: 60px; }
                    .pie { font-size: 10px; margin-top: 6px; }
                    @media screen { body { padding: 10px; } }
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
                        setTimeout(function() { window.print(); }, 300);
                    };
                <\/script>
            </body>
            </html>
        `);

        ventana.document.close();
    }

    // ======================================
    // INICIAR PANEL
    // ======================================

    try {
        pedidos = leerPedidosLocales();
        sincronizarNotificacionesTienda();
        purgarDatosClientesAntiguos(false);

        await cargarCategorias();
        await cargarProductos();

        mostrarNotificacionesTienda();
        mostrarPedidos();

        console.log("Panel administrativo SKENZI HOME iniciado.");

    } catch (error) {
        console.error("Error iniciando panel:", error);
        lista.innerHTML = `
            <p class="mensaje-admin">
                No se pudo iniciar el panel:
                ${escapar(error.message)}
            </p>
        `;
    }
}
