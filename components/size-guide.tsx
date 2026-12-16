import { SIZE_GUIDES, type SizeGuideKey } from "@/lib/size-guides";

/**
 * Size table in a native <details> disclosure: keyboard and screen-reader
 * accessible, works without JavaScript, and keeps the page short on phones.
 */
export function SizeGuide({ guide }: { guide: SizeGuideKey }) {
  const { title, howToMeasure, columns, rows } = SIZE_GUIDES[guide];

  return (
    <details className="group rounded-2xl border border-border bg-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
        <span>Guía de tallas</span>
        <span aria-hidden="true" className="text-lg text-muted-foreground transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="border-t border-border px-4 pb-4 pt-3">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {howToMeasure.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[18rem] text-left text-sm">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                {columns.map((column) => (
                  <th key={column} scope="col" className="py-2 pr-3 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([size, ...cells]) => (
                <tr key={size} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-3 font-semibold text-foreground">
                    {size}
                  </th>
                  {cells.map((cell, index) => (
                    <td key={index} className="py-2 pr-3 text-foreground">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Medidas aproximadas del cuerpo. Si tienes dudas con tu talla, escríbenos.
        </p>
      </div>
    </details>
  );
}
