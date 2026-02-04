"use client";

import { useMemo, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { useBusiness } from "@/providers/BusinessProvider";
import { useProducts, useTransactions, useClients } from "@/lib/queries";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import {
  DollarSign,
  ShoppingCart,
  Users,
  Loader2,
  Receipt,
  SlidersHorizontal,
  Calendar,
  CreditCard,
  AlertTriangle,
} from "lucide-react";
import Link from "next/link";

function toDateInputValue(date: Date) {
  const tzOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 10);
}

function getDateRange(anchor: Date, timeframe: "day" | "week" | "month") {
  const start = new Date(anchor);
  const end = new Date(anchor);

  if (timeframe === "day") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  if (timeframe === "week") {
    const day = anchor.getDay();
    const diffToMonday = (day + 6) % 7;
    start.setDate(anchor.getDate() - diffToMonday);
    start.setHours(0, 0, 0, 0);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  end.setMonth(anchor.getMonth() + 1, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export default function ReportsPage() {
  const { business, loading: businessLoading } = useBusiness();
  const productsQuery = useProducts();
  const transactionsQuery = useTransactions();
  const clientsQuery = useClients();

  const [timeframe, setTimeframe] = useState<"day" | "week" | "month">("day");
  const [anchorDate, setAnchorDate] = useState<string>(() =>
    toDateInputValue(new Date()),
  );
  
  const transactions = transactionsQuery?.data || [];
  const clients = clientsQuery?.data || [];

  const isLoading =
    businessLoading ||
    productsQuery?.isLoading ||
    transactionsQuery?.isLoading ||
    clientsQuery?.isLoading;

  const getPaidAmount = (t: any) => {
    if (!t.payments || t.payments.length === 0) return 0;
    return t.payments
      .filter((p: any) => p.method !== "Crédito")
      .reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
  };

  const filtered = useMemo(() => {
    const [year, month, day] = anchorDate.split("-").map(Number);
    const anchor = new Date(year, month - 1, day);

    const range = getDateRange(anchor, timeframe);

    const filteredTransactions = transactions.filter((t) => {
      const date = new Date(t.transaction_date);
      return (
        date.getTime() >= range.start.getTime() &&
        date.getTime() <= range.end.getTime()
      );
    });

    const sales = filteredTransactions.filter((t) => t.type === "sale");
    const expenses = filteredTransactions.filter((t) => t.type === "expense");

    const totalSales = sales.reduce((sum, t) => sum + getPaidAmount(t), 0);
    const totalExpenses = expenses.reduce((sum, t) => sum + t.total_amount, 0);
    const balance = totalSales - totalExpenses;

    // Receivables logic: Clients with debt > 0
    // Note: This is GLOBAL status, as debt accumulates over time, not just this day.
    // However, user might want to see who owes money right now.
    const receivables = clients.filter((c) => c.total_debt > 0);
    
    // Payables logic: Expenses marked as debt (not fully paid)
    // Filter expenses that have payment method 'Crédito' or are pending
    // We should look at ALL expenses, not just today's, for global payables, 
    // BUT usually report filters by period. 
    // Let's keep Payables filtered by date range (expenses incurred in this period that were credit)
    // OR create a global section for Pending Payables.
    // User asked "Pendiente por pagar" as a list in Reports.
    // Let's show filtered payables (expenses in this period) AND maybe a global summary if needed.
    // For now, let's stick to the period filter for consistency with "Ingresos/Gastos", 
    // BUT for "Pending Payables", it usually means outstanding debt regardless of date.
    // Let's assume User wants to see ALL outstanding Payables if timeframe is not limiting context?
    // Actually, "Por cobrar" (Receivables) is typically a snapshot of NOW.
    // Let's make "Por cobrar" and "Por pagar" global lists (ignoring date filter) 
    // because debt exists regardless of when it originated.
    
    const globalPayables = transactions.filter(t => 
      t.type === 'expense' && 
      t.payments?.some((p:any) => p.method === 'Crédito') 
      // Add logic to check if it's still unpaid if we track partial payments on expenses?
      // For now simple system: if method is Credit, it's fully payable? 
      // Or we check status 'debt'.
      // Our expenses have a status implicitly via payments.
    );

    return {
      range,
      sales, // Filtered by date
      expenses, // Filtered by date
      activeReceivables: receivables, // Global
      activePayables: globalPayables, // Global (simple implementation)
      balance,
      totalSales,
      totalExpenses,
      totalReceivable: receivables.reduce((sum, c) => sum + c.total_debt, 0),
      totalPayable: globalPayables.reduce((sum, t) => sum + t.total_amount, 0),
    };
  }, [anchorDate, timeframe, transactions, clients]);

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
        <span className="ml-3 text-gray-400">Cargando datos...</span>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold text-gray-100">
            Reportes Financieros
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Resumen de operaciones y estado financiero
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 bg-gray-900/50 p-2 rounded-xl border border-gray-800">
             <Select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as any)}
                options={[
                  { value: "day", label: "Vista Diaria" },
                  { value: "week", label: "Vista Semanal" },
                  { value: "month", label: "Vista Mensual" },
                ]}
                className="w-full sm:w-40 bg-gray-800 border-gray-700"
              />

             {timeframe === 'month' ? (
               <div className="flex gap-2">
                 <Select
                   value={new Date(anchorDate).getMonth().toString()}
                   onChange={(e) => {
                     const date = new Date(anchorDate);
                     date.setMonth(parseInt(e.target.value));
                     setAnchorDate(toDateInputValue(date));
                   }}
                   options={[
                     { value: '0', label: 'Enero' },
                     { value: '1', label: 'Febrero' },
                     { value: '2', label: 'Marzo' },
                     { value: '3', label: 'Abril' },
                     { value: '4', label: 'Mayo' },
                     { value: '5', label: 'Junio' },
                     { value: '6', label: 'Julio' },
                     { value: '7', label: 'Agosto' },
                     { value: '8', label: 'Septiembre' },
                     { value: '9', label: 'Octubre' },
                     { value: '10', label: 'Noviembre' },
                     { value: '11', label: 'Diciembre' },
                   ]}
                   className="w-32 bg-gray-800 border-gray-700"
                 />
                 <Input
                   type="number"
                   value={new Date(anchorDate).getFullYear()}
                   onChange={(e) => {
                     const date = new Date(anchorDate);
                     date.setFullYear(parseInt(e.target.value));
                     setAnchorDate(toDateInputValue(date));
                   }}
                   className="w-24 bg-gray-800 border-gray-700"
                 />
               </div>
             ) : (
               <div className="relative">
                 <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                 <Input
                   type="date"
                   value={anchorDate}
                   onChange={(e) => setAnchorDate(e.target.value)}
                   className="pl-9 w-full sm:w-auto bg-gray-800 border-gray-700"
                 />
               </div>
             )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Balance */}
        <Card padding="sm" className="!p-4 bg-gray-800/40 border-gray-700/50">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${filtered.balance >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Balance ({timeframe === 'day' ? 'Día' : timeframe === 'week' ? 'Semana' : 'Mes'})</p>
              <p className={`text-xl font-bold ${filtered.balance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(filtered.balance)}
              </p>
            </div>
          </div>
        </Card>

        {/* Cobrado */}
        <Card padding="sm" className="!p-4 bg-gray-800/40 border-gray-700/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Ingresos Cobrados</p>
              <p className="text-xl font-bold text-blue-400">
                {formatCurrency(filtered.totalSales)}
              </p>
            </div>
          </div>
        </Card>

         {/* Gastado */}
         <Card padding="sm" className="!p-4 bg-gray-800/40 border-gray-700/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
              <Receipt className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Total Gastos</p>
              <p className="text-xl font-bold text-red-400">
                {formatCurrency(filtered.totalExpenses)}
              </p>
            </div>
          </div>
        </Card>

        {/* Por Cobrar (Global) */}
        <Card padding="sm" className="!p-4 bg-amber-500/10 border-amber-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
              <Users className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-xs text-amber-300">Total por Cobrar (Global)</p>
              <p className="text-xl font-bold text-amber-400">
                {formatCurrency(filtered.totalReceivable)}
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* SECCIÓN 1: INGRESOS */}
        <Card className="h-full">
          <div className="flex items-center justify-between mb-4 border-b border-gray-800 pb-3">
            <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2">
               <ShoppingCart className="w-5 h-5" />
               Ingresos
            </h3>
            <span className="text-xs bg-gray-800 px-2 py-1 rounded text-gray-400">
               {filtered.sales.length} regs
            </span>
          </div>
          
          <div className="space-y-6 max-h-[400px] overflow-auto pr-2">
            {filtered.sales.length === 0 ? (
               <p className="text-center text-gray-500 py-8">No hay ingresos en este periodo.</p>
            ) : (
              <>
                {/* Paquetes Section */}
                {filtered.sales.filter(s => s.category_id).length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Paquetes</h4>
                    <div className="space-y-2">
                      {filtered.sales.filter(s => s.category_id).map((sale) => (
                        <div key={sale.id} className="flex justify-between items-center p-3 bg-gray-800/30 rounded-lg hover:bg-gray-800/50 transition-colors">
                            <div>
                              <p className="text-sm font-medium text-gray-200">
                                  {sale.items?.[0]?.description || (sale.items?.[0]?.product?.name) || sale.description || 'Venta'}
                              </p>
                              <p className="text-xs text-gray-500">{formatDateTime(sale.transaction_date)}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-emerald-400">+{formatCurrency(getPaidAmount(sale))}</p>
                              <p className="text-xs text-blue-400">{sale.client?.name || 'Cliente Casual'}</p>
                            </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Venta Libre Section */}
                {filtered.sales.filter(s => !s.category_id).length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Venta Libre</h4>
                    <div className="space-y-2">
                      {filtered.sales.filter(s => !s.category_id).map((sale) => (
                        <div key={sale.id} className="flex justify-between items-center p-3 bg-gray-800/30 rounded-lg hover:bg-gray-800/50 transition-colors">
                            <div>
                              <p className="text-sm font-medium text-gray-200">
                                  {sale.items?.[0]?.description || (sale.items?.[0]?.product?.name) || sale.description || 'Venta Libre'}
                              </p>
                              <p className="text-xs text-gray-500">{formatDateTime(sale.transaction_date)}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-emerald-400">+{formatCurrency(getPaidAmount(sale))}</p>
                              <p className="text-xs text-blue-400">{sale.client?.name || 'Cliente Casual'}</p>
                            </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Card>

        {/* SECCIÓN 2: GASTOS */}
        <Card className="h-full">
          <div className="flex items-center justify-between mb-4 border-b border-gray-800 pb-3">
            <h3 className="text-lg font-semibold text-red-400 flex items-center gap-2">
               <Receipt className="w-5 h-5" />
               Gastos
            </h3>
            <span className="text-xs bg-gray-800 px-2 py-1 rounded text-gray-400">
               {filtered.expenses.length} regs
            </span>
          </div>
          <div className="space-y-3 max-h-[400px] overflow-auto pr-2">
             {filtered.expenses.length === 0 ? (
               <p className="text-center text-gray-500 py-8">No hay gastos en este periodo.</p>
            ) : filtered.expenses.map((expense) => {
               const isCredit = expense.payments?.some((p:any) => p.method === 'Crédito');
               return (
                  <div key={expense.id} className="flex justify-between items-center p-3 bg-gray-800/30 rounded-lg hover:bg-gray-800/50 transition-colors">
                     <div>
                        <p className="text-sm font-medium text-gray-200">{expense.description || 'Gasto'}</p>
                        <p className="text-xs text-gray-500">{formatDateTime(expense.transaction_date)}</p>
                     </div>
                     <div className="text-right">
                        <p className={`text-sm font-bold ${isCredit ? 'text-amber-400' : 'text-red-400'}`}>
                           -{formatCurrency(expense.total_amount)}
                        </p>
                        {isCredit && <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1 py-0.5 rounded">A CRÉDITO</span>}
                     </div>
                  </div>
               );
            })}
          </div>
        </Card>

        {/* SECCIÓN 3: CLIENTES POR COBRAR (Global) */}
        <Card className="h-full border-amber-500/20 bg-amber-500/5">
          <div className="flex items-center justify-between mb-4 border-b border-amber-500/20 pb-3">
            <h3 className="text-lg font-semibold text-amber-400 flex items-center gap-2">
               <Users className="w-5 h-5" />
               Clientes por Cobrar
            </h3>
          </div>
          <div className="space-y-3 max-h-[300px] overflow-auto pr-2">
            {filtered.activeReceivables.length === 0 ? (
               <div className="text-center py-8">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500/50 mx-auto mb-2" />
                  <p className="text-emerald-500/70 text-sm">¡Excelente! No hay clientes con deuda.</p>
               </div>
            ) : filtered.activeReceivables.map((client) => (
               <div key={client.id} className="flex justify-between items-center p-3 bg-gray-900/60 rounded-lg border border-amber-500/10">
                  <div className="flex items-center gap-3">
                     <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold text-xs">
                        {client.name.substring(0,2).toUpperCase()}
                     </div>
                     <div>
                        <p className="text-sm font-medium text-gray-200">{client.name}</p>
                        <p className="text-xs text-gray-500">{client.phone || 'Sin teléfono'}</p>
                     </div>
                  </div>
                  <p className="text-sm font-bold text-amber-400">{formatCurrency(client.total_debt)}</p>
               </div>
            ))}
          </div>
          <div className="mt-4 pt-3 border-t border-amber-500/20 text-center">
             <Link href="/clientes" className="text-xs text-amber-300 hover:text-amber-200 font-medium">
                Gestionar Clientes y Deudas →
             </Link>
          </div>
        </Card>

        {/* SECCIÓN 4: PENDIENTE POR PAGAR (Global) */}
        <Card className="h-full bg-gray-900/20">
          <div className="flex items-center justify-between mb-4 border-b border-gray-800 pb-3">
            <h3 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
               <CreditCard className="w-5 h-5 text-gray-400" />
               Pendiente por Pagar
            </h3>
          </div>
          <div className="space-y-3 max-h-[300px] overflow-auto pr-2">
             {filtered.activePayables.length === 0 ? (
               <p className="text-center text-gray-500 py-8">No tienes cuentas por pagar pendientes.</p>
             ) : filtered.activePayables.map((t) => (
                <div key={t.id} className="flex justify-between items-center p-3 bg-gray-800/30 rounded-lg border border-gray-700/30">
                   <div>
                      <p className="text-sm font-medium text-gray-200">{t.description || 'Gasto a crédito'}</p>
                      <p className="text-xs text-gray-500">{formatDateTime(t.transaction_date)}</p>
                   </div>
                   <p className="text-sm font-bold text-gray-300">{formatCurrency(t.total_amount)}</p>
                </div>
             ))}
          </div>
        </Card>

      </div>
    </div>
  );
}
