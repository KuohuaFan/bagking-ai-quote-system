import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { formatDateTime, formatNTD, formatNumber } from "@/lib/format";
import QuotationDocument from "@/components/QuotationDocument";
import { CheckCircle2, Clock, Eye, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Quote } from "@shared/types";

export default function AdminPending() {
  const utils = trpc.useUtils();
  const { data: quotes, isLoading } = trpc.admin.listQuotes.useQuery({ status: "pending" });
  const [preview, setPreview] = useState<Quote | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Quote | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const review = trpc.admin.review.useMutation({
    onSuccess: () => {
      utils.admin.listQuotes.invalidate();
      setRejectTarget(null);
      setRejectNote("");
      setPreview(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleApprove = (q: Quote) => {
    review.mutate(
      { id: q.id, action: "approved" },
      { onSuccess: () => toast.success(`已核准 ${q.quoteNo}`) },
    );
  };

  const handleReject = () => {
    if (!rejectTarget) return;
    review.mutate(
      { id: rejectTarget.id, action: "rejected", reviewNote: rejectNote.trim() || undefined },
      { onSuccess: () => toast.success(`已拒絕 ${rejectTarget.quoteNo}`) },
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="font-serif-tc text-2xl font-black text-slate-900">待審核詢價</h1>
      <p className="mt-1 text-sm text-slate-500">
        確認 AI 解析與計價結果後，核准產生正式報價單，或拒絕並註記原因。
      </p>

      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      )}

      {!isLoading && (quotes?.length ?? 0) === 0 && (
        <Card className="mt-8">
          <CardContent className="flex flex-col items-center p-12 text-center text-slate-500">
            <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            <p className="mt-3 font-medium">目前沒有待審核的詢價</p>
            <p className="text-sm">新的詢價送出後會出現在這裡。</p>
          </CardContent>
        </Card>
      )}

      <div className="mt-6 space-y-4">
        {quotes?.map((q) => {
          const specs = Array.isArray(q.specs) ? (q.specs as string[]) : [];
          return (
            <Card key={q.id}>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-primary">{q.quoteNo}</span>
                      <Badge variant="outline" className="gap-1 border-amber-300 bg-amber-50 text-amber-700">
                        <Clock className="h-3 w-3" /> 待審核
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(q.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">含稅總計</p>
                    <p className="text-xl font-black text-primary">{formatNTD(q.totalInclTax)}</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-y-2 text-sm sm:grid-cols-4">
                  <Cell label="品項" value={`${q.parsedItem}${q.parsedMaterial ? `（${q.parsedMaterial}）` : ""}`} />
                  <Cell label="數量" value={formatNumber(q.quantity)} />
                  <Cell label="含稅單價" value={formatNTD(q.unitPriceInclTax)} />
                  <Cell label="客戶" value={q.customerName || "—"} />
                </div>

                <div className="mt-2 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
                  原始需求：{q.rawInput}
                  {specs.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {specs.map((s) => (
                        <Badge key={s} variant="secondary" className="text-[10px]">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPreview(q)}>
                    <Eye className="mr-1 h-4 w-4" /> 預覽報價單
                  </Button>
                  <div className="flex-1" />
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-rose-300 text-rose-600 hover:bg-rose-50"
                    onClick={() => setRejectTarget(q)}
                    disabled={review.isPending}
                  >
                    <XCircle className="mr-1 h-4 w-4" /> 拒絕
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleApprove(q)}
                    disabled={review.isPending}
                  >
                    {review.isPending ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="mr-1 h-4 w-4" />
                    )}
                    核准 (Approve)
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 預覽報價單 */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>報價單預覽</DialogTitle>
            <DialogDescription>核准後客戶即可下載此份報價單。</DialogDescription>
          </DialogHeader>
          {preview && <QuotationDocument quote={preview} />}
          {preview && (
            <DialogFooter>
              <Button
                variant="outline"
                className="border-rose-300 text-rose-600"
                onClick={() => {
                  setRejectTarget(preview);
                }}
              >
                拒絕
              </Button>
              <Button onClick={() => handleApprove(preview)} disabled={review.isPending}>
                核准 (Approve)
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* 拒絕對話框 */}
      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>拒絕詢價 {rejectTarget?.quoteNo}</DialogTitle>
            <DialogDescription>請填寫拒絕原因（將顯示給客戶查詢時參考）。</DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="例如：此規格目前無法生產 / 數量未達起訂量"
            className="min-h-24"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              取消
            </Button>
            <Button
              className="bg-rose-600 hover:bg-rose-700"
              onClick={handleReject}
              disabled={review.isPending}
            >
              確認拒絕
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-slate-500">{label}</p>
      <p className="font-medium text-slate-900">{value}</p>
    </div>
  );
}
