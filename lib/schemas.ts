import { z } from "zod";

export const pubkeySchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);

export const currencySchema = z.enum(["USD", "BRL", "MXN"]);

export const thresholdSchema = z.number().min(0.1).max(5);

export const routesSchema = z.object({
  rwaId: z.string().min(1).max(80),
  mint: pubkeySchema,
  originId: z.string().min(3).max(40),
  amount: z.number().positive().max(1_000_000),
  currency: currencySchema,
  thresholdPct: thresholdSchema,
});

export const jupiterOrderSchema = z.object({
  snapshotToken: z.string().min(20).max(20_000),
  taker: pubkeySchema,
  thresholdPct: thresholdSchema,
});

export const jupiterExecuteSchema = z.object({
  snapshotToken: z.string().min(20).max(20_000),
  thresholdPct: thresholdSchema,
  requestId: z.string().min(8).max(200),
  signedTransaction: z.string().regex(/^[A-Za-z0-9+/=]+$/).min(20).max(20_000),
});

export const riftOrderSchema = z.object({
  snapshotToken: z.string().min(20).max(20_000),
  thresholdPct: thresholdSchema,
  toAddress: pubkeySchema,
  refundAddress: pubkeySchema.optional(),
});

export const riftIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,80}$/);

export const receiptSchema = z.object({
  snapshotToken: z.string().min(20).max(20_000),
  thresholdPct: thresholdSchema,
  actualOutHuman: z.number().positive().optional(),
  signature: z.string().min(20).max(200).optional(),
  riftOrderId: z.string().min(8).max(80).optional(),
  riftStatus: z.string().min(2).max(40).optional(),
  depositTx: z.string().min(8).max(200).optional(),
  payoutTx: z.string().min(8).max(200).optional(),
});
