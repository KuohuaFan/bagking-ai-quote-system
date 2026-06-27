import { useRoute, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { trpc } from "@/lib/trpc";
import { BRAND } from "@/lib/brand";
import { formatNTD, formatNumber, STATUS_LABEL } from "@/lib/format";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  PackageSearch,
  Search,
} from "lucide-react";
import { toast } from "sonner";

export default function Result() {
  const [, params] = useRoute("/result/:quoteNo");
  const [, navigate] = useLocation();
  const quoteNo = params?.quoteNo ?? "";

  const { data: quote, isLoading } = trpc.quote.track.useQuery(
    { quoteNo },
    { enabled: !!quoteNo },
  );

  if (isLoading) {
    return (
      <CenterShell>
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="mt-3 text-sm text-slate-500">載入報價結果…</p>
      </CenterShell>
    );
  }

  if (!quote) {
    return (
      <CenterShell>
        <p className="text-slate-600">查無此報價</p>
        <Button className="mt-4" onClick={() => navigate("/")}>
          回首頁
        </Button>
      </CenterShell>
    );
  }

  const specs = Array.isArray(quote.specs) ? (quote.specs as string[]) : [];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="container flex h-16 items-center justify-between">
          <button
            className="flex items-center gap-2 text-slate-600 hover:text-primary"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4" /> 回首頁
          </button>
          <Button variant="outline" size="sm" onClick={() => navigate("/track")}>
            <Search className="mr-1 h-4 w-4" /> 查詢其他單號
          </Button>
        </div>
      </header>

      <main className="container max-w-2xl py-10">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-serif-tc text-2xl font-black text-slate-900">
            詢價已送出
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            AI 已完成解析與試算，報價將由專人審核後生效。
          </p>
        </div>

        {/* 單號卡 */}
        <Card className="mt-6 border-primary/20 bg-primary/5">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-slate-500">您的詢價單號</p>
              <p className="font-mono text-xl font-bold text-primary">{quote.quoteNo}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="gap-1">
                {quote.status === "pending" ? (
                  <Clock className="h-3 w-3" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                {STATUS_LABEL[quote.status]}
              </Badge>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => {
                  navigator.clipboard.writeText(quote.quoteNo);
                  toast.success("已複製單號");
                }}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 解析結果 */}
        <Card className="mt-4">
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
              <PackageSearch className="h-4 w-4 text-primary" /> AI 解析結果
            </h2>
            <dl className="grid grid-cols-2 gap-y-3 text-sm">
              <Field label="品項" value={quote.parsedItem || "—"} />
              <Field label="材質" value={quote.parsedMaterial || "—"} />
              <Field label="數量" value={formatNumber(quote.quantity)} />
              <Field label="印刷加工" value={quote.needPrinting === 1 ? "需要" : "不需要"} />
              <div className="col-span-2">
                <dt className="text-slate-500">特殊規格</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {specs.length > 0 ? (
                    specs.map((s) => (
                      <Badge key={s} variant="secondary">
                        {s}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-slate-400">無</span>
                  )}
                </dd>
              </div>
            </dl>

            <Separator className="my-4" />

            <h2 className="mb-3 font-bold text-slate-900">報價試算</h2>
            <div className="space-y-2 text-sm">
              <Row label="未稅建議單價" value={formatNTD(quote.unitPriceExclTax)} />
              <Row label="含稅建議單價" value={formatNTD(quote.unitPriceInclTax)} />
              <Row label="未稅小計" value={formatNTD(quote.subtotal)} />
              <Row label="營業稅 (5%)" value={formatNTD(quote.taxAmount)} />
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-primary px-4 py-3 text-primary-foreground">
              <span className="font-medium">含稅總計</span>
              <span className="text-xl font-black">{formatNTD(quote.totalInclTax)}</span>
            </div>

            {quote.status === "pending" && (
              <p className="mt-4 rounded-md bg-amber-50 p-3 text-xs text-amber-700">
                ※ 以上為系統即時試算，正式報價單需經專人審核核准後方可下載。
              </p>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => navigate("/")}>
            再詢一筆
          </Button>
          <Button
            className="flex-1"
            onClick={() => navigate(`/track?no=${quote.quoteNo}`)}
          >
            追蹤此單進度
          </Button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          {BRAND.companyName}．如有疑問請聯繫 {BRAND.email}
        </p>
      </main>
    </div>
  );
}

function CenterShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-center">
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}
