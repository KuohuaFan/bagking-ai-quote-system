import { useMemo } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { formatNTD } from "@/lib/format";
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  TrendingUp,
  ArrowRight,
} from "lucide-react";

export default function AdminDashboard() {
  const [, navigate] = useLocation();
  const { data: quotes } = trpc.admin.listQuotes.useQuery(undefined);

  const stats = useMemo(() => {
    const list = quotes ?? [];
    const pending = list.filter((q) => q.status === "pending");
    const approved = list.filter((q) => q.status === "approved");
    const rejected = list.filter((q) => q.status === "rejected");
    const approvedTotal = approved.reduce((sum, q) => sum + Number(q.totalInclTax || 0), 0);
    return {
      total: list.length,
      pending: pending.length,
      approved: approved.length,
      rejected: rejected.length,
      approvedTotal,
    };
  }, [quotes]);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="font-serif-tc text-2xl font-black text-slate-900">後台總覽</h1>
      <p className="mt-1 text-sm text-slate-500">即時掌握詢價量、審核狀態與已核准報價金額。</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<ClipboardCheck className="h-5 w-5" />}
          label="待審核"
          value={stats.pending}
          accent="text-amber-600 bg-amber-50"
          onClick={() => navigate("/admin/pending")}
        />
        <StatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          label="已核准"
          value={stats.approved}
          accent="text-emerald-600 bg-emerald-50"
        />
        <StatCard
          icon={<XCircle className="h-5 w-5" />}
          label="已拒絕"
          value={stats.rejected}
          accent="text-rose-600 bg-rose-50"
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="累計詢價"
          value={stats.total}
          accent="text-primary bg-primary/10"
        />
      </div>

      <Card className="mt-6 border-primary/20 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
        <CardContent className="flex items-center justify-between p-6">
          <div>
            <p className="text-sm opacity-80">已核准報價總金額（含稅）</p>
            <p className="mt-1 text-3xl font-black">{formatNTD(stats.approvedTotal)}</p>
          </div>
          <TrendingUp className="h-10 w-10 opacity-40" />
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <ActionCard
          title="處理待審核詢價"
          desc={`目前有 ${stats.pending} 筆詢價等待您審核`}
          onClick={() => navigate("/admin/pending")}
        />
        <ActionCard
          title="瀏覽所有詢價記錄"
          desc="查看完整歷史與狀態"
          onClick={() => navigate("/admin/quotes")}
        />
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={onClick ? "cursor-pointer transition hover:shadow-md" : ""}
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg ${accent}`}>
          {icon}
        </div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-black text-slate-900">{value}</p>
      </CardContent>
    </Card>
  );
}

function ActionCard({ title, desc, onClick }: { title: string; desc: string; onClick: () => void }) {
  return (
    <Card className="cursor-pointer transition hover:shadow-md" onClick={onClick}>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="font-semibold text-slate-900">{title}</p>
          <p className="text-sm text-slate-500">{desc}</p>
        </div>
        <ArrowRight className="h-5 w-5 text-primary" />
      </CardContent>
    </Card>
  );
}
