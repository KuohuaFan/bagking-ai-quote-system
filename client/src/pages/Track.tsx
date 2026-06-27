import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { BRAND } from "@/lib/brand";
import { formatDateTime, formatNTD, formatNumber, STATUS_COLOR, STATUS_LABEL } from "@/lib/format";
import QuotationDocument from "@/components/QuotationDocument";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Home,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { Quote } from "@shared/types";

export default function Track() {
  const [, navigate] = useLocation();
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState<string>("");

  // 支援 /track?no=BK-xxxx 自動查詢
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const no = sp.get("no");
    if (no) {
      setInput(no);
      setSubmitted(no);
    }
  }, []);

  const query = trpc.quote.track.useQuery(
    { quoteNo: submitted },
    { enabled: !!submitted, retry: false },
  );

  const handleSearch = () => {
    if (input.trim().length < 3) {
      toast.error("請輸入正確的詢價單號");
      return;
    }
    setSubmitted(input.trim());
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white no-print">
        <div className="container flex h-16 items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:text-primary"
              onClick={() => navigate("/")}
            >
              <Home className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">回首頁</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:text-primary"
              onClick={() => window.history.back()}
              aria-label="上一頁"
            >
              <ChevronLeft className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">上一頁</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:text-primary"
              onClick={() => window.history.forward()}
              aria-label="下一頁"
            >
              <span className="hidden sm:inline">下一頁</span>
              <ChevronRight className="h-4 w-4 sm:ml-1" />
            </Button>
          </div>
          <span className="font-serif-tc font-bold text-primary">{BRAND.companyName}</span>
        </div>
      </header>

      <main className="container max-w-3xl py-10">
        <div className="no-print">
          <h1 className="font-serif-tc text-2xl font-black text-slate-900">查詢報價進度</h1>
          <p className="mt-1 text-sm text-slate-500">
            輸入您的詢價單號，查看審核狀態並下載已核准的報價單。
          </p>

          <div className="mt-5 flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="例如：BK-20260627-0001"
            />
            <Button onClick={handleSearch}>
              <Search className="mr-1 h-4 w-4" /> 查詢
            </Button>
          </div>
        </div>

        {submitted && query.isLoading && (
          <div className="mt-10 flex flex-col items-center text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="mt-2 text-sm">查詢中…</p>
          </div>
        )}

        {submitted && !query.isLoading && !query.data && (
          <Card className="mt-8 border-rose-200 no-print">
            <CardContent className="flex flex-col items-center p-8 text-center">
              <XCircle className="h-10 w-10 text-rose-400" />
              <p className="mt-3 font-medium text-slate-800">查無此詢價單號</p>
              <p className="mt-1 text-sm text-slate-500">請確認單號是否正確（格式如 BK-YYYYMMDD-XXXX）。</p>
            </CardContent>
          </Card>
        )}

        {query.data && <TrackResult quote={query.data} />}
      </main>
    </div>
  );
}

function TrackResult({ quote }: { quote: Quote }) {
  const specs = Array.isArray(quote.specs) ? (quote.specs as string[]) : [];

  return (
    <div className="mt-8">
      {/* 狀態摘要 */}
      <Card className="no-print">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-slate-500">詢價單號</p>
              <p className="font-mono text-lg font-bold text-primary">{quote.quoteNo}</p>
            </div>
            <Badge variant="outline" className={STATUS_COLOR[quote.status]}>
              {quote.status === "pending" && <Clock className="mr-1 h-3 w-3" />}
              {STATUS_LABEL[quote.status]}
            </Badge>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-3">
            <Cell label="品項" value={`${quote.parsedItem || "—"}${quote.parsedMaterial ? `（${quote.parsedMaterial}）` : ""}`} />
            <Cell label="數量" value={formatNumber(quote.quantity)} />
            <Cell label="含稅單價" value={formatNTD(quote.unitPriceInclTax)} />
            <Cell label="含稅總計" value={formatNTD(quote.totalInclTax)} highlight />
            <Cell label="詢價時間" value={formatDateTime(quote.createdAt)} />
            {quote.reviewedAt && <Cell label="審核時間" value={formatDateTime(quote.reviewedAt)} />}
          </div>

          {specs.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {specs.map((s) => (
                <Badge key={s} variant="secondary">
                  {s}
                </Badge>
              ))}
            </div>
          )}

          {quote.status === "rejected" && quote.reviewNote && (
            <p className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">
              拒絕原因：{quote.reviewNote}
            </p>
          )}
          {quote.status === "pending" && (
            <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-700">
              報價審核中，核准後即可下載正式報價單。
            </p>
          )}
        </CardContent>
      </Card>

      {/* 已核准 → 顯示報價單與下載 */}
      {quote.status === "approved" && (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between no-print">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <FileText className="h-4 w-4 text-primary" /> 正式報價單
            </h2>
            <Button onClick={() => window.print()}>
              <Download className="mr-1 h-4 w-4" /> 下載 / 列印 PDF
            </Button>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <QuotationDocument quote={quote} />
          </div>
          <p className="mt-2 text-center text-xs text-slate-400 no-print">
            提示：列印視窗中選擇「另存為 PDF」即可下載報價單。
          </p>
        </div>
      )}
    </div>
  );
}

function Cell({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <p className="text-slate-500">{label}</p>
      <p className={highlight ? "font-bold text-primary" : "font-medium text-slate-900"}>{value}</p>
    </div>
  );
}
