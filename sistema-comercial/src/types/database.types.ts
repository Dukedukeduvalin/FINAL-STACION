// Tipos generados manualmente a partir de supabase/migrations/*.sql.
// Cuando el proyecto Supabase esté provisionado, reemplazar/regenerar con:
//   supabase gen types typescript --project-id <id> > src/types/database.types.ts
//
// Nota: `Relationships: []` en cada tabla es requerido por la forma
// `GenericTable` de @supabase/postgrest-js para que el cliente tipado
// resuelva correctamente Insert/Update/Select (si se omite, TypeScript
// degrada TODA la inferencia de la base a `never`).

export type RolUsuario =
  | "admin_general"
  | "gerente_sucursal"
  | "cajero"
  | "almacen"
  | "compras"
  | "repartidor";

export type UnidadMedida = "litro" | "kilogramo" | "pieza" | "unidad";

export type TipoMovimientoKardex =
  | "entrada"
  | "salida"
  | "ajuste_positivo"
  | "ajuste_negativo"
  | "traspaso_salida"
  | "traspaso_entrada"
  | "venta"
  | "devolucion";

export type MetodoPago = "efectivo" | "tarjeta" | "transferencia";
export type EstadoVenta = "completada" | "cancelada";
export type EstadoTurno = "abierto" | "cerrado";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Tablas cuya escritura desde el cliente NO ocurre nunca vía
// insert()/update() directos (ver docs/ARCHITECTURE.md §6): sólo las
// funciones RPC SECURITY DEFINER las modifican. Se tipan con su forma real
// igualmente (no `never`) para no degradar la inferencia del cliente Supabase.
export interface Database {
  public: {
    Tables: {
      sucursales: {
        Row: {
          id: string;
          codigo: string;
          nombre: string;
          direccion: string | null;
          telefono: string | null;
          activa: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          codigo: string;
          nombre: string;
          direccion?: string | null;
          telefono?: string | null;
          activa?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["sucursales"]["Insert"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          nombre_completo: string;
          telefono: string | null;
          rol: RolUsuario;
          sucursal_id: string | null;
          activo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          nombre_completo: string;
          telefono?: string | null;
          rol: RolUsuario;
          sucursal_id?: string | null;
          activo?: boolean;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["profiles"]["Insert"], "id">>;
        Relationships: [
          {
            foreignKeyName: "profiles_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
        ];
      };
      permisos: {
        Row: { codigo: string; modulo: string; descripcion: string };
        Insert: { codigo: string; modulo: string; descripcion: string };
        Update: Partial<Database["public"]["Tables"]["permisos"]["Insert"]>;
        Relationships: [];
      };
      rol_permisos: {
        Row: { rol: RolUsuario; permiso_codigo: string };
        Insert: { rol: RolUsuario; permiso_codigo: string };
        Update: Partial<Database["public"]["Tables"]["rol_permisos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "rol_permisos_permiso_codigo_fkey";
            columns: ["permiso_codigo"];
            isOneToOne: false;
            referencedRelation: "permisos";
            referencedColumns: ["codigo"];
          },
        ];
      };
      categorias: {
        Row: {
          id: string;
          nombre: string;
          descripcion: string | null;
          activa: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          descripcion?: string | null;
          activa?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["categorias"]["Insert"]>;
        Relationships: [];
      };
      productos: {
        Row: {
          id: string;
          sku: string;
          nombre: string;
          descripcion: string | null;
          categoria_id: string | null;
          unidad_base: UnidadMedida;
          activo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sku: string;
          nombre: string;
          descripcion?: string | null;
          categoria_id?: string | null;
          unidad_base: UnidadMedida;
          activo?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["productos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "productos_categoria_id_fkey";
            columns: ["categoria_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id"];
          },
        ];
      };
      presentaciones: {
        Row: {
          id: string;
          producto_id: string;
          nombre: string;
          factor_conversion: number;
          precio_venta: number;
          codigo_barras: string | null;
          activa: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          producto_id: string;
          nombre: string;
          factor_conversion: number;
          precio_venta: number;
          codigo_barras?: string | null;
          activa?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["presentaciones"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "presentaciones_producto_id_fkey";
            columns: ["producto_id"];
            isOneToOne: false;
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
        ];
      };
      inventario: {
        Row: {
          producto_id: string;
          sucursal_id: string;
          cantidad: number;
          updated_at: string;
        };
        Insert: {
          producto_id: string;
          sucursal_id: string;
          cantidad?: number;
        };
        Update: Partial<Database["public"]["Tables"]["inventario"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "inventario_producto_id_fkey";
            columns: ["producto_id"];
            isOneToOne: false;
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventario_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
        ];
      };
      kardex_movimientos: {
        Row: {
          id: string;
          producto_id: string;
          sucursal_id: string;
          tipo_movimiento: TipoMovimientoKardex;
          cantidad: number;
          saldo_anterior: number;
          saldo_nuevo: number;
          referencia_tipo: string | null;
          referencia_id: string | null;
          usuario_id: string;
          motivo: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          producto_id: string;
          sucursal_id: string;
          tipo_movimiento: TipoMovimientoKardex;
          cantidad: number;
          saldo_anterior: number;
          saldo_nuevo: number;
          referencia_tipo?: string | null;
          referencia_id?: string | null;
          usuario_id: string;
          motivo?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["kardex_movimientos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "kardex_movimientos_producto_id_fkey";
            columns: ["producto_id"];
            isOneToOne: false;
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kardex_movimientos_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kardex_movimientos_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      caja_turnos: {
        Row: {
          id: string;
          sucursal_id: string;
          usuario_id: string;
          fecha_apertura: string;
          monto_apertura: number;
          fecha_cierre: string | null;
          monto_cierre: number | null;
          estado: EstadoTurno;
        };
        Insert: {
          id?: string;
          sucursal_id: string;
          usuario_id: string;
          monto_apertura?: number;
          fecha_cierre?: string | null;
          monto_cierre?: number | null;
          estado?: EstadoTurno;
        };
        Update: Partial<Database["public"]["Tables"]["caja_turnos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "caja_turnos_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "caja_turnos_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ventas: {
        Row: {
          id: string;
          folio: string;
          sucursal_id: string;
          usuario_id: string;
          turno_id: string;
          subtotal: number;
          descuento: number;
          total: number;
          vuelto: number;
          estado: EstadoVenta;
          created_at: string;
        };
        Insert: {
          id?: string;
          folio: string;
          sucursal_id: string;
          usuario_id: string;
          turno_id: string;
          subtotal?: number;
          descuento?: number;
          total?: number;
          vuelto?: number;
          estado?: EstadoVenta;
        };
        Update: Partial<Database["public"]["Tables"]["ventas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "ventas_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ventas_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ventas_turno_id_fkey";
            columns: ["turno_id"];
            isOneToOne: false;
            referencedRelation: "caja_turnos";
            referencedColumns: ["id"];
          },
        ];
      };
      venta_partidas: {
        Row: {
          id: string;
          venta_id: string;
          producto_id: string;
          presentacion_id: string;
          cantidad_presentacion: number;
          factor_conversion_aplicado: number;
          cantidad_unidad_base: number;
          precio_unitario: number;
          subtotal: number;
        };
        Insert: {
          id?: string;
          venta_id: string;
          producto_id: string;
          presentacion_id: string;
          cantidad_presentacion: number;
          factor_conversion_aplicado: number;
          cantidad_unidad_base: number;
          precio_unitario: number;
          subtotal: number;
        };
        Update: Partial<Database["public"]["Tables"]["venta_partidas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "venta_partidas_venta_id_fkey";
            columns: ["venta_id"];
            isOneToOne: false;
            referencedRelation: "ventas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "venta_partidas_producto_id_fkey";
            columns: ["producto_id"];
            isOneToOne: false;
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "venta_partidas_presentacion_id_fkey";
            columns: ["presentacion_id"];
            isOneToOne: false;
            referencedRelation: "presentaciones";
            referencedColumns: ["id"];
          },
        ];
      };
      pagos: {
        Row: {
          id: string;
          venta_id: string;
          metodo_pago: MetodoPago;
          monto: number;
          referencia: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          venta_id: string;
          metodo_pago: MetodoPago;
          monto: number;
          referencia?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["pagos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "pagos_venta_id_fkey";
            columns: ["venta_id"];
            isOneToOne: false;
            referencedRelation: "ventas";
            referencedColumns: ["id"];
          },
        ];
      };
      auditoria: {
        Row: {
          id: string;
          tabla: string;
          registro_id: string | null;
          accion: string;
          usuario_id: string | null;
          sucursal_id: string | null;
          datos_anteriores: Json | null;
          datos_nuevos: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tabla: string;
          registro_id?: string | null;
          accion: string;
          usuario_id?: string | null;
          sucursal_id?: string | null;
          datos_anteriores?: Json | null;
          datos_nuevos?: Json | null;
        };
        Update: Partial<Database["public"]["Tables"]["auditoria"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "auditoria_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
        ];
      };
      eventos_outbox: {
        Row: {
          id: string;
          tipo_evento: string;
          sucursal_id: string | null;
          payload: Json;
          procesado: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          tipo_evento: string;
          sucursal_id?: string | null;
          payload: Json;
          procesado?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["eventos_outbox"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "eventos_outbox_sucursal_id_fkey";
            columns: ["sucursal_id"];
            isOneToOne: false;
            referencedRelation: "sucursales";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      abrir_turno: {
        Args: { p_sucursal_id: string; p_monto_apertura?: number };
        Returns: Database["public"]["Tables"]["caja_turnos"]["Row"];
      };
      cerrar_turno: {
        Args: { p_turno_id: string; p_monto_cierre: number };
        Returns: Database["public"]["Tables"]["caja_turnos"]["Row"];
      };
      registrar_venta: {
        Args: {
          p_sucursal_id: string;
          p_turno_id: string;
          p_items: Json;
          p_pagos: Json;
          p_descuento?: number;
        };
        Returns: Database["public"]["Tables"]["ventas"]["Row"];
      };
      registrar_movimiento_manual: {
        Args: {
          p_producto_id: string;
          p_sucursal_id: string;
          p_tipo_movimiento: TipoMovimientoKardex;
          p_cantidad: number;
          p_motivo: string;
        };
        Returns: Database["public"]["Tables"]["kardex_movimientos"]["Row"];
      };
    };
    Enums: {
      rol_usuario: RolUsuario;
      unidad_medida: UnidadMedida;
      tipo_movimiento_kardex: TipoMovimientoKardex;
      metodo_pago: MetodoPago;
      estado_venta: EstadoVenta;
      estado_turno: EstadoTurno;
    };
  };
}
