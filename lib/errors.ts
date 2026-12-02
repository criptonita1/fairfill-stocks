export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export function jsonError(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json(
      { error: error.message, code: error.code, ...(error.extra ? { details: error.extra } : {}) },
      { status: error.status },
    );
  }
  const message = error instanceof Error ? error.message : "erro";
  console.error("[fairfill]", message.slice(0, 300));
  if (message.includes("SNAPSHOT_SECRET") || message.includes("COINGECKO_")) {
    return Response.json({ error: message, code: "CONFIG" }, { status: 500 });
  }
  return Response.json({ error: "The data source did not answer. Try again in a few seconds.", code: "UPSTREAM" }, { status: 502 });
}
