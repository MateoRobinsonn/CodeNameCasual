"use client";

// Last-resort fallback when the root layout itself fails. It replaces the
// whole document, so it can't rely on globals.css or the site fonts.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#fdfaf7",
          color: "#2a2420",
          fontFamily: "Georgia, serif",
          padding: "1.5rem",
        }}
      >
        <title>Íntimo y Casual</title>
        <main style={{ maxWidth: "28rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 400, margin: 0 }}>
            La tienda no cargó
          </h1>
          <p style={{ fontFamily: "system-ui, sans-serif", color: "#75665e", lineHeight: 1.6 }}>
            Tuvimos un problema. Intenta de nuevo en un momento.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              height: "3rem",
              padding: "0 1.75rem",
              border: 0,
              borderRadius: "999px",
              background: "#c81e3a",
              color: "#fff6f3",
              fontWeight: 600,
              fontFamily: "system-ui, sans-serif",
              cursor: "pointer",
            }}
          >
            Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  );
}
