import { z } from "zod";
import { MAX_REASONABLE_PAISE } from "@/lib/money/money";

/**
 * Runtime guards for financial values at trust boundaries — the point where
 * interpreter output becomes part of a PendingAction, and the point right
 * before a confirmed action is persisted. The interpreter already rejects
 * malformed input (unparseable decimals, oversized numbers) during
 * extraction; these schemas are the second, independent check so an invalid
 * value can never reach storage even if it slips past the first one.
 */

const MAX_QUANTITY = 1_000_000; // sanity ceiling on pieces per entry, not a business limit

export const PositivePaiseSchema = z
  .number()
  .int("Amount must be a whole number of paise")
  .positive("Amount must be greater than zero")
  .max(MAX_REASONABLE_PAISE, "Amount is unreasonably large");

export const NonNegativePaiseSchema = z
  .number()
  .int("Amount must be a whole number of paise")
  .nonnegative("Amount cannot be negative")
  .max(MAX_REASONABLE_PAISE, "Amount is unreasonably large");

export const PositiveQuantitySchema = z
  .number()
  .int("Quantity must be a whole number of pieces")
  .positive("Quantity must be greater than zero")
  .max(MAX_QUANTITY, "Quantity is unreasonably large");

export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be a valid YYYY-MM-DD string");

export function isValidRate(ratePaise: unknown): boolean {
  return PositivePaiseSchema.safeParse(ratePaise).success;
}

export function isValidQuantity(quantity: unknown): boolean {
  return PositiveQuantitySchema.safeParse(quantity).success;
}

export function isValidMoneyAmount(amountPaise: unknown): boolean {
  return PositivePaiseSchema.safeParse(amountPaise).success;
}

export function isValidWorkDate(workDate: unknown): boolean {
  return IsoDateSchema.safeParse(workDate).success;
}
