/* ==========================================
   SKENZI HOME — CATÁLOGO COCINA
   SUPABASE + CARRITO
   ========================================== */

"use strict";

const PRECIO_COCINA = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
});

let productosCocina = [];

function escaparCocina(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function normalizarTextoCocina(texto) {
    return String(texto || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

async function cargarCocina() {
    const galeria = document.getElementById("galeria-cocina");
    if (!galeria) return;

    try {
        const db = window.skenziDB;
        if (!db) {
            throw new Error("No existe conexión con Supabase.");
        }

        const { data: categoriasData, error: errorCats } = await db
            .from("categorias")
            .select("id, nombre");

        if (errorCats) {
            console.warn("No se pudieron cargar categorías para filtrar:", errorCats);
        }

        const idsCocina = new Set(
            (Array.isArray(categoriasData) ? categoriasData : [])
                .filter(cat => normalizarTextoCocina(cat.nombre).includes("cocina"))
                .map(cat => String(cat.id))
        );

        const { data, error } = await db
            .from("productos")
            .select(`
                id,
                nombre,
                descripcion,
                precio_venta,
                existencias,
                imagen_url,
                categoria_id,
                activo,
                creado_en
            `)
            .eq("activo", true)
            .order("creado_en", { ascending: false });

        if (error) throw error;

        productosCocina = (Array.isArray(data) ? data : []).filter(prod => {
            const porId = idsCocina.has(String(prod.categoria_id || ""));
            const porTexto = normalizarTextoCocina(prod.categoria_id || prod.categoria || "").includes("cocina");
            return porId || porTexto;
        });

        mostrarCocina();

        console.log(
            "SKENZI HOME — Productos de cocina:",
            productosCocina.length
        );
    } catch (error) {
        console.error("Error cargando cocina:", error);

        galeria.innerHTML = `
            <p class="mensaje-vacio">
                No fue posible cargar los productos.
                Intenta nuevamente más tarde.
            </p>
        `;
    }
}

function mostrarCocina() {
    const galeria = document.getElementById("galeria-cocina");
    if (!galeria) return;

    if (!productosCocina.length) {
        galeria.innerHTML = `
            <p class="mensaje-vacio">
                Próximamente tendremos productos de cocina.
            </p>
        `;
        return;
    }

    galeria.innerHTML = productosCocina.map(producto => {
        const precio = Number(producto.precio_venta) || 0;
        const existencias = Number(producto.existencias) || 0;

        const imagen = producto.imagen_url
            ? `
                <img
                    src="${escaparCocina(producto.imagen_url)}"
                    alt="${escaparCocina(producto.nombre)}"
                    loading="lazy"
                >
            `
            : `<div class="imagen-sin-producto">🛍️</div>`;

        return `
            <article class="producto-cocina">

                <a
                    href="producto.html?id=${encodeURIComponent(producto.id)}"
                    class="enlace-producto-cocina"
                >

                    <div class="imagen-producto-cocina">
                        ${imagen}
                    </div>

                    <div class="contenido-producto-cocina">

                        <h3>${escaparCocina(producto.nombre)}</h3>

                        <p class="descripcion">
                            ${escaparCocina(producto.descripcion)}
                        </p>

                        <p class="precio">
                            ${precio > 0
                                ? PRECIO_COCINA.format(precio)
                                : "Consultar precio"}
                        </p>

                    </div>

                </a>

                <div class="contenido-producto-cocina">

                    <button
                        type="button"
                        class="boton-agregar-cocina"
                        data-agregar-cocina="${escaparCocina(producto.id)}"
                        ${existencias <= 0 || precio <= 0 ? "disabled" : ""}
                    >
                        ${existencias > 0 && precio > 0
                            ? "Agregar al carrito"
                            : "No disponible"}
                    </button>

                </div>

            </article>
        `;
    }).join("");
}

function agregarCocina(id) {
    const producto = productosCocina.find(
        p => String(p.id) === String(id)
    );

    if (!producto) return;

    const carrito = JSON.parse(
        localStorage.getItem("skenzi_carrito") || "[]"
    );

    const existente = carrito.find(
        p => String(p.id) === String(id)
    );

    const stockMax = Number(producto.existencias) || 0;

    if (existente) {
        if (stockMax > 0 && existente.cantidad >= stockMax) {
            alert("No hay más unidades disponibles.");
            return;
        }
        existente.cantidad += 1;
    } else {
        carrito.push({
            id: producto.id,
            nombre: producto.nombre,
            precio: Number(producto.precio_venta) || 0,
            imagen: producto.imagen_url || "",
            cantidad: 1
        });
    }

    localStorage.setItem(
        "skenzi_carrito",
        JSON.stringify(carrito)
    );

    alert("¡Producto agregado al carrito!");
}

document.addEventListener("click", evento => {
    const boton = evento.target.closest("[data-agregar-cocina]");
    if (boton) {
        agregarCocina(boton.dataset.agregarCocina);
    }
});

window.cargarCocina = cargarCocina;
window.mostrarCocina = mostrarCocina;

document.addEventListener(
    "DOMContentLoaded",
    cargarCocina
);
