export default function HomePage() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
      }}
    >
      <div style={{ maxWidth: 560, textAlign: "center" }}>
        <p style={{ fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase", color: "#71717a" }}>
          AI Studio Foundation
        </p>
        <h1 style={{ fontSize: 36, lineHeight: 1.15, margin: "0.5rem 0 1rem" }}>
          Ready to build.
        </h1>
        <p style={{ fontSize: 16, lineHeight: 1.6, color: "#52525b", margin: "0 0 1.5rem" }}>
          Point your AI coding agent at <code>BOOTSTRAP.md</code> to personalize this workspace,
          configure your <code>main → production</code> release pipeline, and ship Feature #1.
        </p>
        <a
          href="/api/v1/health"
          style={{
            display: "inline-block",
            padding: "0.65rem 1.25rem",
            borderRadius: 999,
            background: "#18181b",
            color: "#ffffff",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          Check /api/v1/health
        </a>
      </div>
    </main>
  );
}
