import { AppError, jsonError } from "@/lib/errors";
import { HttpError } from "@/lib/http";
import { riftGetOrder } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { riftIdSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const STATUS_COPY: Record<string, string> = {
  awaiting_deposit: "Waiting for the deposit. Send the exact amount to the address below.",
  funded: "Deposit seen. The route is about to start.",
  underfunded: "The amount received was short. Do not top it up without checking Rift — the order may refund.",
  executing: "Route is executing.",
  delivered: "Delivered on Solana.",
  refunded: "Refunded. The token was not delivered.",
  expired: "The order expired before the deposit arrived.",
  frozen: "Rift froze the order. Do not send another deposit; follow up with them.",
};

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!rateLimit(`rift-status:${clientIp(request)}`, 30, 60_000)) {
      throw new AppError(429, "RATE", "Too many status checks.");
    }
    const { id } = await context.params;
    const parsed = riftIdSchema.safeParse(id);
    if (!parsed.success) throw new AppError(400, "ID", "Invalid order id.");
    try {
      const order = await riftGetOrder(parsed.data);
      const status = typeof order.status === "string" ? order.status : "unknown";
      return Response.json({
        order,
        status,
        message: STATUS_COPY[status] ?? "Unknown status. Refresh again in a few seconds.",
      });
    } catch (error) {
      if (error instanceof HttpError) {
        const missing = error.status === 404 || error.status === 400 || error.status === 422;
        throw new AppError(
          missing ? 404 : 502,
          missing ? "NOT_FOUND" : "UPSTREAM",
          missing ? "No Rift order with that id. This page only tracks an order created from the buy desk." : "Rift did not return the order status. Try again in a few seconds.",
        );
      }
      throw error;
    }
  } catch (error) {
    return jsonError(error);
  }
}
