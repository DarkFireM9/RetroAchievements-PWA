import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { badgeUrl } from "../lib/format.ts";

export type BadgeItem = {
  key: string;
  badgeName: string;
  label: string;
  locked?: boolean;
  hardcore?: boolean;
};

/**
 * Cuadrícula de badges. Al tocar uno, su detalle se abre justo debajo de su fila
 * (parte la cuadrícula en dos) con una flecha apuntando al badge; tocarlo otra vez lo cierra.
 */
export function BadgeGrid({ items, renderDetail }: { items: BadgeItem[]; renderDetail: (key: string) => ReactNode }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [cols, setCols] = useState(1);
  const gridRef = useRef<HTMLUListElement>(null);
  const detailRef = useRef<HTMLLIElement>(null);

  // Columnas reales del grid (auto-fill): cambian con el ancho de pantalla.
  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => setCols(Math.max(1, getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const index = selected === null ? -1 : items.findIndex((i) => i.key === selected);
  // El detalle va después del último badge de la fila del seleccionado.
  const insertAfter = index < 0 ? -1 : Math.min(items.length - 1, (Math.floor(index / cols) + 1) * cols - 1);
  const column = index < 0 ? 0 : index % cols;

  useEffect(() => {
    if (index >= 0) detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [index]);

  return (
    <ul ref={gridRef} className="badge-grid">
      {items.map((it, i) => (
        <Fragment key={it.key}>
          <li>
            <button
              type="button"
              className={`badge-tile${it.hardcore ? " hc" : ""}${it.locked ? " locked" : ""}`}
              aria-pressed={selected === it.key}
              aria-expanded={selected === it.key}
              aria-label={it.label}
              title={it.label}
              onClick={() => setSelected((s) => (s === it.key ? null : it.key))}
            >
              <img src={badgeUrl(it.badgeName, it.locked)} alt="" width={64} height={64} loading="lazy" decoding="async" />
            </button>
          </li>
          {i === insertAfter && selected !== null && (
            <li
              ref={detailRef}
              className="card badge-detail"
              aria-live="polite"
              style={{ "--caret": `${((column + 0.5) / cols) * 100}%` } as React.CSSProperties}
            >
              {renderDetail(selected)}
            </li>
          )}
        </Fragment>
      ))}
    </ul>
  );
}
