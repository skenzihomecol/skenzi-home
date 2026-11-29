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
                const domicilio = Number(v.costo_envio) || 0;
                const total = subtotalProductos + domicilio;
                const subtotal = subtotalProductos;

                const codigo = v.numero_venta != null
                    ? String(v.numero_venta)
                    : String(v.id || "").slice(0, 8);

                const fechaCreacion = v.fecha || v.creado_en || new Date().toISOString();
                const nombreCliente = v.cliente_nombre || "";
                const telCliente = v.cliente_telefono || "";
                const dirCliente = v.cliente_direccion || "";
                const yaLimpiado = !nombreCliente && !telCliente && !dirCliente;
                const huellaCliente = generarHuellaCliente(nombreCliente, telCliente);

                return {
                    id: String(v.id || codigo),
                    codigo,
                    origen: v.canal === "tienda" ? "pagina" : (v.canal || "supabase"),
                    estado: normalizarEstadoDB(v.estado_pedido),
                    creado_en: fechaCreacion,
                    datos_limpiados: yaLimpiado,
                    huella_cliente: huellaCliente,
                    cliente: yaLimpiado ? "Datos de cliente eliminados" : (nombreCliente || "Cliente tienda"),
                    telefono: yaLimpiado ? "—" : (telCliente || "—"),
                    ciudad: yaLimpiado ? "—" : "Cali",
                    barrio: "",
                    direccion: yaLimpiado ? "Datos personales eliminados" : (dirCliente || "—"),
                    nota: yaLimpiado ? "" : (v.notas || ""),
                    metodo_pago: v.metodo_pago || "contra_entrega",
                    subtotal,
                    domicilio,
                    total,
                    items
                };
            });
        } catch (error) {
            console.warn("No se pudieron cargar ventas desde Supabase:", error);
            return null;
        }
    }

    async function sincronizarPedidosYNotificaciones() {
        const localesAdmin = leerPedidosLocales();
        const entrantesTienda = leerNotificacionesTiendaLocales();
        const ventasSupabase = await cargarPedidosDesdeSupabase();

        const huellaPorIdOCodigo = new Map();
        [...localesAdmin, ...entrantesTienda].forEach(item => {
            const h = item.huella_cliente || generarHuellaCliente(item.cliente, item.telefono);
            if (h) {
                if (item.id) huellaPorIdOCodigo.set(`id:${String(item.id)}`, h);
                if (item.codigo) huellaPorIdOCodigo.set(`cod:${String(item.codigo)}`, h);
            }
        });

        const combinados = [];
        const vistosIdCodigo = new Set();
        const vistosFirma = new Set();

        const agregarPedido = (item, origenForzado = null) => {
            if (!item) return;
            const idStr = String(item.id || "").trim();
            const codStr = String(item.codigo || "").trim();
            const items = Array.isArray(item.items) ? item.items : [];
            const subtotalCalc = items.reduce(
                (acc, it) => acc + ((Number(it.cantidad) || 1) * (Number(it.precio) || 0)),
                0
            );
            const domicilio = Number(item.domicilio) || 0;
            const total = Number(item.total) > 0 ? Number(item.total) : (subtotalCalc + domicilio);
            const subtotal = Number(item.subtotal) > 0 ? Number(item.subtotal) : subtotalCalc;

            const fechaMs = new Date(item.creado_en || item.fecha || 0).getTime();
            const ventanaTiempo = Number.isFinite(fechaMs) && fechaMs > 0
                ? Math.floor(fechaMs / 120000)
                : 0;
            const firma = [
                String(item.cliente || "").trim().toLowerCase(),
                String(item.telefono || "").trim(),
                String(total),
                String(ventanaTiempo)
            ].join("|");

            if (idStr && vistosIdCodigo.has(`id:${idStr}`)) return;
            if (codStr && vistosIdCodigo.has(`cod:${codStr}`)) return;
            if (firma !== "||0|0" && vistosFirma.has(firma)) return;

            if (idStr) vistosIdCodigo.add(`id:${idStr}`);
            if (codStr) vistosIdCodigo.add(`cod:${codStr}`);
            if (firma !== "||0|0") vistosFirma.add(firma);

            const huellaRespaldo = huellaPorIdOCodigo.get(`id:${idStr}`)
                || huellaPorIdOCodigo.get(`cod:${codStr}`)
                || "";
            const huellaFinal = item.huella_cliente
                || generarHuellaCliente(item.cliente, item.telefono)
                || huellaRespaldo;

            combinados.push({
                id: idStr || codStr || String(Date.now()),
                codigo: codStr || idStr.slice(-6),
                origen: origenForzado || item.origen || "pagina",
                estado: normalizarEstadoDB(item.estado_pedido ?? item.estado),
                creado_en: item.creado_en || item.fecha || new Date().toISOString(),
                datos_limpiados: Boolean(item.datos_limpiados),
                huella_cliente: huellaFinal,
                cliente: item.cliente || "Cliente tienda",
                telefono: item.telefono || "—",
                ciudad: item.ciudad || "Cali",
                barrio: item.barrio || "",
                direccion: item.direccion || "—",
                nota: item.nota || "",
                metodo_pago: item.metodo_pago || "contra_entrega",
                subtotal,
                domicilio,
                total,
                items
            });
        };

        if (Array.isArray(ventasSupabase)) {
            ventasSupabase.forEach(v => agregarPedido(v, v.origen || "supabase"));
        }

        entrantesTienda.forEach(n => agregarPedido(n, "pagina"));
        localesAdmin.forEach(p => agregarPedido(p, p.origen || null));

        combinados.sort((a, b) => new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime());
        pedidos = combinados;
        guardarPedidosLocales();
    }

    async function borrarDatosPersonalesPedido(pedidoId) {
        const idx = pedidos.findIndex(item => String(item.id) === String(pedidoId));
        if (idx === -1) return;

        const ped = pedidos[idx];
        const confirmar = confirm(
            `¿Deseas borrar los datos personales (nombre, teléfono y dirección) del pedido #${ped.codigo}? Se conservará el historial de la venta y el reconocimiento de cliente fiel.`
        );
        if (!confirmar) return;

        const huellaConservada = ped.huella_cliente
            || generarHuellaCliente(ped.cliente, ped.telefono);

        if (esUuidValido(ped.id)) {
            try {
                const { error } = await db
                    .from("ventas")
                    .update({
                        cliente_nombre: null,
                        cliente_telefono: null,
                        cliente_direccion: null,
                        notas: null
                    })
                    .eq("id", ped.id);

                if (error) {
                    console.warn("No se pudieron limpiar los datos en Supabase:", error.message);
                }
            } catch (err) {
                console.warn("Error limpiando datos del cliente en Supabase:", err);
            }
        }

        pedidos[idx] = {
            ...ped,
            huella_cliente: huellaConservada,
            cliente: "Datos de cliente eliminados",
            telefono: "—",
            ciudad: "—",
            barrio: "",
            direccion: "Datos personales eliminados manualmente",
            nota: "",
            datos_limpiados: true
        };

        guardarPedidosLocales();
        mostrarNotificacionesTienda();
        mostrarPedidos();
        actualizarMetricasYRanking();
    }

    function purgarDatosClientesAntiguos(mostrarAviso = false) {
        const ahora = Date.now();
        let limpiados = 0;

        pedidos = pedidos.map(pedido => {
            const huellaConservada = pedido.huella_cliente
                || generarHuellaCliente(pedido.cliente, pedido.telefono);
            const creadaMs = new Date(pedido.creado_en || ahora).getTime();
            const supera48h = Number.isFinite(creadaMs) && (ahora - creadaMs) >= MS_48_HORAS;

            if (supera48h && !pedido.datos_limpiados) {
                limpiados++;
                return {
                    ...pedido,
                    huella_cliente: huellaConservada,
                    cliente: "Cliente eliminado (48h)",
                    telefono: "—",
                    ciudad: "—",
                    barrio: "",
                    direccion: "Datos eliminados automáticamente tras 2 días",
                    nota: "",
                    datos_limpiados: true
                };
            }
            return {
                ...pedido,
                huella_cliente: huellaConservada
            };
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

    async function actualizarEstadoPedido(pedidoId, nuevoEstadoRaw) {
        const ped = pedidos.find(item => String(item.id) === String(pedidoId));
        if (!ped) return;

        const estadoNormalizado = normalizarEstadoDB(nuevoEstadoRaw);
        ped.estado = estadoNormalizado;
        guardarPedidosLocales();

        if (esUuidValido(ped.id)) {
            try {
                const { error } = await db
                    .from("ventas")
                    .update({ estado_pedido: estadoNormalizado })
                    .eq("id", ped.id);

                if (error) {
                    console.warn("No se pudo actualizar estado en Supabase:", error.message);
                }
            } catch (err) {
                console.warn("Error actualizando estado en Supabase:", err);
            }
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
            p => normalizarEstadoDB(p.estado) === "pendiente"
        );

        if (!porConfirmar.length) {
            listaNotificacionesTiendaEl.innerHTML = `
                <p class="mensaje-admin">
                    No hay notificaciones de pedidos pendientes por confirmar.
                </p>
            `;
            return;
        }

        listaNotificacionesTiendaEl.innerHTML = porConfirmar.map(ped => {
            const itemsTexto = (ped.items || [])
                .map(i => `${escapar(i.nombre)} x${Number(i.cantidad) || 1}`)
                .join(", ") || "Productos Skenzi Home";
            const infoFiel = obtenerInfoClienteFiel(ped);

            return `
                <article class="producto-admin-card pedido-card">
                    <div class="producto-admin-info">
                        <div>
                            <strong>Notificación #${escapar(ped.codigo)}</strong>
                            <span class="badge-estado">${escapar(formatearEstadoUI(ped.estado))}</span>
                            ${infoFiel.esFiel ? `<span class="badge-estado badge-fiel">${escapar(infoFiel.etiqueta)}</span>` : ""}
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
                        ${!ped.datos_limpiados ? `
                            <button type="button" class="boton-eliminar-producto btn-borrar-datos-pedido" data-id="${escapar(ped.id)}">
                                Borrar datos
                            </button>
                        ` : ""}
                    </div>
                </article>
            `;
        }).join("");

        listaNotificacionesTiendaEl.querySelectorAll("[data-confirmar-pedido]").forEach(btn => {
            btn.addEventListener("click", () => {
                actualizarEstadoPedido(btn.dataset.confirmarPedido, "confirmado");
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

        listaNotificacionesTiendaEl.querySelectorAll(".btn-borrar-datos-pedido").forEach(btn => {
            btn.addEventListener("click", () => {
                borrarDatosPersonalesPedido(btn.dataset.id);
            });
        });
    }

    function mostrarPedidos() {
        if (!listaPedidosEl) return;

        const texto = (buscarPedido?.value || "").trim().toLowerCase();
        const estadoFiltro = filtroEstadoPedido?.value || "";

        const filtrados = pedidos.filter(ped => {
            const coincideTexto =
                !texto ||
                String(ped.codigo || "").toLowerCase().includes(texto) ||
                String(ped.cliente || "").toLowerCase().includes(texto) ||
                String(ped.telefono || "").toLowerCase().includes(texto);

            const coincideEstado =
                !estadoFiltro ||
                normalizarEstadoDB(ped.estado) === normalizarEstadoDB(estadoFiltro);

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
                .join(", ") || "Productos Skenzi Home";
            const estadoActual = normalizarEstadoDB(ped.estado);
            const infoFiel = obtenerInfoClienteFiel(ped);

            return `
                <article class="producto-admin-card pedido-card">
                    <div class="producto-admin-info">
                        <div>
                            <strong>Pedido #${escapar(ped.codigo)}</strong>
                            <span class="badge-estado">${escapar(formatearEstadoUI(estadoActual))}</span>
                            ${infoFiel.esFiel ? `<span class="badge-estado badge-fiel">${escapar(infoFiel.etiqueta)}</span>` : ""}
                            ${ped.datos_limpiados ? `<small> · Datos cliente borrados</small>` : `<small> · ${escapar(new Date(ped.creado_en).toLocaleString("es-CO"))}</small>`}
                            <h3>${escapar(ped.cliente)} · ${escapar(ped.telefono)}</h3>
                            <p>${escapar(ped.direccion)}${ped.barrio ? ` · ${escapar(ped.barrio)}` : ""} (${escapar(ped.ciudad)})</p>
                            <p><strong>Productos:</strong> ${itemsTexto}</p>
                            <strong>Total: ${formatearPrecio(ped.total)}</strong>
                        </div>
                    </div>

                    <div class="acciones-producto-admin">
                        <select class="select-estado-pedido" data-id="${escapar(ped.id)}">
                            ${ESTADOS_VALIDOS_DB.map(est => `
                                <option value="${est}" ${estadoActual === est ? "selected" : ""}>${escapar(ETIQUETAS_ESTADO[est])}</option>
                            `).join("")}
                        </select>

                        <button type="button" class="btn-rotulo" data-id="${escapar(ped.id)}">
                            Rótulo envío
                        </button>

                        <button type="button" class="btn-recibo" data-id="${escapar(ped.id)}">
                            Recibo
                        </button>

                        ${!ped.datos_limpiados ? `
                            <button type="button" class="boton-eliminar-producto btn-borrar-datos-pedido" data-id="${escapar(ped.id)}">
                                Borrar datos
                            </button>
                        ` : ""}
                    </div>
                </article>
            `;
        }).join("");

        listaPedidosEl.querySelectorAll(".select-estado-pedido").forEach(sel => {
            sel.addEventListener("change", () => {
                actualizarEstadoPedido(sel.dataset.id, sel.value);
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

        listaPedidosEl.querySelectorAll(".btn-borrar-datos-pedido").forEach(btn => {
            btn.addEventListener("click", () => {
                borrarDatosPersonalesPedido(btn.dataset.id);
            });
        });
    }

    // Registro manual de pedido desde el panel
    btnToggleNuevoPedido?.addEventListener("click", () => {
        if (!formNuevoPedido) return;
        formNuevoPedido.hidden = !formNuevoPedido.hidden;
    });

    btnCancelarPedido?.addEventListener("click", () => {
        if (!formNuevoPedido) return;
        formNuevoPedido.reset();
        formNuevoPedido.hidden = true;
    });

    formNuevoPedido?.addEventListener("submit", async evento => {
        evento.preventDefault();

        const cliente = document.getElementById("pedido-cliente")?.value.trim() || "";
        const telefono = document.getElementById("pedido-telefono")?.value.trim() || "";
        const ciudad = document.getElementById("pedido-ciudad")?.value.trim() || "Cali";
        const direccion = document.getElementById("pedido-direccion")?.value.trim() || "";
        const productoId = document.getElementById("pedido-producto")?.value || "";
        const cantidad = Math.max(1, Math.floor(Number(document.getElementById("pedido-cantidad")?.value) || 1));
        const metodoPagoRaw = document.getElementById("pedido-pago")?.value || "Contraentrega";
        const metodoPagoDB = normalizarMetodoPagoDB(metodoPagoRaw);
        const nota = document.getElementById("pedido-nota")?.value.trim() || "";

        const prod = productos.find(item => String(item.id) === String(productoId));
        if (!cliente || !telefono || !ciudad || !direccion || !prod) {
            alert("Completa todos los campos obligatorios y selecciona un producto.");
            return;
        }

        const precioUnitario = Number(prod.precio_venta) || 0;
        const costoUnitario = Number(prod.costo_compra) || 0;
        const subtotal = precioUnitario * cantidad;
        const total = subtotal;
        let codigo = "SK-" + String(Date.now()).slice(-6);
        let nuevoId = codigo;
        const huellaCliente = generarHuellaCliente(cliente, telefono);

        try {
            const { data: ventaInsertada, error: ventaError } = await db
                .from("ventas")
                .insert([{
                    canal: "admin",
                    cliente_nombre: cliente,
                    cliente_telefono: telefono,
                    cliente_direccion: direccion,
                    notas: nota || null,
                    metodo_pago: metodoPagoDB,
                    estado_pedido: "confirmado",
                    costo_envio: 0
                }])
                .select("id, numero_venta")
                .single();

            if (!ventaError && ventaInsertada?.id) {
                nuevoId = ventaInsertada.id;
                if (ventaInsertada.numero_venta != null) {
                    codigo = String(ventaInsertada.numero_venta);
                }
                await db.from("detalles_venta").insert([{
                    venta_id: ventaInsertada.id,
                    producto_id: prod.id,
                    nombre_producto: prod.nombre,
                    cantidad,
                    precio_unitario: precioUnitario,
                    costo_unitario: costoUnitario
                }]);
            }
        } catch (err) {
            console.warn("Pedido guardado localmente; error al enviar a Supabase:", err);
        }

        pedidos.unshift({
            id: String(nuevoId),
            codigo,
            origen: "admin",
            estado: "confirmado",
            creado_en: new Date().toISOString(),
            datos_limpiados: false,
            huella_cliente: huellaCliente,
            cliente,
            telefono,
            ciudad,
            barrio: "",
            direccion,
            nota,
            metodo_pago: metodoPagoDB,
            subtotal,
            domicilio: 0,
            total,
            items: [{
                producto_id: prod.id,
                nombre: prod.nombre,
                cantidad,
                precio: precioUnitario
            }]
        });

        guardarPedidosLocales();
        formNuevoPedido.reset();
        formNuevoPedido.hidden = true;
        mostrarNotificacionesTienda();
        mostrarPedidos();
        actualizarMetricasYRanking();
        alert(`Pedido #${codigo} registrado.`);
    });

    // Rótulo de envío para impresora térmica
    function construirTextoRotulo(ped) {
        const items = (ped.items || [])
            .map(i => `${i.nombre} x${Number(i.cantidad) || 1}`)
            .join(", ");

        return [
            "SKENZI HOME · ENVÍO",
            "Tel/WA: 3137541978 | Cali",
            `Pedido: #${ped.codigo}`,
            `Para: ${ped.cliente}`,
            ped.telefono && ped.telefono !== "—" ? `Cel: ${ped.telefono}` : "",
            `Ciudad/Barrio: ${ped.ciudad || "Cali"}${ped.barrio ? " - " + ped.barrio : ""}`,
            ped.direccion && ped.direccion !== "—" ? `Dir: ${ped.direccion}` : "",
            ped.nota ? `Nota: ${ped.nota}` : "",
            `Prod: ${items || "Productos Skenzi Home"}`,
            `Pago: ${formatearMetodoPagoLegible(ped.metodo_pago)} | Total: ${formatearPrecio(ped.total)}`,
            "Revisa tu pedido al recibir; ante cualquier novedad escríbenos por WhatsApp."
        ].filter(Boolean).join("\n");
    }

    // Recibo de pago para impresora térmica
    function construirTextoRecibo(ped) {
        const items = Array.isArray(ped.items) ? ped.items : [];
        const lineasItems = items.map(i => {
            const cant = Math.max(1, Number(i.cantidad) || 1);
            const unit = Number(i.precio) || 0;
            return `- ${i.nombre} (x${cant}) — ${formatearPrecio(cant * unit)}`;
        });

        const domicilio = Math.max(0, Number(ped.domicilio) || 0);
        const subtotalDesdeItems = items.reduce(
            (acc, i) => acc + ((Math.max(1, Number(i.cantidad) || 1)) * (Number(i.precio) || 0)),
            0
        );
        const subtotal = subtotalDesdeItems > 0
            ? subtotalDesdeItems
            : (Number(ped.subtotal) > 0 ? Number(ped.subtotal) : Math.max(0, (Number(ped.total) || 0) - domicilio));
        const total = Number(ped.total) > 0 ? Number(ped.total) : (subtotal + domicilio);

        const fechaTexto = ped.creado_en && !Number.isNaN(new Date(ped.creado_en).getTime())
            ? new Date(ped.creado_en).toLocaleString("es-CO")
            : new Date().toLocaleString("es-CO");

        return [
            "SKENZI HOME · RECIBO DE PAGO",
            "Tel/WA: 3137541978 | Cali",
            `Recibo: #${ped.codigo}`,
            `Fecha: ${fechaTexto}`,
            `Cliente: ${ped.cliente || "Cliente"}`,
            ped.telefono && ped.telefono !== "—" ? `Cel: ${ped.telefono}` : "",
            `Estado: ${formatearEstadoUI(ped.estado)}`,
            `Pago: ${formatearMetodoPagoLegible(ped.metodo_pago)}`,
            "----------------------",
            ...(lineasItems.length ? lineasItems : [`Total productos: ${formatearPrecio(subtotal)}`]),
            "----------------------",
            `Subtotal: ${formatearPrecio(subtotal)}`,
            domicilio > 0 ? `Domicilio: ${formatearPrecio(domicilio)}` : "Domicilio: $ 0",
            `TOTAL PAGADO: ${formatearPrecio(total)}`,
            "Conserve este recibo para cambios y garantías"
        ].filter(Boolean).join("\n");
    }

    function abrirDocumentoPedido(ped, tipo) {
        if (!modalDocumento || !contenidoDocumento) return;

        if (tipo === "rotulo") {
            etiquetaDocumento.textContent = "RÓTULO DE ENVÍO";
            tituloDocumentoActual = `Pedido #${ped.codigo}`;
            tituloDocumento.textContent = tituloDocumentoActual;
            textoDocumentoActual = construirTextoRotulo(ped);
        } else {
            etiquetaDocumento.textContent = "RECIBO DE PAGO";
            tituloDocumentoActual = `Recibo #${ped.codigo}`;
            tituloDocumento.textContent = tituloDocumentoActual;
            textoDocumentoActual = construirTextoRecibo(ped);
        }

        contenidoDocumento.innerHTML = `<pre class="texto-documento">${escapar(textoDocumentoActual)}</pre>`;
        modalDocumento.hidden = false;
    }

    function imprimirTextoEnVentana(textoPlano, tituloVentana = "Documento") {
        const ventana = window.open("", "_blank", "width=380,height=520");
        if (!ventana) return;

        const lineas = String(textoPlano || "").split("\n");
        const esRecibo = lineas.some(l => l.includes("SKENZI HOME · RECIBO"));

        const lineasHtml = lineas.map(linea => {
            if (linea.startsWith("SKENZI HOME ·")) {
                return `<div class="encabezado-doc">${escapar(linea)}</div>`;
            }
            if (linea.startsWith("TOTAL PAGADO:") || linea.startsWith("TOTAL:")) {
                return `<div class="total-doc">${escapar(linea)}</div>`;
            }
            if (esRecibo && linea.trim() === "Conserve este recibo para cambios y garantías") {
                return `<div class="pie-garantia">${escapar(linea)}</div>`;
            }
            return `<div class="linea-doc">${escapar(linea)}</div>`;
        }).join("");

        ventana.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>${escapar(tituloVentana)}</title>
                <style>
                    @page {
                        size: auto;
                        margin: 2mm 3mm;
                    }
                    html, body {
                        margin: 0;
                        padding: 0;
                        width: 100%;
                    }
                    body {
                        font-family: "Courier New", Courier, monospace;
                        font-size: 12px;
                        line-height: 1.3;
                        color: #000;
                        padding: 1mm 0;
                    }
                    .encabezado-doc {
                        font-weight: bold;
                        font-size: 12.5px;
                        text-align: center;
                        margin-bottom: 3px;
                    }
                    .linea-doc {
                        white-space: pre-wrap;
                        word-break: break-word;
                    }
                    .total-doc {
                        font-weight: bold;
                        font-size: 12.5px;
                        margin-top: 3px;
                    }
                    .pie-garantia {
                        margin-top: 6px;
                        padding-top: 4px;
                        border-top: 1px dashed #000;
                        font-size: 11px;
                        font-weight: bold;
                        text-align: center;
                    }
                </style>
            </head>
            <body>
                ${lineasHtml}
                <script>
                    window.onload = () => {
                        setTimeout(() => {
                            window.print();
                            window.close();
                        }, 150);
                    };
                <\/script>
            </body>
            </html>
        `);
        ventana.document.close();
    }

    btnCerrarDocumento?.addEventListener("click", () => {
        if (modalDocumento) modalDocumento.hidden = true;
    });

    btnCopiarDocumento?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(textoDocumentoActual);
            alert("Texto copiado al portapapeles.");
        } catch {
            alert("No se pudo copiar automáticamente.");
        }
    });

    btnImprimirDocumento?.addEventListener("click", () => {
        imprimirTextoEnVentana(textoDocumentoActual, tituloDocumentoActual);
    });

    btnImprimirFormularioPedido?.addEventListener("click", () => {
        window.print();
    });

    btnLimpiarExpirados?.addEventListener("click", () => {
        purgarDatosClientesAntiguos(true);
    });

    buscarPedido?.addEventListener("input", mostrarPedidos);
    filtroEstadoPedido?.addEventListener("change", mostrarPedidos);

    // ======================================
    // VENTAS POR PERÍODO Y RENDIMIENTO
    // ======================================

    function obtenerInicioPeriodo(periodo, ahoraMs) {
        const ahora = new Date(ahoraMs);
        if (periodo === "semana") {
            const dia = ahora.getDay();
            const diffLunes = (dia + 6) % 7;
            const inicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - diffLunes);
            return inicio.getTime();
        }
        if (periodo === "mes") {
            return new Date(ahora.getFullYear(), ahora.getMonth(), 1).getTime();
        }
        if (periodo === "anio") {
            return new Date(ahora.getFullYear(), 0, 1).getTime();
        }
        return 0;
    }

    function actualizarMetricasYRanking() {
        const ventasSemanaEl = document.getElementById("ventas-semana");
        const pedidosSemanaEl = document.getElementById("pedidos-semana");
        const ventasMesEl = document.getElementById("ventas-mes");
        const pedidosMesEl = document.getElementById("pedidos-mes");
        const ventasAnioEl = document.getElementById("ventas-anio");
        const pedidosAnioEl = document.getElementById("pedidos-anio");
        const estrellaNombreEl = document.getElementById("producto-estrella-nombre");
        const estrellaMetricasEl = document.getElementById("producto-estrella-metricas");
        const topMasVendidosEl = document.getElementById("top-mas-vendidos");
        const listaPorImpulsarEl = document.getElementById("lista-por-impulsar");

        if (!ventasSemanaEl && !topMasVendidosEl) return;

        const pedidosValidos = pedidos.filter(p => normalizarEstadoDB(p.estado) !== "cancelado");
        const ahoraMs = Date.now();
        const inicioSemana = obtenerInicioPeriodo("semana", ahoraMs);
        const inicioMes = obtenerInicioPeriodo("mes", ahoraMs);
        const inicioAnio = obtenerInicioPeriodo("anio", ahoraMs);

        const sumarPeriodo = desdeMs => {
            const listaPeriodo = pedidosValidos.filter(p => {
                const ms = new Date(p.creado_en || 0).getTime();
                return Number.isFinite(ms) && ms >= desdeMs;
            });
            const monto = listaPeriodo.reduce((acc, p) => acc + (Number(p.total) || 0), 0);
            return { monto, cantidad: listaPeriodo.length };
        };

        const sem = sumarPeriodo(inicioSemana);
        const mes = sumarPeriodo(inicioMes);
        const anio = sumarPeriodo(inicioAnio);

        if (ventasSemanaEl) ventasSemanaEl.textContent = formatearPrecio(sem.monto);
        if (pedidosSemanaEl) pedidosSemanaEl.textContent = `${sem.cantidad} pedido(s)`;
        if (ventasMesEl) ventasMesEl.textContent = formatearPrecio(mes.monto);
        if (pedidosMesEl) pedidosMesEl.textContent = `${mes.cantidad} pedido(s)`;
        if (ventasAnioEl) ventasAnioEl.textContent = formatearPrecio(anio.monto);
        if (pedidosAnioEl) pedidosAnioEl.textContent = `${anio.cantidad} pedido(s)`;

        const periodoRanking = filtroPeriodoRanking?.value || "mes";
        const desdeRanking = obtenerInicioPeriodo(periodoRanking, ahoraMs);

        const pedidosRanking = pedidosValidos.filter(p => {
            const ms = new Date(p.creado_en || 0).getTime();
            return Number.isFinite(ms) && ms >= desdeRanking;
        });

        const ventasPorProducto = new Map();

        pedidosRanking.forEach(ped => {
            (ped.items || []).forEach(item => {
                const clave = String(item.producto_id || item.nombre || "").toLowerCase();
                if (!clave) return;
                const cant = Number(item.cantidad) || 1;
                const ingreso = (Number(item.precio) || 0) * cant;
                const actual = ventasPorProducto.get(clave) || {
                    nombre: item.nombre || "Producto",
                    unidades: 0,
                    ingresos: 0
                };
                actual.unidades += cant;
                actual.ingresos += ingreso;
                ventasPorProducto.set(clave, actual);
            });
        });

        const rankingOrdenado = Array.from(ventasPorProducto.values())
            .sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos);

        if (estrellaNombreEl && estrellaMetricasEl) {
            if (rankingOrdenado.length) {
                estrellaNombreEl.textContent = rankingOrdenado[0].nombre;
                estrellaMetricasEl.textContent = `${rankingOrdenado[0].unidades} unidades · ${formatearPrecio(rankingOrdenado[0].ingresos)}`;
            } else {
                estrellaNombreEl.textContent = "Sin ventas aún";
                estrellaMetricasEl.textContent = "0 unidades · $0";
            }
        }

        if (topMasVendidosEl) {
            if (!rankingOrdenado.length) {
                topMasVendidosEl.innerHTML = `<p class="mensaje-admin">Sin ventas en este período.</p>`;
            } else {
                topMasVendidosEl.innerHTML = `<ul>${rankingOrdenado.slice(0, 5).map(r => `
                    <li><strong>${escapar(r.nombre)}</strong> — ${r.unidades} ud(s) · ${formatearPrecio(r.ingresos)}</li>
                `).join("")}</ul>`;
            }
        }

        if (listaPorImpulsarEl) {
            const sinOConPocasVentas = productos
                .map(prod => {
                    const stat = ventasPorProducto.get(String(prod.id).toLowerCase())
                        || ventasPorProducto.get(String(prod.nombre || "").toLowerCase());
                    return {
                        nombre: prod.nombre,
                        unidades: stat ? stat.unidades : 0
                    };
                })
                .sort((a, b) => a.unidades - b.unidades)
                .slice(0, 5);

            if (!sinOConPocasVentas.length) {
                listaPorImpulsarEl.innerHTML = `<p class="mensaje-admin">No hay productos registrados.</p>`;
            } else {
                listaPorImpulsarEl.innerHTML = `<ul>${sinOConPocasVentas.map(p => `
                    <li><strong>${escapar(p.nombre)}</strong> — ${p.unidades} venta(s)</li>
                `).join("")}</ul>`;
            }
        }
    }

    filtroPeriodoRanking?.addEventListener("change", actualizarMetricasYRanking);

    // ======================================
    // FILTROS DE INVENTARIO E INICIO
    // ======================================

    buscar?.addEventListener("input", mostrarProductos);
    filtro?.addEventListener("change", mostrarProductos);

    try {
        await cargarCategorias();
    } catch (error) {
        console.warn("No se pudieron cargar categorías:", error);
    }

    await cargarProductos();
    await sincronizarPedidosYNotificaciones();
    purgarDatosClientesAntiguos(false);
    mostrarNotificacionesTienda();
    mostrarPedidos();
    actualizarMetricasYRanking();
}
