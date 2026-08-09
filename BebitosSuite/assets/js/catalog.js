/* ==========================================================================
   App.Categorias / App.Tallas / App.Productos / App.Variantes — Fase 3.
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  // ---------------------------------------------------------------- Tallas
  const TALLAS_INICIALES = ["0", "1", "2", "3", "4", "6", "8", "10", "12", "14", "16"];

  async function seedTallas() {
    const existentes = await DB().getAll("tallas");
    if (existentes.length > 0) return;
    for (let i = 0; i < TALLAS_INICIALES.length; i++) {
      await DB().add("tallas", { nombre: TALLAS_INICIALES[i], orden: i, activa: true });
    }
  }

  const Tallas = {
    async listar(soloActivas) {
      const all = await DB().getAll("tallas");
      const filtradas = soloActivas ? all.filter((t) => t.activa !== false) : all;
      return filtradas.sort((a, b) => (a.orden || 0) - (b.orden || 0));
    },
    async crear(nombre) {
      const all = await DB().getAll("tallas");
      const id = await DB().add("tallas", { nombre, orden: all.length, activa: true });
      await Audit().registrar("talla.creada", "tallas", id, { nombre });
      return id;
    },
    async editar(id, nombre) {
      const t = await DB().get("tallas", id);
      if (!t) throw new Error("Talla no encontrada.");
      t.nombre = nombre;
      await DB().put("tallas", t);
      await Audit().registrar("talla.editada", "tallas", id, { nombre });
    },
    async setActiva(id, activa) {
      const t = await DB().get("tallas", id);
      if (!t) throw new Error("Talla no encontrada.");
      t.activa = activa;
      await DB().put("tallas", t);
      await Audit().registrar(activa ? "talla.activada" : "talla.desactivada", "tallas", id, {});
    },
  };

  // ------------------------------------------------------------ Categorías
  const CATEGORIAS_INICIALES = ["PRIMERA COMUNIÓN", "BAUTIZO", "TRAJES", "ACCESORIOS", "CALZADO"];

  async function seedCategorias() {
    const existentes = await DB().getAll("categorias");
    if (existentes.length > 0) return;
    for (let i = 0; i < CATEGORIAS_INICIALES.length; i++) {
      await DB().add("categorias", { nombre: CATEGORIAS_INICIALES[i], descripcion: "", orden: i, activa: true });
    }
  }

  const Categorias = {
    async listar(soloActivas) {
      const all = await DB().getAll("categorias");
      const filtradas = soloActivas ? all.filter((c) => c.activa !== false) : all;
      return filtradas.sort((a, b) => (a.orden || 0) - (b.orden || 0));
    },
    async crear({ nombre, descripcion }) {
      const all = await DB().getAll("categorias");
      const id = await DB().add("categorias", { nombre, descripcion: descripcion || "", orden: all.length, activa: true });
      await Audit().registrar("categoria.creada", "categorias", id, { nombre });
      return id;
    },
    async editar(id, cambios) {
      const c = await DB().get("categorias", id);
      if (!c) throw new Error("Categoría no encontrada.");
      Object.assign(c, cambios);
      await DB().put("categorias", c);
      await Audit().registrar("categoria.editada", "categorias", id, cambios);
    },
    async reordenar(idsEnOrden) {
      for (let i = 0; i < idsEnOrden.length; i++) {
        const c = await DB().get("categorias", idsEnOrden[i]);
        if (c) { c.orden = i; await DB().put("categorias", c); }
      }
    },
    async setActiva(id, activa) {
      const c = await DB().get("categorias", id);
      if (!c) throw new Error("Categoría no encontrada.");
      c.activa = activa;
      await DB().put("categorias", c);
      await Audit().registrar(activa ? "categoria.activada" : "categoria.desactivada", "categorias", id, {});
    },
  };

  // ------------------------------------------------------------- Productos
  const Productos = {
    async listar(filtro) {
      let all = await DB().getAll("productos");
      if (filtro && filtro.soloActivos) all = all.filter((p) => p.activo !== false);
      if (filtro && filtro.categoriaId) all = all.filter((p) => p.categoriaId === filtro.categoriaId);
      if (filtro && filtro.texto) {
        const t = filtro.texto.toLowerCase();
        all = all.filter((p) =>
          (p.nombre || "").toLowerCase().includes(t) ||
          (p.modelo || "").toLowerCase().includes(t) ||
          (p.sku || "").toLowerCase().includes(t)
        );
      }
      return all.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    },

    async obtener(id) { return DB().get("productos", id); },

    async porSku(sku) { return DB().getByIndex("productos", "sku", sku); },

    async crear(datos, archivoFoto) {
      const existente = datos.sku ? await this.porSku(datos.sku) : null;
      if (existente) throw new Error("Ya existe un producto con ese SKU.");
      let fotoId = null;
      if (archivoFoto) fotoId = await guardarFoto(archivoFoto);
      const producto = {
        sku: datos.sku,
        nombre: datos.nombre,
        modelo: datos.modelo || "",
        categoriaId: datos.categoriaId || null,
        marca: datos.marca || "",
        descripcion: datos.descripcion || "",
        proveedorId: datos.proveedorId || null,
        costo: Number(datos.costo) || 0,
        precioVenta: Number(datos.precioVenta) || 0,
        precioPromocional: datos.precioPromocional ? Number(datos.precioPromocional) : null,
        fotoId,
        stockMinimo: Number(datos.stockMinimo) || 0,
        activo: true,
        notas: datos.notas || "",
        createdAt: U().nowISO(),
        updatedAt: U().nowISO(),
      };
      const id = await DB().add("productos", producto);
      await Audit().registrar("producto.creado", "productos", id, { sku: producto.sku, nombre: producto.nombre });
      return id;
    },

    async editar(id, datos, archivoFoto) {
      const producto = await DB().get("productos", id);
      if (!producto) throw new Error("Producto no encontrado.");
      if (datos.sku && datos.sku !== producto.sku) {
        const existente = await this.porSku(datos.sku);
        if (existente && existente.id !== id) throw new Error("Ya existe un producto con ese SKU.");
      }
      if (archivoFoto) producto.fotoId = await guardarFoto(archivoFoto);
      Object.assign(producto, {
        sku: datos.sku ?? producto.sku,
        nombre: datos.nombre ?? producto.nombre,
        modelo: datos.modelo ?? producto.modelo,
        categoriaId: datos.categoriaId ?? producto.categoriaId,
        marca: datos.marca ?? producto.marca,
        descripcion: datos.descripcion ?? producto.descripcion,
        proveedorId: datos.proveedorId ?? producto.proveedorId,
        costo: datos.costo != null ? Number(datos.costo) : producto.costo,
        precioVenta: datos.precioVenta != null ? Number(datos.precioVenta) : producto.precioVenta,
        precioPromocional: datos.precioPromocional != null ? Number(datos.precioPromocional) : producto.precioPromocional,
        stockMinimo: datos.stockMinimo != null ? Number(datos.stockMinimo) : producto.stockMinimo,
        notas: datos.notas ?? producto.notas,
        updatedAt: U().nowISO(),
      });
      await DB().put("productos", producto);
      await Audit().registrar("producto.editado", "productos", id, datos);
    },

    /** Desactiva el producto (no se borra físicamente: preserva historial de
     * ventas/kardex que referencian sus variantes). */
    async desactivar(id) {
      const producto = await DB().get("productos", id);
      if (!producto) throw new Error("Producto no encontrado.");
      producto.activo = false;
      await DB().put("productos", producto);
      await Audit().registrar("producto.desactivado", "productos", id, {});
    },

    async activar(id) {
      const producto = await DB().get("productos", id);
      if (!producto) throw new Error("Producto no encontrado.");
      producto.activo = true;
      await DB().put("productos", producto);
      await Audit().registrar("producto.activado", "productos", id, {});
    },
  };

  async function guardarFoto(archivo) {
    const { full, thumb } = await U().processImageFile(archivo);
    return DB().add("fotos", { full, thumb, createdAt: U().nowISO() });
  }

  async function obtenerFoto(fotoId) {
    if (!fotoId) return null;
    return DB().get("fotos", fotoId);
  }

  // ------------------------------------------------------------- Variantes
  const Variantes = {
    async listarPorProducto(productoId) {
      return DB().getAllByIndex("variantes", "productoId", productoId);
    },
    async obtener(id) { return DB().get("variantes", id); },
    async listarTodas() { return DB().getAll("variantes"); },

    async crear({ productoId, color, tallaId }) {
      const variante = { productoId, color: color || "Único", tallaId, createdAt: U().nowISO() };
      const id = await DB().add("variantes", variante);
      await DB().put("inventario", { varianteId: id, existenciaFisica: 0, reservado: 0, updatedAt: U().nowISO() });
      await Audit().registrar("variante.creada", "variantes", id, { productoId, color, tallaId });
      return id;
    },

    async editar(id, cambios) {
      const v = await DB().get("variantes", id);
      if (!v) throw new Error("Variante no encontrada.");
      Object.assign(v, cambios);
      await DB().put("variantes", v);
      await Audit().registrar("variante.editada", "variantes", id, cambios);
    },

    async eliminar(id) {
      const movs = await DB().getAllByIndex("movimientos", "varianteId", id);
      if (movs.length > 0) throw new Error("No se puede eliminar: la variante ya tiene movimientos de inventario.");
      await DB().remove("variantes", id);
      await DB().remove("inventario", id);
      await Audit().registrar("variante.eliminada", "variantes", id, {});
    },

    /** Producto + variantes + inventario + talla, listo para pintar en UI. */
    async detalleCompleto(productoId) {
      const [producto, variantes, tallas] = await Promise.all([
        Productos.obtener(productoId),
        this.listarPorProducto(productoId),
        Tallas.listar(false),
      ]);
      const tallasPorId = new Map(tallas.map((t) => [t.id, t]));
      const items = await Promise.all(variantes.map(async (v) => {
        const inv = (await DB().get("inventario", v.id)) || { existenciaFisica: 0, reservado: 0 };
        return {
          ...v,
          tallaNombre: tallasPorId.has(v.tallaId) ? tallasPorId.get(v.tallaId).nombre : "—",
          existenciaFisica: inv.existenciaFisica,
          reservado: inv.reservado,
          disponible: inv.existenciaFisica - inv.reservado,
        };
      }));
      return { producto, variantes: items };
    },
  };

  global.App = global.App || {};
  global.App.Tallas = Tallas;
  global.App.Categorias = Categorias;
  global.App.Productos = Productos;
  global.App.Variantes = Variantes;
  global.App.Catalog = { seedTallas, seedCategorias, guardarFoto, obtenerFoto };
})(window);
