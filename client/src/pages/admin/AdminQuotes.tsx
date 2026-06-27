import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { formatDateTime, formatNTD, formatNumber, STATUS_COLOR, STATUS_LABEL } from "@/lib/format";
import QuotationDocument from "@/components/QuotationDocument";
import { Eye, Loader2, Printer } from "lucide-react";
import type { Quote } from "@shared/types";

type StatusFilter = "all" | "pending" | "approved" | "rejected";

const TABS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "pending", label: "待審核" },
  { key: "approved", label: "已核准" },
  { key: "rejected", label: "已拒絕" },
];

export default function AdminQuotes() {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [preview, setPreview] = useState<Quote | null>(null);

  const { data: quotes, isLoading } = trpc.admin.listQuotes.useQuery(
    filter === "all" ? undefined : { status: filter },
  );

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif-tc text-2xl font-black text-slate-900">所有詢價記錄</h1>
      <p className="mt-1 text-sm text-slate-500">瀏覽完整詢價歷史，可依狀態篩選並檢視報價單。</p>

      <div className="mt-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${
              filter === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-slate-200 bg-white text-slate-600 hover:border-primary/40"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="mt-5">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (quotes?.length ?? 0) === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">此分類目前沒有詢價記錄。</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>單號</TableHead>
                    <TableHead>品項</TableHead>
                    <TableHead className="text-right">數量</TableHead>
                    <TableHead className="text-right">含稅總計</TableHead>
                    <TableHead>狀態</TableHead>
                    <TableHead>詢價時間</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotes?.map((q) => (
                    <TableRow key={q.id}>
                      <TableCell className="font-mono text-xs font-medium text-primary">
                        {q.quoteNo}
                      </TableCell>
                      <TableCell className="max-w-40 truncate">
                        {q.parsedItem}
                        {q.parsedMaterial ? `（${q.parsedMaterial}）` : ""}
                      </TableCell>
                      <TableCell className="text-right">{formatNumber(q.quantity)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatNTD(q.totalInclTax)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={STATUS_COLOR[q.status]}>
                          {STATUS_LABEL[q.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDateTime(q.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setPreview(q)}>
                          <Eye className="mr-1 h-4 w-4" /> 檢視
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>報價單 {preview?.quoteNo}</DialogTitle>
            <DialogDescription>
              {preview && STATUS_LABEL[preview.status]}
              {preview?.status === "rejected" && preview.reviewNote ? `：${preview.reviewNote}` : ""}
            </DialogDescription>
          </DialogHeader>
          {preview && <QuotationDocument quote={preview} />}
          {preview?.status === "approved" && (
            <DialogFooter>
              <Button onClick={() => window.print()}>
                <Printer className="mr-1 h-4 w-4" /> 列印 / 下載 PDF
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
