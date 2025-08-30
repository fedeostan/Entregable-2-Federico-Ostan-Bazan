"use strict";

// ==========================
// Simulador de Carrito (DOM + Eventos + Storage)
// Entregable 2 - Federico Ostan Bazan
// Solo HTML + CSS + JS (sin librerías)
// ==========================

// ---- Configuración y claves de Storage
const STORAGE_KEYS = {
  productos: "e2_productos",
  carrito: "e2_carrito",
  idSecuencia: "e2_id_secuencia",
};

// ---- Utilidades de Storage
function guardarEnStorage(clave, valor) {
  localStorage.setItem(clave, JSON.stringify(valor));
}

function leerDeStorage(clave, defecto) {
  const crudo = localStorage.getItem(clave);
  if (!crudo) return defecto;
  try {
    return JSON.parse(crudo);
  } catch (e) {
    return defecto;
  }
}

// ---- Generador simple de IDs persistente
function generarId() {
  const actual = leerDeStorage(STORAGE_KEYS.idSecuencia, 0);
  const siguiente = Number(actual) + 1;
  guardarEnStorage(STORAGE_KEYS.idSecuencia, siguiente);
  return siguiente;
}

// ---- Funciones constructoras (requisito del entregable)
function Producto(id, nombre, categoria, precio) {
  this.id = id;
  this.nombre = nombre;
  this.categoria = categoria;
  this.precio = Number(precio);
}

Producto.prototype.formatoPrecio = function () {
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(this.precio);
  } catch (e) {
    return `$ ${this.precio.toFixed(2)}`;
  }
};

function ItemCarrito(producto, cantidad) {
  this.producto = producto; // objeto Producto
  this.cantidad = Number(cantidad);
}

ItemCarrito.prototype.subtotal = function () {
  return this.producto.precio * this.cantidad;
};

// ---- Estado en memoria
let productos = [];
let carrito = [];

// ---- Elementos del DOM
const elBuscar = document.getElementById("buscar");
const elCategoria = document.getElementById("categoria");
const elOrden = document.getElementById("orden");
const elGrid = document.getElementById("productos-grid");
const elEstadoProductos = document.getElementById("estado-productos");
const elFormAgregar = document.getElementById("form-agregar");
const elNuevoNombre = document.getElementById("nuevo-nombre");
const elNuevoCategoria = document.getElementById("nuevo-categoria");
const elNuevoPrecio = document.getElementById("nuevo-precio");
const elMensajeForm = document.getElementById("mensaje-form");
const elCarritoItems = document.getElementById("carrito-items");
const elTotalItems = document.getElementById("total-items");
const elTotalPrecio = document.getElementById("total-precio");
const elVaciarCarrito = document.getElementById("vaciar-carrito");
const elReiniciarDatos = document.getElementById("reiniciar-datos");

// ---- Datos por defecto (fallback si fetch falla)
const PRODUCTOS_PREDETERMINADOS = [
  new Producto(1, "Auriculares Bluetooth", "Tecnología", 35999),
  new Producto(2, "Lámpara de mesa", "Hogar", 19999),
  new Producto(3, "Remera básica", "Indumentaria", 8999),
  new Producto(4, "Botella térmica", "Hogar", 12999),
  new Producto(5, "Mouse inalámbrico", "Tecnología", 14999),
  new Producto(6, "Libro: Clean Code", "Libros", 25999),
];

// ---- Asincronía: carga de productos desde JSON (DOM + fetch)
async function cargarProductosIniciales() {
  // Primero revisar si hay productos del usuario en Storage
  const guardados = leerDeStorage(STORAGE_KEYS.productos, null);
  if (Array.isArray(guardados) && guardados.length > 0) {
    productos = guardados.map(
      (p) => new Producto(p.id, p.nombre, p.categoria, p.precio)
    );
    return;
  }

  // Si no hay, intentamos fetch al JSON local
  try {
    elEstadoProductos.textContent = "Cargando productos...";
    const resp = await fetch("./data/products.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("No se pudo cargar JSON");
    const data = await resp.json();
    productos = data.map(
      (p) => new Producto(p.id, p.nombre, p.categoria, p.precio)
    );
    guardarEnStorage(STORAGE_KEYS.productos, productos);
  } catch (_) {
    // Fallback
    productos = PRODUCTOS_PREDETERMINADOS;
    guardarEnStorage(STORAGE_KEYS.productos, productos);
  } finally {
    elEstadoProductos.textContent = "";
    poblarCategorias();
  }
}

// ---- Poblar select de categorías dinámicamente
function poblarCategorias() {
  const categorias = ["", ...new Set(productos.map((p) => p.categoria))];
  elCategoria.innerHTML = categorias
    .map((c) => `<option value="${c}">${c === "" ? "Todas" : c}</option>`)
    .join("");
}

// ---- Render de productos (DOM)
function renderProductos(lista) {
  if (!Array.isArray(lista) || lista.length === 0) {
    elGrid.innerHTML = "";
    elEstadoProductos.textContent = "No se encontraron productos.";
    return;
  }
  elEstadoProductos.textContent = "";

  const fragment = document.createDocumentFragment();
  lista.forEach((p) => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <h3>${p.nombre}</h3>
      <span class="chip">${p.categoria}</span>
      <div class="precio">${p.formatoPrecio()}</div>
      <div class="acciones">
        <button class="btn primary" data-accion="agregar" data-id="${
          p.id
        }">Agregar</button>
        <button class="btn" data-accion="detalle" data-id="${
          p.id
        }">Detalle</button>
      </div>
    `;
    fragment.appendChild(card);
  });
  elGrid.innerHTML = "";
  elGrid.appendChild(fragment);
}

// ---- Render del carrito (DOM)
function renderCarrito() {
  if (!Array.isArray(carrito) || carrito.length === 0) {
    elCarritoItems.innerHTML = '<p class="estado">Tu carrito está vacío.</p>';
    elTotalItems.textContent = "0";
    elTotalPrecio.textContent = formatearARS(0);
    return;
  }

  elCarritoItems.innerHTML = carrito
    .map((item) => {
      return `
        <div class="item" data-id="${item.producto.id}">
          <div>
            <div class="nombre">${item.producto.nombre}</div>
            <div class="categoria">${item.producto.categoria}</div>
          </div>
          <div>${formatearARS(item.producto.precio)}</div>
          <div class="controles">
            <button class="btn" data-accion="restar">−</button>
            <span class="cant">${item.cantidad}</span>
            <button class="btn" data-accion="sumar">+</button>
          </div>
          <div>
            <strong>${formatearARS(item.subtotal())}</strong>
            <button class="btn danger" style="margin-left:8px" data-accion="eliminar">x</button>
          </div>
        </div>
      `;
    })
    .join("");

  const { totalItems, totalPrecio } = calcularTotales();
  elTotalItems.textContent = String(totalItems);
  elTotalPrecio.textContent = formatearARS(totalPrecio);
}

// ---- Totales usando funciones de orden superior
function calcularTotales() {
  // reduce para sumar cantidades y precios
  const totalItems = carrito.reduce((acc, it) => acc + it.cantidad, 0);
  const totalPrecio = carrito.reduce((acc, it) => acc + it.subtotal(), 0);
  return { totalItems, totalPrecio };
}

function formatearARS(valor) {
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(Number(valor) || 0);
  } catch (e) {
    const n = Number(valor) || 0;
    return `$ ${n.toFixed(2)}`;
  }
}

// ---- Lógica de filtros y orden
function aplicarFiltrosYOrden() {
  const texto = (elBuscar.value || "").trim().toLowerCase();
  const cat = elCategoria.value || "";
  const ord = elOrden.value || "precio-asc";

  // Funciones de orden superior: composición de filtros
  const filtros = [];
  if (texto)
    filtros.push((arr) =>
      arr.filter((p) => p.nombre.toLowerCase().includes(texto))
    );
  if (cat) filtros.push((arr) => arr.filter((p) => p.categoria === cat));

  const ordenar = (arr) => {
    const copia = arr.slice();
    if (ord === "precio-asc") return copia.sort((a, b) => a.precio - b.precio);
    if (ord === "precio-desc") return copia.sort((a, b) => b.precio - a.precio);
    if (ord === "nombre-asc")
      return copia.sort((a, b) => a.nombre.localeCompare(b.nombre));
    if (ord === "nombre-desc")
      return copia.sort((a, b) => b.nombre.localeCompare(a.nombre));
    return copia;
  };

  // Componer filtros con reduce (función de orden superior)
  const resultado = ordenar(filtros.reduce((acc, fn) => fn(acc), productos));
  renderProductos(resultado);
}

// ---- Carrito: acciones
function agregarAlCarrito(idProducto) {
  const producto = productos.find((p) => p.id === Number(idProducto));
  if (!producto) return;
  const existente = carrito.find((it) => it.producto.id === producto.id);
  if (existente) {
    existente.cantidad += 1;
  } else {
    carrito.push(new ItemCarrito(producto, 1));
  }
  guardarEnStorage(STORAGE_KEYS.carrito, carrito);
  renderCarrito();
}

function eliminarDelCarrito(idProducto) {
  carrito = carrito.filter((it) => it.producto.id !== Number(idProducto));
  guardarEnStorage(STORAGE_KEYS.carrito, carrito);
  renderCarrito();
}

function cambiarCantidad(idProducto, delta) {
  const item = carrito.find((it) => it.producto.id === Number(idProducto));
  if (!item) return;
  item.cantidad = Math.max(1, item.cantidad + delta);
  guardarEnStorage(STORAGE_KEYS.carrito, carrito);
  renderCarrito();
}

function vaciarCarrito() {
  carrito = [];
  guardarEnStorage(STORAGE_KEYS.carrito, carrito);
  renderCarrito();
}

// ---- Alta de productos por formulario
function onAgregarProducto(e) {
  e.preventDefault();
  const nombre = (elNuevoNombre.value || "").trim();
  const categoria = (elNuevoCategoria.value || "").trim();
  const precio = Number(elNuevoPrecio.value);

  if (!nombre || !categoria || !(precio >= 0)) {
    mostrarMensajeForm("Completa nombre, categoría y un precio válido.");
    return;
  }

  const nuevo = new Producto(generarId(), nombre, categoria, precio);
  productos.push(nuevo);
  guardarEnStorage(STORAGE_KEYS.productos, productos);

  // Reset form UI
  elFormAgregar.reset();
  mostrarMensajeForm(`Producto "${nuevo.nombre}" agregado`);
  poblarCategorias();
  aplicarFiltrosYOrden();
}

function mostrarMensajeForm(texto) {
  elMensajeForm.textContent = texto;
  // Ocultar automáticamente
  setTimeout(() => {
    if (elMensajeForm.textContent === texto) elMensajeForm.textContent = "";
  }, 1800);
}

// ---- Reinicio de datos (borra Storage y vuelve a defaults)
function reiniciarDatos() {
  localStorage.removeItem(STORAGE_KEYS.productos);
  localStorage.removeItem(STORAGE_KEYS.carrito);
  localStorage.removeItem(STORAGE_KEYS.idSecuencia);
  productos = [];
  carrito = [];
  inicializar();
}

// ---- Delegación de eventos (DOM + eventos)
elGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-accion]");
  if (!btn) return;
  const accion = btn.dataset.accion;
  const id = btn.dataset.id;
  if (accion === "agregar") agregarAlCarrito(id);
});

elCarritoItems.addEventListener("click", (e) => {
  const cont = e.target.closest(".item");
  if (!cont) return;
  const id = cont.dataset.id;
  const accion = e.target.dataset.accion;
  if (accion === "sumar") cambiarCantidad(id, +1);
  if (accion === "restar") cambiarCantidad(id, -1);
  if (accion === "eliminar") eliminarDelCarrito(id);
});

// Entradas (con debounce para mejor UX)
function debounce(fn, espera) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), espera);
  };
}

elBuscar.addEventListener("input", debounce(aplicarFiltrosYOrden, 150));
elCategoria.addEventListener("change", aplicarFiltrosYOrden);
elOrden.addEventListener("change", aplicarFiltrosYOrden);

elFormAgregar.addEventListener("submit", onAgregarProducto);
elVaciarCarrito.addEventListener("click", vaciarCarrito);
elReiniciarDatos.addEventListener("click", reiniciarDatos);

// ---- Inicialización
async function inicializar() {
  await cargarProductosIniciales();
  carrito = (leerDeStorage(STORAGE_KEYS.carrito, []) || []).map(
    (it) =>
      new ItemCarrito(
        new Producto(
          it.producto.id,
          it.producto.nombre,
          it.producto.categoria,
          it.producto.precio
        ),
        it.cantidad
      )
  );
  aplicarFiltrosYOrden();
  renderCarrito();
}

document.addEventListener("DOMContentLoaded", inicializar);
