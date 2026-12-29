'use client';

/** Replaces the root layout when it fails, so there are no translations or styles to rely on. */
export default function GlobalError() {
  return (
    <html lang="es-MX">
      <body style={{ fontFamily: 'sans-serif', padding: '4rem 1.5rem', textAlign: 'center' }}>
        <h1>Algo salió mal</h1>
        <p>No pudimos cargar ConectaPelu2. Inténtalo de nuevo en unos minutos.</p>
        <p lang="en">Something went wrong. Please try again in a few minutes.</p>
        <p>
          {/* A full page load, because the application itself failed. */}
          <a href="/">Reintentar / Retry</a>
        </p>
      </body>
    </html>
  );
}
