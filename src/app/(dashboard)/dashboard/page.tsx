'use client';

import { useMemo, useState } from 'react';
import { Button, Card, Input, Modal, Select } from '@/components/ui';
import { useBusiness } from '@/providers/BusinessProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useProducts, useTransactions, useFinalizeTransaction, useAddPayment, useCreateExpense, useCategories } from '@/lib/queries';
import { useBackup } from '@/lib/queries/useBackup';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  Package,
  AlertTriangle,
  Loader2,
  Plus,
  CreditCard,
  Clock,
  Calendar,
  WashingMachine,
  DollarSign,
  TrendingDown,
  TrendingUp,
  User,
  MapPin,
  CheckCircle2,
  Receipt,
  PlusCircle,
  Wallet,
  Download,
  Phone,
} from 'lucide-react';
import Link from 'next/link';

function getLocalDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { business, loading: businessLoading } = useBusiness();
  const productsQuery = useProducts();
  const transactionsQuery = useTransactions();
  const finalizeTransaction = useFinalizeTransaction();
  const addPayment = useAddPayment();
  const createExpense = useCreateExpense();
  const categoriesQuery = useCategories();
  const backupMutation = useBackup();

  // Selected date for "Corte" and Sales list
  const [selectedDate, setSelectedDate] = useState<string>(getLocalDateString);

  // Filters State
  const [activeTab, setActiveTab] = useState<'pending' | 'pickup' | 'completed'>('pickup');
  
  // Expense Modal State
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    amount: 0,
    description: '',
    paymentMethod: 'Efectivo',
  });

  const [selectedSale, setSelectedSale] = useState<any>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'Efectivo' | 'Tarjeta' | 'Transferencia'>('Efectivo');

  const products = productsQuery?.data || [];
  const transactions = transactionsQuery?.data || [];
  const categories = categoriesQuery?.data || [];

  const isLoading = businessLoading || productsQuery?.isLoading || transactionsQuery?.isLoading || categoriesQuery?.isLoading;

  const getPaidAmount = (t: any) => {
    if (!t.payments || t.payments.length === 0) return 0;
    return t.payments
      .filter((p: any) => p.method !== 'Crédito')
      .reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
  };

  const processedData = useMemo(() => {
    // 1. Daily Calculation Logic
    const [year, month, day] = selectedDate.split('-').map(Number);
    // Create logic for "Day Match" using local strings to avoid timezone mess
    const isSameDate = (dateStr: string) => {
        if (!dateStr) return false;
        // Assume dateStr is ISO or similar. We need to compare LOCAL day.
        // We'll use the same `getLocalDateString` logic for target dates
        const d = new Date(dateStr);
        // Adjust for timezone to get "Local Representation" if it's UTC
        // But wait, if we use `toDateString` or similar it uses browser locale.
        // Let's use string comparison on YYYY-MM-DD slice if possible?
        // Risky if UTC vs Local mismatch.
        // Let's stick to the "Offset" hack which seemed to be the attempt before, but cleaner.
        // Actually, just compare:
        const dLocal = new Date(d.getTime() - (d.getTimezoneOffset() * 60000));
        const isoDate = dLocal.toISOString().split('T')[0];
        return isoDate === selectedDate;
    };
    
    // --- Transactions for the List (Created Today) ---
    // We keep showing Sales CREATED today in the list? 
    // OR Sales that have activity today?
    // usually "Rentas del Día" = Sales Created Today.
    const dayTransactions = transactions.filter((t) => isSameDate(t.transaction_date));

    const salesList = dayTransactions
      .filter((t) => t.type === 'sale')
      .map((t) => {
        const paidAmount = getPaidAmount(t);
        const itemsText = (t.items || [])
          .map((it: any) => it.description || it.product?.name || 'Lavadora')
          .join(', ');
        
        let status: 'completed' | 'pending_payment' | 'active_service' = 'active_service';
        
        if (t.service_status === 'completed') {
           status = 'completed';
        } else if (paidAmount < t.total_amount) {
           status = 'pending_payment';
        } else {
           status = 'active_service';
        }

        return {
          id: t.id,
          time: formatDateTime(t.transaction_date),
          amount: paidAmount, // Paid so far
          totalAmount: t.total_amount,
          status: status,
          pendingAmount: Math.max(0, t.total_amount - paidAmount),
          itemsText,
          clientName: t.client?.name || 'Cliente Casual',
          raw: t,
        };
      });

    // Categorize for the Tabs
    const pendingSales = salesList.filter(s => s.status === 'pending_payment');
    const pickupSales = salesList.filter(s => s.status === 'active_service'); // "Por Recoger"
    const completedSales = salesList.filter(s => s.status === 'completed'); // "Finalizados"

    // --- Financials (Cash Flow for Today) ---
    // We want payments made TODAY, regardless of when sale was created.
    let cashIn = 0;
    let digitalIn = 0;

    // Breakdown by payment method for TODAY
    const dailyBreakdown = dayTransactions
        .filter(t => t.type === 'sale')
        .reduce((acc, t) => {
            if (!t.payments) return acc;
            t.payments.forEach((p: any) => {
                if (p.method === 'Efectivo') acc.cash += (p.amount || 0);
                else if (p.method === 'Tarjeta') acc.card += (p.amount || 0);
                else if (p.method === 'Transferencia') acc.transfer += (p.amount || 0);
            });
            return acc;
        }, { cash: 0, card: 0, transfer: 0 });

    transactions.forEach(t => {
       if (t.type === 'sale') {
          // Check payments
          if (t.payments) {
             t.payments.forEach((p: any) => {
                // If payment date matches selectedDate
                // Use created_at if available, or fall back to transaction_date if it's the initial payment?
                // We'll rely on p.created_at
                const pDate = p.created_at || t.transaction_date;
                if (isSameDate(pDate)) {
                   if (p.method === 'Efectivo') cashIn += (p.amount || 0);
                   else if (p.method !== 'Crédito') digitalIn += (p.amount || 0);
                }
             });
          }
       }
    });

    const expenses = dayTransactions.filter((t) => t.type === 'expense');
    const totalExpenses = expenses.reduce((sum, t) => sum + t.total_amount, 0);
    
    const cashCollected = cashIn + digitalIn;
    const balance = cashCollected - totalExpenses;

    // --- Active Rentals (Global) ---
    const activeRentals = transactions
      .filter((t) => t.type === 'sale' && t.service_status !== 'completed')
      .map((t) => {
         const paidAmount = getPaidAmount(t);
         const itemsText = (t.items || [])
          .map((it: any) => it.description || it.product?.name || 'Lavadora')
          .join(', ');
         
         let status: 'pending_payment' | 'active_service';
         if (paidAmount < t.total_amount) status = 'pending_payment';
         else status = 'active_service';

         return {
            id: t.id,
            date: formatDateTime(t.transaction_date),
            status,
            clientName: t.client?.name || 'Cliente Casual',
            address: t.client?.address,
            itemsText,
            raw: t,
            totalAmount: t.total_amount,
            pendingAmount: Math.max(0, t.total_amount - paidAmount),
         };
      })
      .sort((a, b) => new Date(a.raw.transaction_date).getTime() - new Date(b.raw.transaction_date).getTime());

    return { 
      sales: salesList,
      pendingSales,
      pickupSales,
      completedSales,
      balance, 
      cashCollected,
      incomeDetails: { cash: cashIn, digital: digitalIn },
      totalExpenses,
      activeRentals,
      dailyBreakdown,
    };
  }, [transactions, selectedDate]);

  const sortedInventory = useMemo(() => {
     return [...products].sort((a, b) => {
        const aLow = a.current_stock < a.min_stock;
        const bLow = b.current_stock < b.min_stock;
        if (aLow && !bLow) return -1;
        if (!aLow && bLow) return 1;
        return a.name.localeCompare(b.name);
     });
  }, [products]);

  const handleSaleClick = (sale: any) => {
    setSelectedSale(sale);
    if (sale.status === 'pending_payment') {
      setPaymentAmount(sale.pendingAmount);
    }
    setIsStatusModalOpen(true);
  };

  const handleFinalizeService = async () => {
    if (!selectedSale) return;
    try {
      await finalizeTransaction.mutateAsync(selectedSale.id);
      setIsStatusModalOpen(false);
    } catch (error) {
      console.error('Error finalizing service:', error);
    }
  };

  const handleAddPayment = async () => {
    if (!selectedSale) return;
    try {
      await addPayment.mutateAsync({
        transactionId: selectedSale.id,
        amount: paymentAmount,
        method: paymentMethod,
      });
      setIsStatusModalOpen(false);
    } catch (error) {
      console.error('Error adding payment:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
        <span className="ml-3 text-gray-400">Cargando datos...</span>
      </div>
    );
  }

  // Calculate separate counts for the "Por Recoger" section
  const readyToPickupCount = processedData.activeRentals.filter(r => r.status === 'active_service').length;
  const pendingPaymentCount = processedData.activeRentals.filter(r => r.status === 'pending_payment').length;

  const handleCreateExpense = async () => {
    try {
      if (!expenseForm.amount) return;
      await createExpense.mutateAsync({
        amount: expenseForm.amount,
        description: expenseForm.description,
        categoryId: null,
        paymentMethod: expenseForm.paymentMethod as any,
      });
      setIsExpenseModalOpen(false);
      setExpenseForm({ amount: 0, description: '', paymentMethod: 'Efectivo' });
    } catch (error) {
      console.error('Error creating expense:', error);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold text-gray-100">Renta de Lavadoras</h1>
          <p className="text-sm text-gray-400 mt-1">
            {business?.name || 'Administración'}
             {user?.email && <span className="text-gray-600 mx-2">•</span>}
             {user?.email}
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative w-full md:w-auto">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="pl-9 w-full md:w-48 bg-gray-900/50 border-gray-700"
            />
          </div>
          
          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
             <Button 
                onClick={() => setIsExpenseModalOpen(true)} 
                variant="secondary"
                className="whitespace-nowrap border border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 bg-transparent"
             >
                 <PlusCircle className="w-4 h-4 mr-2" />
                 Nuevo Gasto
             </Button>
             <Link href="/ventas?action=new">
                <Button className="whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white">
                  <Plus className="w-5 h-5 mr-2" />
                  Nueva Renta
                </Button>
             </Link>
          </div>
        </div>
      </div>

      {/* Daily Breakdown Card */}
      <Card padding="sm" className="!p-4 bg-gray-800/40 border-gray-700/50">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
               <Receipt className="w-5 h-5 text-purple-400" />
             </div>
             <div className="flex-1">
               <p className="text-xs text-gray-400">Corte del Día ({selectedDate})</p>
               <div className="grid grid-cols-3 gap-2 mt-1">
                 <div className="flex flex-col">
                   <span className="text-[10px] text-gray-500">Efectivo</span>
                   <span className="text-emerald-400 font-medium text-sm">{formatCurrency(processedData.dailyBreakdown.cash)}</span>
                 </div>
                 <div className="flex flex-col">
                   <span className="text-[10px] text-gray-500">Transfer</span>
                   <span className="text-blue-400 font-medium text-sm">{formatCurrency(processedData.dailyBreakdown.transfer)}</span>
                 </div>
                 <div className="flex flex-col">
                   <span className="text-[10px] text-gray-500">Tarjeta</span>
                   <span className="text-purple-400 font-medium text-sm">{formatCurrency(processedData.dailyBreakdown.card)}</span>
                 </div>
               </div>
             </div>
          </div>
        </Card>

      {/* Alert Section: Actives / To Pickup */}
      {processedData.activeRentals.length > 0 && (
         <div className="grid grid-cols-1 gap-4">
            <div className={`p-4 rounded-xl border ${readyToPickupCount > 0 ? 'bg-blue-500/10 border-blue-500/30' : 'bg-gray-800/50 border-gray-700/50'}`}>
               <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                     <Clock className="w-5 h-5 text-blue-400" />
                     <h3 className="font-semibold text-gray-100">Pendientes de Recoger</h3>
                  </div>
                  <span className="text-xs font-medium text-gray-400 bg-gray-800 px-2 py-1 rounded-lg border border-gray-700">
                     {processedData.activeRentals.length} totales
                  </span>
               </div>
               
               {/* Quick stats for active */}
               <div className="flex gap-4 text-xs mb-3">
                  {readyToPickupCount > 0 && (
                     <span className="text-blue-300">
                        <strong>{readyToPickupCount}</strong> listas para recoger
                     </span>
                  )}
                  {pendingPaymentCount > 0 && (
                     <span className="text-amber-300">
                        <strong>{pendingPaymentCount}</strong> con pago pendiente
                     </span>
                  )}
               </div>

               {/* Horizontal scrollable list for active rentals */}
               <div className="flex gap-3 overflow-x-auto pb-2">
                  {processedData.activeRentals.map((rental) => (
                     <div 
                        key={rental.id}
                        onClick={() => handleSaleClick({
                           ...rental.raw, 
                           status: rental.status, 
                           pendingAmount: rental.pendingAmount, 
                           totalAmount: rental.totalAmount, 
                           itemsText: rental.itemsText,
                           raw: rental.raw,
                           clientName: rental.clientName
                        })}
                        className="flex-shrink-0 w-64 p-3 bg-gray-900/60 border border-gray-700/60 rounded-lg cursor-pointer hover:bg-gray-800 transition-colors"
                     >
                        <div className="flex justify-between items-start mb-2">
                           <p className="font-medium text-gray-200 text-sm truncate">{rental.clientName}</p>
                           {rental.status === 'active_service' ? (
                              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" title="En servicio" />
                           ) : (
                              <div className="w-2 h-2 rounded-full bg-amber-400" title="Pago pendiente" />
                           )}
                        </div>
                        <p className="text-xs text-gray-400 truncate mb-1">{rental.itemsText}</p>
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                           <MapPin className="w-3 h-3" />
                           {rental.address || 'Sin dirección'}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">{rental.date}</p>
                     </div>
                  ))}
               </div>
            </div>
         </div>
      )}

      {/* Corte del Día Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="sm" className="!p-4 bg-gray-800/40 border-gray-700/50">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
               <TrendingUp className="w-5 h-5 text-emerald-400" />
             </div>
             <div>
               <p className="text-sm text-gray-400">Ingresos (Cobrado)</p>
               <p className="text-xl font-bold text-emerald-400">
                 {formatCurrency(processedData.cashCollected)}
               </p>
               <div className="flex gap-2 text-[10px] text-gray-500 mt-1">
                  <span title="Efectivo" className="flex items-center gap-1"><DollarSign className="w-3 h-3" /> {formatCurrency(processedData.incomeDetails.cash)}</span>
                  <span title="Digital" className="flex items-center gap-1"><CreditCard className="w-3 h-3" /> {formatCurrency(processedData.incomeDetails.digital)}</span>
               </div>
             </div>
          </div>
        </Card>

        <Card padding="sm" className="!p-4 bg-gray-800/40 border-gray-700/50">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
               <TrendingDown className="w-5 h-5 text-red-400" />
             </div>
             <div>
               <p className="text-sm text-gray-400">Egresos (Gastos)</p>
               <p className="text-xl font-bold text-red-400">
                 {formatCurrency(processedData.totalExpenses)}
               </p>
             </div>
          </div>
        </Card>

        <Card padding="sm" className="!p-4 bg-blue-500/10 border-blue-500/20">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
               <Wallet className="w-5 h-5 text-blue-400" />
             </div>
             <div>
               <p className="text-sm text-blue-300">Corte Final del Día</p>
               <p className="text-2xl font-bold text-blue-400">
                 {formatCurrency(processedData.balance)}
               </p>
             </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Listado de Rentas del Día con Tabs */}
        <Card className="min-h-[500px] flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-3">
            <h3 className="text-lg font-semibold text-gray-100">Rentas del Día</h3>
            {/* Tabs */}
            <div className="flex p-1 bg-gray-900/50 rounded-lg border border-gray-700/50 self-start sm:self-auto">
               <button 
                 onClick={() => setActiveTab('pending')}
                 className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${activeTab === 'pending' ? 'bg-amber-500/20 text-amber-400 shadow-sm' : 'text-gray-400 hover:text-gray-300'}`}
               >
                  Pendientes ({processedData.pendingSales.length})
               </button>
               <button 
                 onClick={() => setActiveTab('pickup')}
                 className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${activeTab === 'pickup' ? 'bg-blue-500/20 text-blue-400 shadow-sm' : 'text-gray-400 hover:text-gray-300'}`}
               >
                  Por Recoger ({processedData.pickupSales.length})
               </button>
               <button 
                 onClick={() => setActiveTab('completed')}
                 className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${activeTab === 'completed' ? 'bg-emerald-500/20 text-emerald-400 shadow-sm' : 'text-gray-400 hover:text-gray-300'}`}
               >
                  Finalizados ({processedData.completedSales.length})
               </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto pr-1 space-y-3">
             {(() => {
                const currentList = activeTab === 'pending' ? processedData.pendingSales :
                                   activeTab === 'pickup' ? processedData.pickupSales :
                                   processedData.completedSales;
                
                if (currentList.length === 0) {
                   return (
                      <div className="h-full flex flex-col items-center justify-center text-gray-500 mt-10">
                         <WashingMachine className="w-10 h-10 mb-2 opacity-50" />
                         <p>No hay rentas en esta categoría.</p>
                      </div>
                   );
                }

                return currentList.map((sale) => (
                    <div 
                      key={sale.id} 
                      onClick={() => handleSaleClick(sale)}
                      className="group p-3 bg-gray-800/50 rounded-lg border border-gray-700/50 cursor-pointer hover:bg-gray-800 transition-colors"
                    >
                      <div className="flex flex-col gap-2">
                        {/* Header: Client & Time */}
                        <div className="flex items-center justify-between">
                           <div className="flex items-center gap-2 overflow-hidden">
                              <User className="w-4 h-4 text-gray-500 flex-shrink-0" />
                              <p className="text-sm font-medium text-gray-200 truncate">{sale.clientName}</p>
                           </div>
                           <p className="text-xs text-gray-500 flex-shrink-0">{sale.time.split(',')[1]}</p>
                        </div>
    
                        {/* Content: Status & Items */}
                        <div className="flex items-center justify-between mt-1">
                           <div className="flex flex-col gap-1">
                              <div className="flex gap-2">
                                 {sale.status === 'completed' && <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/20">Finalizado</span>}
                                 {sale.status === 'pending_payment' && <span className="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20">Pago Pendiente</span>}
                                 {sale.status === 'active_service' && <span className="text-[10px] bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">En Renta</span>}
                              </div>
                              <p className="text-xs text-gray-400 truncate max-w-[180px]">{sale.itemsText}</p>
                           </div>
                           
                           <div className="text-right">
                              <p className="text-sm font-bold text-gray-200">{formatCurrency(sale.totalAmount)}</p>
                              {sale.pendingAmount > 0 && <p className="text-[10px] text-amber-400">Resta: {formatCurrency(sale.pendingAmount)}</p>}
                           </div>
                        </div>
                      </div>
                    </div>
                ));
             })()}
          </div>

          {/* List Footer Total */}
          <div className="mt-4 pt-3 border-t border-gray-700/50 flex justify-between items-center text-sm">
             <span className="text-gray-400">Total en lista</span>
             <span className="font-bold text-gray-100">
                {formatCurrency(
                   (activeTab === 'pending' ? processedData.pendingSales :
                    activeTab === 'pickup' ? processedData.pickupSales :
                    processedData.completedSales).reduce((sum, s) => sum + s.totalAmount, 0)
                )}
             </span>
          </div>
        </Card>

        {/* Inventory */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-100">Disponibilidad</h3>
            <Link href="/inventario" className="text-sm text-emerald-400 hover:text-emerald-300">
              Ver todo →
            </Link>
          </div>
          {sortedInventory.length === 0 ? (
            <div className="text-center py-8">
              <Package className="w-12 h-12 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500">No hay lavadoras</p>
            </div>
          ) : (
             <div className="space-y-3 max-h-[500px] overflow-auto pr-1">
              {sortedInventory.map((product) => {
                const isLow = product.current_stock < product.min_stock;
                return (
                  <div
                    key={product.id}
                    className={`flex items-center justify-between p-3 border rounded-lg ${
                      isLow 
                        ? 'bg-amber-500/10 border-amber-500/20' 
                        : 'bg-gray-800/50 border-gray-700/50'
                    }`}
                  >
                    <div>
                      <p className="font-medium text-sm text-gray-200">{product.name}</p>
                      {isLow && <p className="text-xs text-amber-400">Pocas unidades</p>}
                    </div>
                    <div className="text-right">
                      <p className={`text-base font-bold ${isLow ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {product.current_stock}
                      </p>
                      <p className="text-[10px] text-gray-500 uppercase">Disp.</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Sale Status Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title="Gestión de Renta"
      >
        <div className="space-y-6">
          {selectedSale && (
            <>
              {/* Info Header */}
              <div className="p-4 bg-gray-800 rounded-xl border border-gray-700">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h4 className="font-semibold text-gray-100">{selectedSale.clientName || selectedSale.raw?.client?.name}</h4>
                    <p className="text-xs text-gray-400">Renta #{selectedSale.id.slice(-4)}</p>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                    selectedSale.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                    selectedSale.status === 'pending_payment' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-blue-500/20 text-blue-400'
                  }`}>
                    {selectedSale.status === 'completed' ? 'Finalizado' :
                     selectedSale.status === 'pending_payment' ? 'Pendiente Pago' :
                     'En Renta'}
                  </div>
                </div>

                {/* Client Details */}
                <div className="flex flex-col gap-2 my-3 pb-3 border-b border-gray-700/50">
                   {selectedSale.raw?.client?.phone && (
                      <a href={`tel:${selectedSale.raw.client.phone}`} className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors w-fit">
                         <div className="p-1.5 bg-blue-500/10 rounded-lg">
                            <Phone className="w-3.5 h-3.5" />
                         </div>
                         {selectedSale.raw.client.phone}
                      </a>
                   )}
                   {selectedSale.raw?.client?.address && (
                      <a 
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedSale.raw.client.address)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-2 text-sm text-gray-300 hover:text-white transition-colors w-full"
                      >
                         <div className="p-1.5 bg-gray-700 rounded-lg flex-shrink-0 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-gray-400" />
                         </div>
                         <span className="break-words leading-tight">{selectedSale.raw.client.address}</span>
                      </a>
                   )}
                </div>
                
                <div className="py-2 mt-2 space-y-1">
                   <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Total</span>
                      <span className="font-bold text-gray-100">{formatCurrency(selectedSale.totalAmount)}</span>
                   </div>
                   {selectedSale.pendingAmount > 0 && (
                      <div className="flex justify-between text-sm">
                         <span className="text-amber-400">Pendiente</span>
                         <span className="font-bold text-amber-400">{formatCurrency(selectedSale.pendingAmount)}</span>
                      </div>
                   )}
                </div>

                <p className="text-sm text-gray-300 mt-2 bg-gray-900/50 p-2 rounded border border-gray-700/50">
                   {selectedSale.itemsText}
                </p>
              </div>

              {/* Status Specific UI */}
              {selectedSale.status === 'completed' && (
                 <div className="flex flex-col items-center justify-center p-6 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center animate-in zoom-in-95">
                    <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center mb-3">
                       <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                    </div>
                    <h3 className="text-lg font-bold text-emerald-400">Lavadora Recogida</h3>
                    <p className="text-sm text-emerald-200/70 mt-1">El servicio ha concluido exitosamente.</p>
                 </div>
              )}

              {/* Actions */}
              {selectedSale.status === 'pending_payment' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-200 text-sm">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                    <p>Falta cobrar <strong>{formatCurrency(selectedSale.pendingAmount)}</strong>.</p>
                  </div>

                  <div className="space-y-3">
                    <Input
                      label="Monto a cobrar"
                      type="number"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                    />
                    <Select
                      label="Método de pago"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as any)}
                      options={[
                        { value: 'Efectivo', label: 'Efectivo' },
                        { value: 'Tarjeta', label: 'Tarjeta' },
                        { value: 'Transferencia', label: 'Transferencia' },
                      ]}
                    />
                    <Button 
                      className="w-full" 
                      onClick={handleAddPayment}
                      loading={addPayment.isPending}
                    >
                      <CreditCard className="w-4 h-4 mr-2" />
                      Registrar Cobro
                    </Button>
                  </div>
                </div>
              )}

              {selectedSale.status === 'active_service' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-200 text-sm">
                    <Clock className="w-5 h-5 flex-shrink-0" />
                    <p>Lavadora en renta. ¿Deseas marcarla como <strong>Recogida</strong>?</p>
                  </div>
                  
                  <Button 
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={handleFinalizeService}
                    loading={finalizeTransaction.isPending}
                  >
                    <Package className="w-4 h-4 mr-2" />
                    Marcar como Recogido
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      {/* New Expense Modal */}
      <Modal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        title="Registrar Gasto"
      >
        <div className="space-y-4">
           <Input
              label="Descripción"
              placeholder="Ej. Gasolina, Comida..."
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({...expenseForm, description: e.target.value})}
           />
           <div className="grid grid-cols-1 gap-4">
              <Input
                 label="Monto"
                 type="number"
                 placeholder="0.00"
                 value={expenseForm.amount}
                 onChange={(e) => setExpenseForm({...expenseForm, amount: parseFloat(e.target.value) || 0})}
              />
           </div>
           <Select
              label="Método de pago"
              value={expenseForm.paymentMethod}
              onChange={(e) => setExpenseForm({...expenseForm, paymentMethod: e.target.value})}
              options={[
                 { value: 'Efectivo', label: 'Efectivo' },
                 { value: 'Tarjeta', label: 'Tarjeta' },
                 { value: 'Transferencia', label: 'Transferencia' },
              ]}
           />
           <Button 
               className="w-full mt-2" 
               onClick={handleCreateExpense}
               loading={createExpense.isPending}
               disabled={!expenseForm.amount}
           >
              <Receipt className="w-4 h-4 mr-2" />
              Guardar Gasto
           </Button>
        </div>
      </Modal>
    </div>
  );
}