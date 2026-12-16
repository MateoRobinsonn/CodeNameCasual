"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/cart-provider";
import { cn, formatCop } from "@/lib/utils";

type Variant = {
  id: string;
  size: string;
  color: string;
  price_cop_minor: number;
  /** Units available now (stock minus other buyers' unpaid holds). */
  stock_on_hand: number;
};

/** Checkout accepts at most 10 units per line (create_order in migration 0003). */
const MAX_PER_LINE = 10;

const chipBase =
  "relative inline-flex min-h-12 min-w-12 items-center justify-center rounded-full border px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Colour and size picker. Variants arrive sorted by size from the server.
 * Sold-out sizes stay visible but disabled, so buyers can see they exist.
 */
export function AddToCartForm({
  productSlug,
  productName,
  imagePath,
  variants,
}: {
  productSlug: string;
  productName: string;
  imagePath: string | null;
  variants: Variant[];
}) {
  const { addItem, items } = useCart();

  const colors = useMemo(() => [...new Set(variants.map((v) => v.color))], [variants]);
  const firstAvailable = variants.find((v) => v.stock_on_hand > 0) ?? variants[0];
  const [color, setColor] = useState<string | undefined>(firstAvailable?.color);
  const [variantId, setVariantId] = useState<string | undefined>(firstAvailable?.id);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(addedTimer.current), []);

  const sizesForColor = variants.filter((v) => v.color === color);
  const selected = variants.find((v) => v.id === variantId && v.color === color);
  const inCart = items.find((i) => i.variantId === selected?.id)?.quantity ?? 0;
  const maxQuantity = selected
    ? Math.max(0, Math.min(selected.stock_on_hand, MAX_PER_LINE) - inCart)
    : 0;
  const soldOut = !selected || selected.stock_on_hand <= 0;
  const canAdd = !soldOut && maxQuantity > 0;

  function chooseColor(next: string) {
    setColor(next);
    const sameSize = variants.find((v) => v.color === next && v.size === selected?.size && v.stock_on_hand > 0);
    const anyAvailable = variants.find((v) => v.color === next && v.stock_on_hand > 0);
    setVariantId((sameSize ?? anyAvailable ?? variants.find((v) => v.color === next))?.id);
    setQuantity(1);
  }

  function chooseSize(id: string) {
    setVariantId(id);
    setQuantity(1);
  }

  function handleAdd() {
    if (!selected || !canAdd) return;
    const amount = Math.min(quantity, maxQuantity);
    addItem(
      {
        variantId: selected.id,
        productSlug,
        productName,
        size: selected.size,
        color: selected.color,
        priceCopMinor: selected.price_cop_minor,
        imagePath,
      },
      amount,
    );
    setQuantity(1);
    setAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 1600);
  }

  const prices = variants.map((v) => v.price_cop_minor);
  const price = selected?.price_cop_minor ?? Math.min(...prices);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-2xl font-semibold text-foreground">{formatCop(price)}</p>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          Color: <span className="font-normal text-muted-foreground">{color}</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {colors.map((c) => {
            const available = variants.some((v) => v.color === c && v.stock_on_hand > 0);
            return (
              <button
                key={c}
                type="button"
                onClick={() => chooseColor(c)}
                aria-pressed={c === color}
                className={cn(
                  chipBase,
                  c === color
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-foreground hover:border-foreground/40",
                  !available && "text-muted-foreground",
                )}
              >
                {c}
                {!available && <span className="ml-1 text-xs">(agotado)</span>}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          Talla{selected ? <span className="font-normal text-muted-foreground">: {selected.size}</span> : null}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {sizesForColor.map((v) => {
            const out = v.stock_on_hand <= 0;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => chooseSize(v.id)}
                disabled={out}
                aria-pressed={v.id === selected?.id}
                aria-label={out ? `${v.size}, agotado` : v.size}
                className={cn(
                  chipBase,
                  v.id === selected?.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-foreground hover:border-foreground/40",
                  out && "cursor-not-allowed border-dashed text-muted-foreground line-through hover:border-border",
                )}
              >
                {v.size}
              </button>
            );
          })}
        </div>
        <p className="mt-2 min-h-5 text-sm" aria-live="polite">
          {selected && selected.stock_on_hand === 1 ? (
            <span className="font-semibold text-primary">¡Última unidad!</span>
          ) : selected && selected.stock_on_hand > 1 && selected.stock_on_hand <= 3 ? (
            <span className="text-primary">Quedan {selected.stock_on_hand} unidades</span>
          ) : soldOut ? (
            <span className="text-muted-foreground">Esta combinación está agotada.</span>
          ) : inCart > 0 && maxQuantity === 0 ? (
            <span className="text-muted-foreground">Ya tienes en el carrito todas las unidades disponibles.</span>
          ) : null}
        </p>
      </fieldset>

      <div className="flex items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <span id="quantity-label" className="text-sm font-medium text-foreground">
            Cantidad
          </span>
          <div
            role="group"
            aria-labelledby="quantity-label"
            className="flex h-12 items-center rounded-full border border-border bg-card"
          >
            <button
              type="button"
              onClick={() => setQuantity((n) => Math.max(1, n - 1))}
              disabled={quantity <= 1}
              aria-label="Quitar una unidad"
              className="h-12 w-11 rounded-l-full text-lg text-foreground disabled:opacity-30"
            >
              −
            </button>
            <output aria-live="polite" className="w-6 text-center text-base text-card-foreground">
              {quantity}
            </output>
            <button
              type="button"
              onClick={() => setQuantity((n) => Math.min(Math.max(1, maxQuantity), n + 1))}
              disabled={quantity >= maxQuantity}
              aria-label="Agregar una unidad"
              className="h-12 w-11 rounded-r-full text-lg text-foreground disabled:opacity-30"
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!canAdd}
          className="h-12 flex-1 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground shadow-[0_14px_30px_-14px_var(--primary)] transition-opacity hover:opacity-90 disabled:opacity-40 disabled:shadow-none"
        >
          {soldOut ? "Agotado" : added ? "Agregado ✓" : "Agregar al carrito"}
        </button>
      </div>
    </div>
  );
}
