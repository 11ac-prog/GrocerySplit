import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic } from "@/lib/anthropic";
import { supabaseAdmin } from "@/lib/supabase";
import { randomUUID } from "crypto";

export const runtime = "nodejs";

const ReceiptSchema = z.object({
  store_name: z.string().nullable(),
  purchase_date: z.string().nullable().describe("ISO 8601 date, e.g. 2026-07-05"),
  items: z.array(
    z.object({
      name: z.string(),
      price: z
        .number()
        .describe(
          "The extended/line total exactly as printed for this line — i.e. the rightmost dollar amount on that line. This is the TOTAL charge for the whole line, already covering every unit in `quantity`. Never a per-unit/per-pound rate, and never multiplied further by quantity downstream."
        ),
      quantity: z
        .number()
        .describe(
          "Quantity/count printed for this line (e.g. the number after 'Qty'), default 1. Purely informational — `price` already reflects the total for all of these units combined, so do NOT compute price as (unit rate × quantity) or vice versa."
        ),
    })
  ),
  tax: z
    .number()
    .describe(
      "Total sales tax charged on the receipt (sum of all tax lines, e.g. state + local tax). 0 if none is printed."
    ),
  total: z
    .number()
    .nullable()
    .describe(
      "The grand total actually charged, as printed on the receipt (after tax, before any tip). Null only if no total line is printed anywhere. Used purely to sanity-check the extracted line items — extract it exactly as printed, do not compute it."
    ),
});

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const base64 = buffer.toString("base64");
  const isPdf = file.type === "application/pdf";

  const contentBlock = isPdf
    ? {
        type: "document" as const,
        source: { type: "base64" as const, media_type: "application/pdf" as const, data: base64 },
      }
    : {
        type: "image" as const,
        source: {
          type: "base64" as const,
          media_type: (file.type === "image/jpeg" ? "image/jpeg" : "image/png") as
            | "image/jpeg"
            | "image/png",
          data: base64,
        },
      };

  const response = await anthropic.messages.parse({
    model: "claude-opus-4-7",
    max_tokens: 16000,
    messages: [
      {
        role: "user",
        content: [
          contentBlock,
          {
            type: "text",
            text: "Extract the store name, purchase date, and every grocery line item from this receipt. For each line item, `price` is always the line's own extended total exactly as printed (the rightmost dollar figure on that line) — this already accounts for however many units that line covers, so it must equal a per-unit rate times quantity ONLY when you actually see both printed separately; when a line shows something like 'Qty 7  $131.49' with no per-unit rate shown, $131.49 IS the price for all 7 combined, not a per-unit price to be multiplied again. If quantity isn't shown, use 1. Do NOT include tax, subtotal, or total lines as items — instead put the total sales tax amount in the separate `tax` field (0 if there is none), and put the printed grand total (after tax) in the `total` field.",
          },
        ],
      },
    ],
    output_config: {
      format: zodOutputFormat(ReceiptSchema),
    },
  });

  if (!response.parsed_output) {
    return NextResponse.json({ error: "Failed to parse receipt" }, { status: 422 });
  }

  const parsed = response.parsed_output;

  // Sanity-check the extraction: each item's `price` is already a line total
  // (see schema above), so summing prices + tax should reconcile with the
  // receipt's own printed grand total. A mismatch usually means a line was
  // mis-extracted (e.g. a per-unit rate multiplied against quantity, or a
  // missed/duplicated line) — surface it instead of silently saving bad data.
  let totalMismatch: { expected: number; computed: number; diff: number } | null = null;
  if (parsed.total != null) {
    const computed =
      Math.round((parsed.items.reduce((sum, i) => sum + i.price, 0) + parsed.tax) * 100) / 100;
    const diff = Math.round((parsed.total - computed) * 100) / 100;
    const tolerance = Math.max(0.02, parsed.total * 0.005);
    if (Math.abs(diff) > tolerance) {
      totalMismatch = { expected: parsed.total, computed, diff };
    }
  }

  const ext = isPdf ? "pdf" : file.type === "image/jpeg" ? "jpg" : "png";
  const path = `${randomUUID()}.${ext}`;
  const { error: uploadError } = await supabaseAdmin()
    .storage.from("receipts")
    .upload(path, buffer, { contentType: file.type });

  let receiptUrl: string | null = null;
  if (!uploadError) {
    const { data } = supabaseAdmin().storage.from("receipts").getPublicUrl(path);
    receiptUrl = data.publicUrl;
  }

  return NextResponse.json({ ...parsed, receipt_url: receiptUrl, totalMismatch });
}
