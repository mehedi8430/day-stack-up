type HealthResult = { available: true } | { available: false; message: string };

async function getApiHealth(): Promise<HealthResult> {
  const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:3001";

  try {
    const response = await fetch(new URL("/api/health", apiBaseUrl), {
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        available: false,
        message: `NestJS API returned HTTP ${response.status}.`,
      };
    }

    const body: unknown = await response.json();
    const health =
      typeof body === "object" && body !== null && "data" in body
        ? body.data
        : undefined;
    if (
      typeof health !== "object" ||
      health === null ||
      !("status" in health) ||
      health.status !== "ok"
    ) {
      return {
        available: false,
        message: "NestJS API returned an unexpected health response.",
      };
    }

    return { available: true };
  } catch (error) {
    return {
      available: false,
      message:
        error instanceof Error
          ? error.message
          : "The NestJS API health request failed.",
    };
  }
}

export default async function ArchitectureDemoPage() {
  const health = await getApiHealth();

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Next.js + NestJS
        </p>
        <h1 className="text-3xl font-semibold">Architecture demo</h1>
        <p className="text-muted-foreground">
          This Next.js server-rendered page calls the NestJS health endpoint.
        </p>
      </div>

      <section
        aria-live="polite"
        className="rounded-lg border bg-card p-6 text-card-foreground"
      >
        <h2 className="text-lg font-medium">GET /api/health</h2>
        {health.available ? (
          <p className="mt-2 text-emerald-600">NestJS API is healthy.</p>
        ) : (
          <p className="mt-2 text-destructive">
            NestJS API is unavailable: {health.message}
          </p>
        )}
      </section>
    </main>
  );
}
