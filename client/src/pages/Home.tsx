import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { BRAND } from "@/lib/brand";
import { formatNTD, formatNumber } from "@/lib/format";
import { toast } from "sonner";
import {
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  FileText,
  Loader2,
  PackageSearch,
  Search,
  Sparkles,
} from "lucide-react";

const EXAMPLES = [
  "我要訂製環保袋 1000 個，要印 Logo",
  "想做 500 個帆布托特包，雙面印刷",
  "保溫便當袋 300 個，鋁箔內裡",
  "牛津布後背包 100 個，要印公司標誌",
];

export default function Home() {
  const [, navigate] = useLocation();
  const [rawInput, setRawInput] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [trackNo, setTrackNo] = useState("");

  const submit = trpc.quote.submit.useMutation({
    onSuccess: (data) => {
      toast.success(`詢價完成！單號 ${data.quoteNo}`);
      navigate(`/result/${data.quoteNo}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSubmit = () => {
    if (rawInput.trim().length < 2) {
      toast.error("請輸入您的詢價需求");
      return;
    }
    submit.mutate({
      rawInput: rawInput.trim(),
      customerName: customerName.trim() || undefined,
      customerContact: customerContact.trim() || undefined,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <PackageSearch className="h-5 w-5" />
            </div>
            <div>
              <p className="font-serif-tc text-lg font-black leading-none text-primary">
                {BRAND.companyName}
              </p>
              <p className="text-[10px] text-slate-400">{BRAND.tagline}</p>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/track")}>
              <Search className="mr-1 h-4 w-4" /> 查詢報價
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/admin")}>
              管理員登入
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero + 詢價表單 */}
      <main className="container py-10 lg:py-16">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          {/* 左：說明 */}
          <div>
            <Badge className="mb-4 bg-brand-gold/15 text-brand-gold-foreground hover:bg-brand-gold/15">
              <Sparkles className="mr-1 h-3 w-3" /> AI 智慧詢報價
            </Badge>
            <h1 className="font-serif-tc text-4xl font-black leading-tight text-slate-900 lg:text-5xl">
              用一句話，
              <br />
              <span className="text-primary">完成包袋報價</span>
            </h1>
            <p className="mt-5 max-w-md text-slate-600">
              直接用口語描述您的需求，AI 會自動解析品項、數量與規格，比對歷史成本並即時試算含稅報價，再由專人審核後產出正式報價單。
            </p>

            <div className="mt-8 space-y-4">
              <Step
                icon={<Bot className="h-5 w-5" />}
                title="AI 意圖解析"
                desc="自動辨識品項、數量、印刷與材質需求"
              />
              <Step
                icon={<Calculator className="h-5 w-5" />}
                title="即時計價引擎"
                desc="38% 毛利定價、5% 營業稅、數量級距折扣"
              />
              <Step
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="專人審核"
                desc="業務確認後核發，確保報價準確"
              />
              <Step
                icon={<FileText className="h-5 w-5" />}
                title="專業報價單"
                desc="一鍵下載／列印含稅報價單 PDF"
              />
            </div>
          </div>

          {/* 右：表單 */}
          <Card className="border-slate-200 shadow-lg">
            <CardContent className="p-6">
              <h2 className="mb-1 text-lg font-bold text-slate-900">開始詢價</h2>
              <p className="mb-4 text-sm text-slate-500">
                以口語輸入需求，例如品項、數量、是否印 Logo。
              </p>

              <Textarea
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder="例如：我要訂製環保袋 1000 個，要印 Logo"
                className="min-h-28 resize-none"
              />

              <div className="mt-3 flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setRawInput(ex)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 transition hover:border-primary/40 hover:text-primary"
                  >
                    {ex}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="您的稱呼 / 公司（選填）"
                />
                <Input
                  value={customerContact}
                  onChange={(e) => setCustomerContact(e.target.value)}
                  placeholder="聯絡方式（選填）"
                />
              </div>

              <Button
                className="mt-5 w-full"
                size="lg"
                onClick={handleSubmit}
                disabled={submit.isPending}
              >
                {submit.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> AI 解析與計價中…
                  </>
                ) : (
                  <>
                    取得即時報價 <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>

              {/* 快速查詢 */}
              <div className="mt-6 rounded-lg bg-slate-50 p-4">
                <p className="mb-2 text-xs font-medium text-slate-500">
                  已有詢價單號？輸入查詢進度
                </p>
                <div className="flex gap-2">
                  <Input
                    value={trackNo}
                    onChange={(e) => setTrackNo(e.target.value)}
                    placeholder="BK-20260627-0001"
                    className="bg-white"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => trackNo.trim() && navigate(`/track?no=${trackNo.trim()}`)}
                  >
                    查詢
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 計價說明 */}
        <PricingExplainer />
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {BRAND.companyName}．AI 智慧詢報價系統
      </footer>
    </div>
  );
}

function Step({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <p className="font-semibold text-slate-900">{title}</p>
        <p className="text-sm text-slate-500">{desc}</p>
      </div>
    </div>
  );
}

function PricingExplainer() {
  const { data } = trpc.quote.config.useQuery();
  if (!data) return null;
  return (
    <div className="mt-14 rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="mb-4 text-center font-serif-tc text-xl font-bold text-slate-900">
        透明的計價邏輯
      </h3>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg bg-slate-50 p-4 text-center">
          <p className="text-sm text-slate-500">毛利定價</p>
          <p className="mt-1 text-2xl font-black text-primary">
            {Math.round(data.grossMargin * 100)}%
          </p>
          <p className="mt-1 text-xs text-slate-400">售價 = 成本 / {(1 - data.grossMargin).toFixed(2)}</p>
        </div>
        <div className="rounded-lg bg-slate-50 p-4 text-center">
          <p className="text-sm text-slate-500">營業稅</p>
          <p className="mt-1 text-2xl font-black text-primary">
            {Math.round(data.taxRate * 100)}%
          </p>
          <p className="mt-1 text-xs text-slate-400">含稅單價 = 未稅 × {(1 + data.taxRate).toFixed(2)}</p>
        </div>
        <div className="rounded-lg bg-slate-50 p-4 text-center">
          <p className="text-sm text-slate-500">數量級距折扣</p>
          <p className="mt-1 text-2xl font-black text-primary">最高 8%</p>
          <p className="mt-1 text-xs text-slate-400">量越大、單價越優惠</p>
        </div>
      </div>
      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>
              <th className="px-4 py-2 text-left">數量級距</th>
              <th className="px-4 py-2 text-right">折扣</th>
            </tr>
          </thead>
          <tbody>
            {data.discountTiers
              .slice()
              .reverse()
              .map((t) => (
                <tr key={t.minQty} className="border-t border-slate-100">
                  <td className="px-4 py-2 text-slate-700">{t.label}</td>
                  <td className="px-4 py-2 text-right font-medium text-slate-900">
                    {formatNumber(Math.round((1 - t.factor) * 100))}%
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">
        範例：環保袋（成本 14）→ 未稅 {formatNTD(14 / 0.62)} → 含稅 {formatNTD((14 / 0.62) * 1.05)}
      </p>
    </div>
  );
}
