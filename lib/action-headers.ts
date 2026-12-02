export function actionHeaders(): Headers {
  const headers = new Headers();
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, Content-Encoding, Accept-Encoding");
  headers.set("Content-Type", "application/json");
  headers.set("X-Action-Version", "2.4");
  headers.set("X-Blockchain-Ids", "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp");
  return headers;
}

export function actionJson(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: actionHeaders() });
}
