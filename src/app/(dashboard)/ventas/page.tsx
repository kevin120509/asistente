'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Header } from '@/components/layout';
import { Button, Card, Modal, Select, Input } from '@/components/ui';
import { ProductSearch, CartItem, PaymentRow } from '@/components/pos';
import { useClients, useCreateSale, useTransactions, useDeleteTransaction, useFinalizeTransaction, useCategories, useCreateCategory, useUpdateCategory } from '@/lib/queries';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  ShoppingCart,
  CreditCard,
  User,
  Plus,
  Check,
  Receipt,
  AlertCircle,
  Package,
  Calculator,
  Trash2,
  History,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type { Product, CartItem as CartItemType, PaymentEntry } from '@/types';

export default function VentasPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  // Cart state
  const [cart, setCart] = useState<CartItemType[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryPrice, setNewCategoryPrice] = useState<number>(0);
  const [categoryError, setCategoryError] = useState('');
  const [categoryModalMode, setCategoryModalMode] = useState<'create' | 'edit'>('create');
  
  // Free Sale State
  const [saleMode, setSaleMode] = useState<'inventory' | 'free'>('inventory');
  const [freeSaleDescription, setFreeSaleDescription] = useState('Venta Libre');
  const [freeSaleAmount, setFreeSaleAmount] = useState<number>(0);

  // Payment state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [payments, setPayments] = useState<PaymentEntry[]>([
    { id: crypto.randomUUID(), method: 'Efectivo', amount: 0 },
  ]);

  // History state
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [finalizeId, setFinalizeId] = useState<string | null>(null);

  // Success state
  const [showSuccess, setShowSuccess] = useState(false);

  // Queries
  const { data: clients = [] } = useClients();
  const { data: categories = [] } = useCategories('income');
  const createSale = useCreateSale();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  
  // Fetch recent sales for history
  const { data: salesHistory, isLoading: isLoadingHistory } = useTransactions('sale');
  const deleteTransaction = useDeleteTransaction();
  const finalizeTransaction = useFinalizeTransaction();

  // Auto-open logic
  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      router.replace('/ventas');
    }
  }, [searchParams, router]);

  // Calculations
  const itemsSubtotal = useMemo(() => {
    if (saleMode === 'free') return freeSaleAmount;
    // En modo inventario no se cobra por producto; el monto vendrá del paquete.
    return 0;
  }, [saleMode, freeSaleAmount]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const packagePrice = selectedCategory?.price ? Number(selectedCategory.price) : 0;

  const total = useMemo(() => Math.max(0, itemsSubtotal + packagePrice), [itemsSubtotal, packagePrice]);

  const totalPaid = useMemo(
    () => payments.reduce((sum, p) => sum + p.amount, 0),
    [payments]
  );

  const remaining = useMemo(() => total - totalPaid, [total, totalPaid]);

  // If remaining > 0 and client selected, it becomes credit (debt)
  const creditAmount = remaining > 0 && selectedClientId ? remaining : 0;
  const changeAmount = remaining < 0 ? Math.abs(remaining) : 0;

  const hasBaseItems = saleMode === 'free' ? freeSaleAmount > 0 : cart.length > 0;
  const baseReady = (hasBaseItems || packagePrice > 0) && total > 0;
  const canCompletePaidSale = baseReady && (remaining <= 0 || (remaining > 0 && !!selectedClientId));
  const canSavePendingSale = baseReady;
  
  // We can open payment modal if base is ready
  const canStartPayment = baseReady; 
  // We can save as pending if base is ready (requires client usually, but logic handles generic pending too)
  const canSavePending = baseReady;

  // Cart handlers
  const handleAddToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                subtotal: 0,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          subtotal: 0,
        },
      ];
    });
  }, []);

  const handleUpdateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => item.product.id !== productId));
      } else {
        setCart((prev) =>
          prev.map((item) =>
            item.product.id === productId
              ? {
                  ...item,
                  quantity,
                  subtotal: 0,
                  // subtotal stays 0 for rentals as price is per package
                }
              : item
          )
        );
      }
    },
    []
  );

  const handleRemoveFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  // Payment handlers
  const handleAddPayment = useCallback(() => {
    setPayments((prev) => [
      ...prev,
      { id: crypto.randomUUID(), method: 'Efectivo', amount: 0 },
    ]);
  }, []);

  const handleUpdatePayment = useCallback(
    (id: string, updates: Partial<PaymentEntry>) => {
      setPayments((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
      );
    },
    []
  );

  const handleRemovePayment = useCallback((id: string) => {
    setPayments((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // Open payment modal
  const handleOpenPayment = () => {
    // Pre-fill first payment with total
    setPayments([{ id: crypto.randomUUID(), method: 'Efectivo', amount: total }]);
    setIsPaymentOpen(true);
  };

  // Complete sale
  const handleCompleteSale = async (status: 'paid' | 'pending' = 'paid') => {
    try {
      // Prepare items
      let saleItems = [];
      if (saleMode === 'inventory') {
        saleItems = cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          unitPrice: 0,
        }));
      } else {
        saleItems = [{
          description: freeSaleDescription,
          quantity: 1,
          unitPrice: freeSaleAmount,
          productId: undefined, // Explicitly undefined for custom item
        }];
      }

      // Add package as custom item if selected
      if (selectedCategory && packagePrice > 0) {
        saleItems = [
          ...saleItems,
          {
            description: selectedCategory.name,
            quantity: 1,
            unitPrice: packagePrice,
            productId: undefined,
          },
        ];
      }

      // Prepare payments depending on status
      let finalPayments: { method: PaymentEntry['method']; amount: number }[] = [];

      if (status === 'paid') {
        finalPayments = payments.map((p) => ({
          method: p.method,
          amount: p.amount,
        }));

        // Add credit payment if needed
        if (creditAmount > 0 && selectedClientId) {
          finalPayments.push({
            method: 'Crédito',
            amount: creditAmount,
          });
        }
      } else {
        // Pending sale
        // If client is selected, treat the entire amount as Credit to track debt
        if (selectedClientId) {
          finalPayments.push({
            method: 'Crédito',
            amount: total,
          });
        }
      }

      await createSale.mutateAsync({
        clientId: selectedClientId || undefined,
        categoryId: selectedCategoryId || undefined,
        items: saleItems,
        payments: finalPayments,
        discountAmount: 0,
      });

      // Reset and show success
      setCart([]);
      setSelectedClientId('');
      setSelectedCategoryId('');
      setFreeSaleAmount(0);
      setFreeSaleDescription('Venta Libre');
      setPayments([{ id: crypto.randomUUID(), method: 'Efectivo', amount: 0 }]);
      setIsPaymentOpen(false);
      setShowSuccess(true);

      // Hide success after 3s
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error('Error creating sale:', error);
    }
  };

  const handleDeleteSale = async () => {
    if (!deleteId) return;
    try {
      await deleteTransaction.mutateAsync(deleteId);
      setDeleteId(null);
    } catch (error) {
      console.error('Error deleting sale:', error);
    }
  };

  const handleFinalizeSale = async () => {
    if (!finalizeId) return;
    try {
      await finalizeTransaction.mutateAsync(finalizeId);
      setFinalizeId(null);
    } catch (error) {
      console.error('Error finalizing sale:', error);
    }
  };

  const handleSaveCategory = async () => {
    if (!newCategoryName.trim()) {
      setCategoryError('Ingresa un nombre para el paquete.');
      return;
    }

    if (Number.isNaN(newCategoryPrice) || newCategoryPrice < 0) {
      setCategoryError('Ingresa un precio válido (0 o mayor).');
      return;
    }

    try {
      if (categoryModalMode === 'create') {
        const created = await createCategory.mutateAsync({
          name: newCategoryName.trim(),
          type: 'income',
          icon: null,
          price: newCategoryPrice,
        });

        setSelectedCategoryId(created.id);
      } else if (selectedCategoryId) {
        await updateCategory.mutateAsync({
          id: selectedCategoryId,
          updates: {
            name: newCategoryName.trim(),
            price: newCategoryPrice,
          },
        });
      }

      setNewCategoryName('');
      setNewCategoryPrice(0);
      setCategoryError('');
      setIsCategoryModalOpen(false);
    } catch (error) {
      console.error('Error saving category:', error);
      setCategoryError('No se pudo guardar el paquete. Inténtalo de nuevo.');
    }
  };

  return (
    <div className="p-4 lg:p-6 min-h-screen lg:h-screen flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 lg:mb-0">
        <Header title="Nueva Venta" subtitle="Punto de Venta" />
        <Button
          variant="secondary"
          className="flex items-center gap-2"
          onClick={() => setIsHistoryOpen(true)}
        >
          <History className="w-4 h-4" />
          Historial de Ventas
        </Button>
      </div>

      {/* Success notification */}
      {showSuccess && (
        <div className="fixed top-4 right-4 z-50 p-4 bg-emerald-500 text-white rounded-xl shadow-lg flex items-center gap-3 animate-in slide-up">
          <Check className="w-6 h-6" />
          <span className="font-medium">¡Venta completada exitosamente!</span>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="flex gap-4 mb-4 mt-4 lg:mt-0 overflow-x-auto pb-2 lg:pb-0">
        <button
          onClick={() => setSaleMode('inventory')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors font-medium border whitespace-nowrap ${
            saleMode === 'inventory' 
              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50' 
              : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'
          }`}
        >
          <Package className="w-4 h-4" />
          Inventario
        </button>
        <button
          onClick={() => setSaleMode('free')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors font-medium border whitespace-nowrap ${
            saleMode === 'free' 
              ? 'bg-blue-500/20 text-blue-400 border-blue-500/50' 
              : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'
          }`}
        >
          <Calculator className="w-4 h-4" />
          Venta Libre
        </button>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0 lg:overflow-hidden">
        {/* Main Content Area */}
        <div className="lg:col-span-2 flex flex-col gap-4 min-h-0 lg:overflow-y-auto lg:pr-2">
          
          {saleMode === 'inventory' ? (
            <>
              {/* Search */}
              <ProductSearch onAddToCart={handleAddToCart} cart={cart} />

              {/* Cart items */}
              <Card className="flex-1 overflow-hidden flex flex-col min-h-[300px]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5" />
                    Carrito
                    {cart.length > 0 && (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full text-sm">
                        {cart.length}
                      </span>
                    )}
                  </h3>
                  {cart.length > 0 && (
                    <button
                      onClick={() => setCart([])}
                      className="text-sm text-gray-400 hover:text-red-400 transition-colors"
                    >
                      Limpiar carrito
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-gray-500">
                    <div className="text-center">
                      <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Busca y agrega productos al carrito</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto space-y-3">
                    {cart.map((item) => (
                      <CartItem
                        key={item.product.id}
                        item={item}
                        onUpdateQuantity={handleUpdateQuantity}
                        onRemove={handleRemoveFromCart}
                        maxStock={item.product.current_stock}
                      />
                    ))}
                  </div>
                )}
              </Card>
            </>
          ) : (
            <Card className="flex-1 flex flex-col justify-center items-center min-h-[400px]">
               <div className="w-full max-w-md space-y-6">
                 <div className="text-center mb-8">
                   <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                     <Calculator className="w-8 h-8 text-blue-400" />
                   </div>
                   <h3 className="text-xl font-bold text-gray-100">Venta Rápida</h3>
                   <p className="text-gray-400">Ingresa el monto directo sin descontar inventario</p>
                 </div>

                 <Input 
                   label="Descripción (Opcional)"
                   placeholder="Ej: Servicio vario"
                   value={freeSaleDescription}
                   onChange={(e) => setFreeSaleDescription(e.target.value)}
                 />

                 <div className="space-y-2">
                   <label className="text-sm font-medium text-gray-300">Monto de Venta</label>
                   <div className="relative">
                     <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                     <input
                       type="number"
                       className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-8 pr-4 py-3 text-2xl font-bold text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                       placeholder="0"
                       value={freeSaleAmount || ''}
                       onChange={(e) => setFreeSaleAmount(parseFloat(e.target.value) || 0)}
                     />
                   </div>
                 </div>
               </div>
            </Card>
          )}
        </div>

        {/* Summary sidebar */}
        <div className="flex flex-col gap-4 lg:overflow-y-auto">
          {/* Client selection */}
          <Card>
            <div className="flex items-center gap-2 mb-3">
              <User className="w-5 h-5 text-gray-400" />
              <span className="font-medium text-gray-100">Cliente (opcional)</span>
            </div>
            <Select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              placeholder="Venta general"
              options={clients.map((client) => ({
                value: client.id,
                label: `${client.name}${client.total_debt > 0 ? ` (Debe: ${formatCurrency(client.total_debt)})` : ''}`,
              }))}
            />
             {selectedClientId && (
                <div className="mt-2 p-2 bg-blue-500/10 border border-blue-500/20 rounded text-xs text-blue-300">
                  Si el pago es menor al total, la diferencia se agregará a la deuda del cliente.
                </div>
              )}
          </Card>

          {/* Paquetes (categorías) */}
          <Card>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-gray-400" />
                <span className="font-medium text-gray-100">Paquetes</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="gap-2"
                onClick={() => {
                  setCategoryError('');
                  setNewCategoryName('');
                  setNewCategoryPrice(0);
                  setCategoryModalMode('create');
                  setIsCategoryModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Nuevo
              </Button>
            </div>
            <Select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              placeholder="Selecciona un paquete"
              options={categories.map((category) => ({
                value: category.id,
                label: `${category.name}${category.price ? ` • ${formatCurrency(Number(category.price))}` : ''}`,
              }))}
            />
            <div className="mt-3 p-3 bg-gray-800/60 border border-gray-800 rounded-lg">
              <p className="text-xs text-gray-400 mb-1">Costo de la categoría</p>
              <p className="text-lg font-semibold text-gray-100">
                {selectedCategory ? formatCurrency(packagePrice) : 'Selecciona un paquete'}
              </p>
              <p className="text-xs text-gray-500 mt-1">Los paquetes se guardan como categorías.</p>
              {selectedCategory && (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      setCategoryModalMode('edit');
                      setCategoryError('');
                      setNewCategoryName(selectedCategory.name);
                      setNewCategoryPrice(packagePrice);
                      setIsCategoryModalOpen(true);
                    }}
                  >
                    Editar paquete
                  </Button>
                </div>
              )}
            </div>
          </Card>

          {/* Totals */}
          <Card className="flex-1">
            <h3 className="text-lg font-semibold text-gray-100 mb-4">Resumen</h3>

            <div className="space-y-3">
              <div className="flex justify-between text-gray-400">
                <span>{saleMode === 'free' ? 'Monto libre' : 'Productos (sin precio)'}</span>
                <span>{formatCurrency(itemsSubtotal)}</span>
              </div>

              {selectedCategory && (
                <div className="flex justify-between text-gray-400">
                  <span>Paquete: {selectedCategory.name}</span>
                  <span className="text-emerald-300">{formatCurrency(packagePrice)}</span>
                </div>
              )}

              <div className="h-px bg-gray-700" />

              <div className="flex justify-between text-xl font-bold">
                <span className="text-gray-100">Total</span>
                <span className="text-emerald-400">{formatCurrency(total)}</span>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <Button
                size="lg"
                className="w-full"
                onClick={handleOpenPayment}
                disabled={!canStartPayment}
              >
                <CreditCard className="w-5 h-5 mr-2" />
                Registrar pago
              </Button>

              <Button
                size="lg"
                variant="secondary"
                className="w-full"
                disabled={!canSavePending || createSale.isPending}
                onClick={() => handleCompleteSale('pending')}
              >
                Guardar como pendiente
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* New Category Modal */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title={categoryModalMode === 'create' ? 'Nuevo paquete' : 'Editar paquete'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCategoryModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSaveCategory}
              loading={categoryModalMode === 'create' ? createCategory.isPending : updateCategory.isPending}
            >
              Guardar
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Nombre del paquete"
            placeholder="Ej: Cumpleaños Premium"
            value={newCategoryName}
            onChange={(e) => {
              setNewCategoryName(e.target.value);
              if (categoryError) setCategoryError('');
            }}
          />

          <Input
            type="number"
            label="Precio del paquete"
            placeholder="0"
            value={Number.isNaN(newCategoryPrice) ? '' : newCategoryPrice}
            onChange={(e) => {
              setNewCategoryPrice(parseFloat(e.target.value) || 0);
              if (categoryError) setCategoryError('');
            }}
            min={0}
          />

          {categoryError && (
            <p className="text-sm text-red-300">{categoryError}</p>
          )}
          <p className="text-xs text-gray-500">
            Los paquetes se guardan como categorías de ingreso para asociarlos a la venta.
          </p>
        </div>
      </Modal>

      {/* Payment Modal */}
      <Modal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        title="Métodos de Pago"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsPaymentOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => handleCompleteSale('paid')}
              disabled={!canCompletePaidSale}
              loading={createSale.isPending}
            >
              <Receipt className="w-5 h-5 mr-2" />
              Completar venta
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {/* Total to pay */}
          <div className="p-4 bg-gray-800/50 rounded-xl text-center">
            <p className="text-gray-400 text-sm">Total a pagar</p>
            <p className="text-3xl font-bold text-emerald-400 mt-1">
              {formatCurrency(total)}
            </p>
          </div>

          {/* Payment methods */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-gray-100">Pagos recibidos</h4>
              <Button variant="ghost" size="sm" onClick={handleAddPayment}>
                <Plus className="w-4 h-4 mr-1" />
                Agregar método
              </Button>
            </div>

            {payments.map((payment) => (
              <PaymentRow
                key={payment.id}
                payment={payment}
                onUpdate={handleUpdatePayment}
                onRemove={handleRemovePayment}
                canRemove={payments.length > 1}
                remainingAmount={remaining}
              />
            ))}
          </div>

          {/* Calculations */}
          <div className="grid grid-cols-2 gap-4">
             {/* Cambio */}
             {changeAmount > 0 && (
               <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                 <p className="text-sm text-emerald-400">Cambio a devolver</p>
                 <p className="text-2xl font-bold text-gray-100">{formatCurrency(changeAmount)}</p>
               </div>
             )}

             {/* Credito/Deuda */}
             {creditAmount > 0 && (
               <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                 <p className="text-sm text-amber-400">Pasa a deuda (Crédito)</p>
                 <p className="text-2xl font-bold text-gray-100">{formatCurrency(creditAmount)}</p>
               </div>
             )}
          </div>

          {/* Warnings */}
          {remaining > 0 && !selectedClientId && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
               <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
               <div className="text-sm text-red-200">
                 <p className="font-bold">Faltan {formatCurrency(remaining)} por cubrir.</p>
                 <p>Debes seleccionar un cliente para registrar la diferencia como deuda (crédito), o agregar más pagos.</p>
               </div>
            </div>
          )}
        </div>
      </Modal>

      {/* History Modal */}
      <Modal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        title="Historial de Ventas Recientes"
        size="lg"
      >
        <div className="space-y-4">
          {isLoadingHistory ? (
             <div className="flex justify-center py-8">
               <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
             </div>
          ) : !salesHistory || salesHistory.length === 0 ? (
             <div className="text-center py-8 text-gray-500">
               No hay ventas registradas.
             </div>
          ) : (
            <div className="space-y-2">
              {salesHistory.slice(0, 10).map((sale) => (
                <div key={sale.id} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg group">
                  <div className="flex flex-col">
                    <span className="font-medium text-gray-200">
                      {sale.items?.[0]?.description || (sale.items?.[0]?.product?.name) || 'Venta'}
                      {(sale.items?.length || 0) > 1 && ` (+${(sale.items?.length || 0) - 1} items)`}
                    </span>
                    <span className="text-xs text-gray-500">
                      {formatDateTime(sale.transaction_date)} • {sale.client?.name || 'Venta General'}
                    </span>
                    <div className="flex gap-2 text-xs mt-1">
                      {/* Show status like Dashboard */}
                      {sale.service_status === 'completed' && (
                         <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Terminado
                         </span>
                      )}
                      {/* Show pending payment warning if any */}
                      {/* (Logic could be refined but this is history snapshot) */}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-emerald-400">{formatCurrency(sale.total_amount)}</span>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {sale.service_status !== 'completed' && (
                        <button
                           onClick={() => setFinalizeId(sale.id)}
                           className="p-1.5 text-blue-400 hover:bg-blue-500/10 rounded"
                           title="Marcar como recogida/finalizada"
                        >
                           <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteId(sale.id)}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded"
                        title="Eliminar venta"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Delete/Finalize Confirmation Modals */}
      <Modal
         isOpen={!!deleteId}
         onClose={() => setDeleteId(null)}
         title="Eliminar Venta"
         footer={
            <>
               <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancelar</Button>
               <Button className="bg-red-600 hover:bg-red-700" onClick={handleDeleteSale} loading={deleteTransaction.isPending}>Eliminar</Button>
            </>
         }
      >
         <p className="text-gray-300">¿Estás seguro de eliminar esta venta permanentemente?</p>
      </Modal>

      <Modal
         isOpen={!!finalizeId}
         onClose={() => setFinalizeId(null)}
         title="Finalizar Servicio"
         footer={
            <>
               <Button variant="secondary" onClick={() => setFinalizeId(null)}>Cancelar</Button>
               <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleFinalizeSale} loading={finalizeTransaction.isPending}>Confirmar Recogida</Button>
            </>
         }
      >
         <p className="text-gray-300">¿Confirmas que la lavadora ha sido recogida y el servicio finalizado?</p>
      </Modal>

    </div>
  );
}