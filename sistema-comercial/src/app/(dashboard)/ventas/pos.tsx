"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2, Loader2, ShoppingCart, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import { registrarVentaAction, type ItemVenta, type PagoVenta } from "./actions";
import { formatCurrency, formatNumber, cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import type { MetodoPago } from "@/types/database.types";

type Presentacion = {
  id: string;
  nombre: string;
  factor_conversion: number;
  precio_venta: number;
};

export type ProductoPOS = {
  id: string;
  sku: string;
  nombre: string;
  unidad_base: string;
  stock: number;
  presentaciones: Presentacion[];
};

type LineaCarrito = {
  key: string;
  producto_id: string;
  producto_nombre: string;
  presentacion_id: string;
  presentacion_nombre: string;
  factor_conversion: number;
  precio_venta: number;
  cantidad_presentacion: number;
  unidad_base: string;
  stockDisponible: number;
};

type LineaPago = { id: string; metodo_pago: MetodoPago; monto: number };

const METODOS: { value: MetodoPago; label: string }[] = [
  { value: "efectivo", label: "Efectivo" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "transferencia", label: "Transferencia" },
];

export function Pos({
  sucursalId,
  turnoId,
  productos,
}: {
  sucursalId: string;
  turnoId: string;
  productos: ProductoPOS[];
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<LineaCarrito[]>([]);
  const [cobroAbierto, setCobroAbierto] = useState(false);
  const [pagos, setPagos] = useState<LineaPago[]>([]);
  const [enviando, startTransition] = useTransition();
  const [ticket, setTicket] = useState<{ folio: string; total: number; vuelto: number } | null>(null);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return productos;
    return productos.filter((p) => p.nombre.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  }, [busqueda, productos]);

  const subtotal = carrito.reduce((acc, l) => acc + l.cantidad_presentacion * l.precio_venta, 0);
  const sumaPagos = pagos.reduce((acc, p) => acc + (p.monto || 0), 0);

  function agregarAlCarrito(producto: ProductoPOS, presentacion: Presentacion) {
    setCarrito((prev) => {
      const existente = prev.find((l) => l.presentacion_id === presentacion.id);
      if (existente) {
        return prev.map((l) =>
          l.presentacion_id === presentacion.id ? { ...l, cantidad_presentacion: l.cantidad_presentacion + 1 } : l
        );
      }
      return [
        ...prev,
        {
          key: crypto.randomUUID(),
          producto_id: producto.id,
          producto_nombre: producto.nombre,
          presentacion_id: presentacion.id,
          presentacion_nombre: presentacion.nombre,
          factor_conversion: presentacion.factor_conversion,
          precio_venta: presentacion.precio_venta,
          cantidad_presentacion: 1,
          unidad_base: producto.unidad_base,
          stockDisponible: producto.stock,
        },
      ];
    });
  }

  function actualizarCantidad(key: string, cantidad: number) {
    setCarrito((prev) => prev.map((l) => (l.key === key ? { ...l, cantidad_presentacion: Math.max(0, cantidad) } : l)));
  }

  function quitarLinea(key: string) {
    setCarrito((prev) => prev.filter((l) => l.key !== key));
  }

  function abrirCobro() {
    if (carrito.length === 0) {
      toast.error("Agrega al menos un producto al carrito");
      return;
    }
    setPagos([{ id: crypto.randomUUID(), metodo_pago: "efectivo", monto: Math.max(0, subtotal) }]);
    setCobroAbierto(true);
  }

  function confirmarVenta() {
    const items: ItemVenta[] = carrito.map((l) => ({
      producto_id: l.producto_id,
      presentacion_id: l.presentacion_id,
      cantidad_presentacion: l.cantidad_presentacion,
    }));
    const pagosPayload: PagoVenta[] = pagos
      .filter((p) => p.monto > 0)
      .map((p) => ({ metodo_pago: p.metodo_pago, monto: p.monto }));

    startTransition(async () => {
      const resultado = await registrarVentaAction({
        sucursalId,
        turnoId,
        items,
        pagos: pagosPayload,
        descuento: 0,
      });

      if (!resultado.ok) {
        toast.error(resultado.error);
        return;
      }

      setTicket({
        folio: resultado.venta.folio,
        total: Number(resultado.venta.total),
        vuelto: Number(resultado.venta.vuelto),
      });
      setCarrito([]);
      setCobroAbierto(false);
      router.refresh();
    });
  }

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar producto por nombre o SKU..."
            className="pl-9"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {productosFiltrados.map((producto) => (
            <Card key={producto.id} className="gap-3 py-4">
              <CardHeader className="px-4">
                <CardTitle className="text-sm font-semibold">{producto.nombre}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Disponible: {formatNumber(producto.stock)} {producto.unidad_base}
                </p>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 px-4">
                {producto.presentaciones.length === 0 && (
                  <p className="text-xs text-muted-foreground">Sin presentaciones activas</p>
                )}
                {producto.presentaciones.map((presentacion) => (
                  <Button
                    key={presentacion.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-auto flex-col items-start gap-0.5 py-2"
                    disabled={producto.stock < presentacion.factor_conversion}
                    onClick={() => agregarAlCarrito(producto, presentacion)}
                  >
                    <span className="text-xs font-medium">{presentacion.nombre}</span>
                    <span className="text-xs text-muted-foreground">{formatCurrency(presentacion.precio_venta)}</span>
                  </Button>
                ))}
              </CardContent>
            </Card>
          ))}
          {productosFiltrados.length === 0 && (
            <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
              No se encontraron productos.
            </p>
          )}
        </div>
      </div>

      <Card className="flex h-fit flex-col gap-0 py-4 lg:sticky lg:top-0">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShoppingCart className="size-4" />
            Carrito
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          {carrito.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Aún no hay productos en el carrito.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {carrito.map((linea) => (
                <div key={linea.key} className="flex flex-col gap-1.5 border-b pb-3 last:border-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{linea.producto_nombre}</p>
                      <p className="text-xs text-muted-foreground">{linea.presentacion_nombre}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => quitarLinea(linea.key)}>
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={linea.cantidad_presentacion}
                      onChange={(e) => actualizarCantidad(linea.key, Number(e.target.value))}
                      className="h-8 w-24"
                    />
                    <span className="text-sm font-medium tabular-nums">
                      {formatCurrency(linea.cantidad_presentacion * linea.precio_venta)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    = {formatNumber(linea.cantidad_presentacion * linea.factor_conversion)} {linea.unidad_base}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-3 text-base font-semibold">
            <span>Total</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>

          <Button size="touch" disabled={carrito.length === 0} onClick={abrirCobro}>
            Cobrar
          </Button>
        </CardContent>
      </Card>

      <Dialog open={cobroAbierto} onOpenChange={setCobroAbierto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cobrar venta</DialogTitle>
            <DialogDescription>Total a pagar: {formatCurrency(subtotal)}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            {pagos.map((pago) => (
              <div key={pago.id} className="flex items-end gap-2">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label>Método</Label>
                  <Select
                    value={pago.metodo_pago}
                    onValueChange={(v) =>
                      setPagos((prev) => prev.map((p) => (p.id === pago.id ? { ...p, metodo_pago: v as MetodoPago } : p)))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {METODOS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex w-32 flex-col gap-1.5">
                  <Label>Monto</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={pago.monto}
                    onChange={(e) =>
                      setPagos((prev) =>
                        prev.map((p) => (p.id === pago.id ? { ...p, monto: Number(e.target.value) } : p))
                      )
                    }
                  />
                </div>
                {pagos.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPagos((prev) => prev.filter((p) => p.id !== pago.id))}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => setPagos((prev) => [...prev, { id: crypto.randomUUID(), metodo_pago: "efectivo", monto: 0 }])}
            >
              Agregar otro método de pago
            </Button>

            <div
              className={cn(
                "flex items-center justify-between rounded-md px-3 py-2 text-sm",
                sumaPagos < subtotal ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"
              )}
            >
              <span>Pagado: {formatCurrency(sumaPagos)}</span>
              <span>{sumaPagos >= subtotal ? `Cambio: ${formatCurrency(sumaPagos - subtotal)}` : "Falta cubrir el total"}</span>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={confirmarVenta} disabled={enviando || sumaPagos < subtotal} size="touch">
              {enviando && <Loader2 className="size-4 animate-spin" />}
              Confirmar venta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(ticket)} onOpenChange={(open) => !open && setTicket(null)}>
        <DialogContent>
          <DialogHeader className="items-center text-center">
            <CheckCircle2 className="size-10 text-success" />
            <DialogTitle>Venta registrada</DialogTitle>
            <DialogDescription>Folio {ticket?.folio}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-1 py-2">
            <p className="text-2xl font-semibold">{ticket && formatCurrency(ticket.total)}</p>
            {ticket && ticket.vuelto > 0 && (
              <p className="text-sm text-muted-foreground">Cambio: {formatCurrency(ticket.vuelto)}</p>
            )}
          </div>
          <DialogFooter>
            <Button className="w-full" onClick={() => setTicket(null)}>
              Nueva venta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
