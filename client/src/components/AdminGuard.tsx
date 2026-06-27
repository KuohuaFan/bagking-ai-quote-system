import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import { BRAND } from "@/lib/brand";
import { Loader2, ShieldAlert } from "lucide-react";
import { useLocation } from "wouter";

/**
 * 後台守門：未登入導向登入，已登入但非 admin 顯示無權限。
 */
export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
        <div className="text-center">
          <p className="font-serif-tc text-2xl font-black text-primary">{BRAND.companyName} 管理後台</p>
          <p className="mt-2 text-sm text-slate-500">請登入以管理詢價與報價審核。</p>
        </div>
        <Button size="lg" onClick={() => (window.location.href = getLoginUrl())}>
          登入後台
        </Button>
        <button className="text-xs text-slate-400 hover:text-primary" onClick={() => navigate("/")}>
          ← 回客戶端首頁
        </button>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <ShieldAlert className="h-12 w-12 text-amber-500" />
        <p className="text-lg font-bold text-slate-900">您沒有後台管理權限</p>
        <p className="max-w-sm text-sm text-slate-500">
          此帳號（{user.email || user.name}）非管理員。如需開通，請聯繫系統擁有者於資料庫將 role 設為 admin。
        </p>
        <Button variant="outline" onClick={() => navigate("/")}>
          回客戶端首頁
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
