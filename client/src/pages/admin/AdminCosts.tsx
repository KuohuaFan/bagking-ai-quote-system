import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { formatNTD, formatNumber } from "@/lib/format";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CostItem } from "@shared/types";

type FormState = {
  itemName: string;
  material: string;
  baseCost: string;
  printingCost: string;
  moq: string;
  note: string;
};

const EMPTY: FormState = {
  itemName: "",
  material: "",
  baseCost: "",
  printingCost: "",
  moq: "100",
  note: "",
};

export default function AdminCosts() {
  const utils = trpc.useUtils();
  const { data: items, isLoading } = trpc.admin.listCostItems.useQuery();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteTarget, setDeleteTarget] = useState<CostItem | null>(null);

  const invalidate = () => utils.admin.listCostItems.invalidate();

  const createM = trpc.admin.createCostItem.useMutation({
    onSuccess: () => {
      invalidate();
      setOpen(false);
      toast.success("已新增品項");
    },
    onError: (e) => toast.error(e.message),
  });
  const updateM = trpc.admin.updateCostItem.useMutation({
    onSuccess: () => {
      invalidate();
      setOpen(false);
      toast.success("已更新品項");
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteM = trpc.admin.deleteCostItem.useMutation({
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success("已刪除品項");
    },
    onError: (e) => toast.error(e.message),
  });

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY);
    setOpen(true);
  };

  const openEdit = (item: CostItem) => {
    setEditId(item.id);
    setForm({
      itemName: item.itemName,
      material: item.material,
      baseCost: String(item.baseCost),
      printingCost: String(item.printingCost),
      moq: String(item.moq),
      note: item.note ?? "",
    });
    setOpen(true);
  };

  const handleSubmit = () => {
    const payload = {
      itemName: form.itemName.trim(),
      material: form.material.trim(),
      baseCost: Number(form.baseCost),
      printingCost: Number(form.printingCost),
      moq: parseInt(form.moq, 10),
      note: form.note.trim() || undefined,
    };
    if (!payload.itemName || !payload.material) {
      toast.error("請填寫品項與材質");
      return;
    }
    if (!Number.isFinite(payload.baseCost) || !Number.isFinite(payload.printingCost)) {
      toast.error("成本須為數字");
      return;
    }
    if (!Number.isInteger(payload.moq) || payload.moq <= 0) {
      toast.error("起訂量須為正整數");
      return;
    }
    if (editId) updateM.mutate({ id: editId, ...payload });
    else createM.mutate(payload);
  };

  const saving = createM.isPending || updateM.isPending;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif-tc text-2xl font-black text-slate-900">成本資料庫</h1>
          <p className="mt-1 text-sm text-slate-500">
            維護包袋品項基礎成本，供 AI 詢價時模糊比對與計價。
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1 h-4 w-4" /> 新增品項
        </Button>
      </div>

      <Card className="mt-5">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center p-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>品項</TableHead>
                    <TableHead>材質</TableHead>
                    <TableHead className="text-right">基礎成本</TableHead>
                    <TableHead className="text-right">印刷加工費</TableHead>
                    <TableHead className="text-right">起訂量</TableHead>
                    <TableHead>備註</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items?.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.itemName}</TableCell>
                      <TableCell>{item.material}</TableCell>
                      <TableCell className="text-right">{formatNTD(item.baseCost)}</TableCell>
                      <TableCell className="text-right">{formatNTD(item.printingCost)}</TableCell>
                      <TableCell className="text-right">{formatNumber(item.moq)}</TableCell>
                      <TableCell className="max-w-40 truncate text-xs text-slate-500">
                        {item.note || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(item)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-rose-600"
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 className="h-4 w-4" />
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

      {/* 新增/編輯對話框 */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editId ? "編輯品項" : "新增品項"}</DialogTitle>
            <DialogDescription>填寫品項成本資訊，將用於 AI 詢價計價。</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="品項名稱">
                <Input
                  value={form.itemName}
                  onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                  placeholder="環保袋"
                />
              </Field>
              <Field label="材質">
                <Input
                  value={form.material}
                  onChange={(e) => setForm({ ...form, material: e.target.value })}
                  placeholder="不織布"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="基礎成本 (元)">
                <Input
                  type="number"
                  value={form.baseCost}
                  onChange={(e) => setForm({ ...form, baseCost: e.target.value })}
                  placeholder="14"
                />
              </Field>
              <Field label="印刷加工費 (元)">
                <Input
                  type="number"
                  value={form.printingCost}
                  onChange={(e) => setForm({ ...form, printingCost: e.target.value })}
                  placeholder="3"
                />
              </Field>
            </div>
            <Field label="起訂量 (MOQ)">
              <Input
                type="number"
                value={form.moq}
                onChange={(e) => setForm({ ...form, moq: e.target.value })}
                placeholder="100"
              />
            </Field>
            <Field label="備註（選填）">
              <Input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="材質規格說明等"
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {editId ? "儲存變更" : "新增"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 刪除確認 */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>確認刪除「{deleteTarget?.itemName}」？</AlertDialogTitle>
            <AlertDialogDescription>
              刪除後將無法復原，且 AI 詢價時不再比對此品項。歷史報價單不受影響。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700"
              onClick={() => deleteTarget && deleteM.mutate({ id: deleteTarget.id })}
            >
              確認刪除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-slate-600">{label}</Label>
      {children}
    </div>
  );
}
