import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { parseInquiry } from "./aiParser";
import { computeQuote, DEFAULT_PRICING_CONFIG, DISCOUNT_TIERS } from "./businessEngine";
import {
  createCostItem,
  createQuote,
  deleteCostItem,
  findBestCostItem,
  generateQuoteNo,
  getQuoteById,
  getQuoteByNo,
  listCostItems,
  listQuotes,
  reviewQuote,
  updateCostItem,
} from "./db";
import { notifyOwner } from "./_core/notification";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  /* ---------------------- 報價系統核心 ---------------------- */
  quote: router({
    /** 計價設定（給前端顯示折扣級距等資訊） */
    config: publicProcedure.query(() => ({
      grossMargin: DEFAULT_PRICING_CONFIG.grossMargin,
      taxRate: DEFAULT_PRICING_CONFIG.taxRate,
      enableTierDiscount: DEFAULT_PRICING_CONFIG.enableTierDiscount,
      discountTiers: DISCOUNT_TIERS,
    })),

    /**
     * 客戶提交口語詢價：AI 解析 → 模糊查表 → 計價 → 存檔。
     * 公開 procedure，任何客戶皆可提交。
     */
    submit: publicProcedure
      .input(
        z.object({
          rawInput: z.string().min(2, "請輸入詢價需求"),
          customerName: z.string().optional(),
          customerContact: z.string().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        // 1. AI 層：解析意圖
        const parsed = await parseInquiry(input.rawInput);

        if (!parsed.item || parsed.quantity <= 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `無法完整解析您的需求（品項：${parsed.item || "未知"}，數量：${parsed.quantity}）。請補充品項與數量，例如：「環保袋 1000 個，要印 Logo」。`,
          });
        }

        // 2. 查表：模糊比對成本資料
        const costItem = await findBestCostItem(parsed.item, parsed.material);
        if (!costItem) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `成本資料庫中找不到「${parsed.item}」的相關資料，請聯繫業務人工報價。`,
          });
        }

        // 3. Business Engine：計價
        const pricing = computeQuote({
          baseCost: Number(costItem.baseCost),
          printingCost: Number(costItem.printingCost),
          needPrinting: parsed.needPrinting,
          quantity: parsed.quantity,
        });

        // 4. 存檔
        const quoteNo = await generateQuoteNo();
        const quote = await createQuote({
          quoteNo,
          rawInput: input.rawInput,
          customerName: input.customerName || parsed.customerName || null,
          customerContact: input.customerContact || null,
          parsedItem: parsed.item,
          parsedMaterial: parsed.material || costItem.material,
          quantity: parsed.quantity,
          specs: parsed.specs,
          needPrinting: parsed.needPrinting ? 1 : 0,
          matchedCostItemId: costItem.id,
          unitCost: String(pricing.unitCost),
          unitPriceExclTax: String(pricing.unitPriceExclTax),
          unitPriceInclTax: String(pricing.unitPriceInclTax),
          discountFactor: String(pricing.discountFactor),
          subtotal: String(pricing.subtotal),
          taxAmount: String(pricing.taxAmount),
          totalInclTax: String(pricing.totalInclTax),
          pricingDetail: pricing,
          status: "pending",
        });

        // 5. 通知管理員審核（owner notification）
        notifyOwner({
          title: `新詢價待審核 ${quoteNo}`,
          content: `品項：${parsed.item}（${parsed.material || costItem.material}）\n數量：${parsed.quantity}\n含稅單價：${pricing.unitPriceInclTax}\n含稅總計：${pricing.totalInclTax}\n原始需求：${input.rawInput}`,
        }).catch(() => undefined);

        return {
          quoteNo: quote.quoteNo,
          parsed,
          matchedItem: { itemName: costItem.itemName, material: costItem.material },
          pricing,
        };
      }),

    /** 客戶以單號查詢報價狀態 */
    track: publicProcedure
      .input(z.object({ quoteNo: z.string().min(3) }))
      .query(async ({ input }) => {
        const quote = await getQuoteByNo(input.quoteNo.trim());
        if (!quote) {
          throw new TRPCError({ code: "NOT_FOUND", message: "查無此詢價單號" });
        }
        return quote;
      }),
  }),

  /* ---------------------- 管理員後台 ---------------------- */
  admin: router({
    /** 詢價/報價列表，可依狀態篩選 */
    listQuotes: adminProcedure
      .input(
        z
          .object({ status: z.enum(["pending", "approved", "rejected"]).optional() })
          .optional(),
      )
      .query(async ({ input }) => listQuotes(input?.status)),

    /** 取得單筆報價（後台檢視/產生 PDF） */
    getQuote: adminProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const quote = await getQuoteById(input.id);
        if (!quote) throw new TRPCError({ code: "NOT_FOUND", message: "查無此報價" });
        return quote;
      }),

    /** 審核：核准或拒絕 */
    review: adminProcedure
      .input(
        z.object({
          id: z.number(),
          action: z.enum(["approved", "rejected"]),
          reviewNote: z.string().optional(),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        const quote = await getQuoteById(input.id);
        if (!quote) throw new TRPCError({ code: "NOT_FOUND", message: "查無此報價" });
        if (quote.status !== "pending") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "此報價已審核，無法重複操作" });
        }
        await reviewQuote(input.id, input.action, ctx.user.openId, input.reviewNote);
        return { success: true };
      }),

    /* --------- 成本資料表管理 --------- */
    listCostItems: adminProcedure.query(async () => listCostItems()),

    createCostItem: adminProcedure
      .input(
        z.object({
          itemName: z.string().min(1),
          material: z.string().min(1),
          baseCost: z.number().nonnegative(),
          printingCost: z.number().nonnegative(),
          moq: z.number().int().positive(),
          note: z.string().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        await createCostItem({
          itemName: input.itemName,
          material: input.material,
          baseCost: String(input.baseCost),
          printingCost: String(input.printingCost),
          moq: input.moq,
          note: input.note ?? null,
        });
        return { success: true };
      }),

    updateCostItem: adminProcedure
      .input(
        z.object({
          id: z.number(),
          itemName: z.string().min(1),
          material: z.string().min(1),
          baseCost: z.number().nonnegative(),
          printingCost: z.number().nonnegative(),
          moq: z.number().int().positive(),
          note: z.string().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        await updateCostItem(input.id, {
          itemName: input.itemName,
          material: input.material,
          baseCost: String(input.baseCost),
          printingCost: String(input.printingCost),
          moq: input.moq,
          note: input.note ?? null,
        });
        return { success: true };
      }),

    deleteCostItem: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteCostItem(input.id);
        return { success: true };
      }),
  }),

  /** 公開的成本資料瀏覽（供客戶端參考品項，可選） */
  catalog: router({
    list: publicProcedure.query(async () => {
      const items = await listCostItems();
      // 對外只回傳品項與材質，不暴露成本
      return items.map((i) => ({ id: i.id, itemName: i.itemName, material: i.material, moq: i.moq }));
    }),
  }),
});

export type AppRouter = typeof appRouter;
