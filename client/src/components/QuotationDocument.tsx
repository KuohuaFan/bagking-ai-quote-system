import { BRAND } from "@/lib/brand";
import { formatDate, formatNTD, formatNumber } from "@/lib/format";
import type { Quote } from "@shared/types";

interface Props {
  quote: Quote;
}

/**
 * 專業報價單版面。供畫面預覽與列印/另存 PDF（透過瀏覽器列印）。
 * 列印時會套用 print.css 隱藏其他 UI，只保留此區塊。
 */
export default function QuotationDocument({ quote }: Props) {
  const specs = Array.isArray(quote.specs) ? (quote.specs as string[]) : [];
  const issueDate = quote.reviewedAt ?? quote.createdAt;
  const validUntil = new Date(
    new Date(issueDate).getTime() + BRAND.quoteValidDays * 24 * 60 * 60 * 1000,
  );

  return (
    <div
      id="quotation-print-area"
      className="bg-white text-zinc-900 mx-auto w-full max-w-3xl p-10 shadow-sm print:shadow-none print:p-0"
      style={{ fontFamily: '"Noto Sans TC", sans-serif' }}
    >
      {/* 抬頭 */}
      <div className="flex items-start justify-between border-b-4 border-primary pb-6">
        <div className="flex items-center gap-4">
          {BRAND.logoUrl ? (
            <img src={BRAND.logoUrl} alt="logo" className="h-16 w-16 object-contain" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-md border-2 border-dashed border-primary/40 text-[10px] leading-tight text-primary/60">
              品牌
              <br />
              LOGO
            </div>
          )}
          <div>
            <h1 className="font-serif-tc text-2xl font-black tracking-wide text-primary">
              {BRAND.companyName}
            </h1>
            <p className="text-xs text-zinc-500">{BRAND.tagline}</p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="font-serif-tc text-3xl font-black tracking-widest text-zinc-800">
            報 價 單
          </h2>
          <p className="mt-1 text-xs text-zinc-500">QUOTATION</p>
        </div>
      </div>

      {/* 單據資訊 */}
      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
        <InfoRow label="詢價單號" value={quote.quoteNo} highlight />
        <InfoRow label="開立日期" value={formatDate(issueDate)} />
        <InfoRow label="客戶名稱" value={quote.customerName || "—"} />
        <InfoRow label="報價有效至" value={formatDate(validUntil)} />
        <InfoRow label="客戶聯絡" value={quote.customerContact || "—"} />
        <InfoRow
          label="狀態"
          value={quote.status === "approved" ? "已核准" : quote.status === "rejected" ? "已拒絕" : "待審核"}
        />
      </div>

      {/* 明細表 */}
      <table className="mt-8 w-full border-collapse text-sm">
        <thead>
          <tr className="bg-primary text-primary-foreground">
            <th className="border border-primary/30 px-3 py-2 text-left">品項 / 規格</th>
            <th className="border border-primary/30 px-3 py-2 text-right">數量</th>
            <th className="border border-primary/30 px-3 py-2 text-right">含稅單價</th>
            <th className="border border-primary/30 px-3 py-2 text-right">未稅小計</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-zinc-200 px-3 py-3 align-top">
              <div className="font-semibold">
                {quote.parsedItem}
                {quote.parsedMaterial ? `（${quote.parsedMaterial}）` : ""}
              </div>
              {specs.length > 0 && (
                <div className="mt-1 text-xs text-zinc-500">
                  特殊規格：{specs.join("、")}
                </div>
              )}
              {quote.needPrinting === 1 && (
                <div className="text-xs text-zinc-500">含印刷加工</div>
              )}
            </td>
            <td className="border border-zinc-200 px-3 py-3 text-right align-top">
              {formatNumber(quote.quantity)}
            </td>
            <td className="border border-zinc-200 px-3 py-3 text-right align-top">
              {formatNTD(quote.unitPriceInclTax)}
            </td>
            <td className="border border-zinc-200 px-3 py-3 text-right align-top">
              {formatNTD(quote.subtotal)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* 金額彙總 */}
      <div className="mt-6 flex justify-end">
        <div className="w-72 space-y-1 text-sm">
          <SummaryRow label="未稅小計" value={formatNTD(quote.subtotal)} />
          <SummaryRow label="營業稅 (5%)" value={formatNTD(quote.taxAmount)} />
          <div className="mt-2 flex items-center justify-between rounded-md bg-primary px-4 py-3 text-primary-foreground">
            <span className="font-semibold">含稅總計</span>
            <span className="text-lg font-black">{formatNTD(quote.totalInclTax)}</span>
          </div>
        </div>
      </div>

      {/* 備註與頁尾 */}
      <div className="mt-10 border-t border-zinc-200 pt-4 text-xs text-zinc-500">
        <p>備註：</p>
        <ul className="mt-1 list-inside list-disc space-y-0.5">
          <li>本報價單價格已包含 5% 營業稅，幣別為新台幣 (TWD)。</li>
          <li>報價有效期限為開立日起 {BRAND.quoteValidDays} 天，逾期請重新詢價。</li>
          <li>實際生產規格、交期以雙方正式合約為準。</li>
        </ul>
        <div className="mt-6 grid grid-cols-3 gap-4 text-zinc-600">
          <div>
            <p className="font-semibold text-zinc-800">{BRAND.companyName}</p>
            <p>統編：{BRAND.taxId}</p>
          </div>
          <div>
            <p>電話：{BRAND.phone}</p>
            <p>Email：{BRAND.email}</p>
          </div>
          <div>
            <p>地址：{BRAND.address}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex gap-2">
      <span className="w-24 shrink-0 text-zinc-500">{label}</span>
      <span className={highlight ? "font-bold text-primary" : "font-medium text-zinc-800"}>
        {value}
      </span>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-1">
      <span className="text-zinc-500">{label}</span>
      <span className="font-medium text-zinc-800">{value}</span>
    </div>
  );
}
