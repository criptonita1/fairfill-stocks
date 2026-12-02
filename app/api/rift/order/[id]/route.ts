import { AppError, jsonError } from "@/lib/errors";
import { HttpError } from "@/lib/http";
import { riftGetOrder } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { riftIdSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const STATUS_COPY: Record<string, string> = {
  awaiting_deposit: "Aguardando o depósito. Envie o valor exato para o endereço abaixo.",
  funded: "Depósito visto. A rota vai começar.",
  underfunded: "O valor recebido ficou abaixo do pedido. Não envie um complemento sem conferir a Rift — o estado pode ir para reembolso.",
  executing: "Rota em execução.",
  delivered: "Entregue na Solana.",
  refunded: "Reembolsado. O token não foi entregue.",
  expired: "A ordem expirou antes do depósito.",
  frozen: "Ordem congelada pela Rift. Não envie outro depósito; acompanhe o status com eles.",
};

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!rateLimit(`rift-status:${clientIp(request)}`, 30, 60_000)) {
      throw new AppError(429, "RATE", "Muitas consultas de status.");
    }
    const { id } = await context.params;
    const parsed = riftIdSchema.safeParse(id);
    if (!parsed.success) throw new AppError(400, "ID", "Identificador de ordem inválido.");
    try {
      const order = await riftGetOrder(parsed.data);
      const status = typeof order.status === "string" ? order.status : "unknown";
      return Response.json({
        order,
        status,
        message: STATUS_COPY[status] ?? "Status desconhecido. Atualize de novo em alguns segundos.",
      });
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        throw new AppError(404, "NOT_FOUND", "Ordem não encontrada na Rift.");
      }
      throw error;
    }
  } catch (error) {
    return jsonError(error);
  }
}
