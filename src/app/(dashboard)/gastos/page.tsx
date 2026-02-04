'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Header } from '@/components/layout';
import { Button, Card, Input, Select, Modal } from '@/components/ui';
import { useTransactions, useExpenseCategories, useCreateExpense, useDeleteTransaction, useCreateExpenseCategory } from '@/lib/queries';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  Plus,
  Receipt,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Trash2,
} from 'lucide-react';

const expenseSchema = z.object({
  amount: z.number().min(1, 'El monto es requerido'),
  description: z.string().optional(),
  status: z.enum(['paid', 'debt']),
  paymentMethod: z.enum(['Efectivo', 'Tarjeta', 'Transferencia', 'Crédito']).optional(),
});
type ExpenseFormData = z.infer<typeof expenseSchema>;

export default function GastosPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const transactionsQuery = useTransactions('expense');
  const categoriesQuery = useExpenseCategories();
  
  const transactions = transactionsQuery?.data || [];
  const categories = categoriesQuery?.data || [];
  const isLoading = transactionsQuery?.isLoading || categoriesQuery?.isLoading;
  
  const createCategory = useCreateExpenseCategory();

  const createExpense = useCreateExpense();
  const deleteTransaction = useDeleteTransaction();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Auto-open modal logic
  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setIsFormOpen(true);
      router.replace('/gastos');
    }
  }, [searchParams, router]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      status: 'paid',
      paymentMethod: 'Efectivo',
    },
  });

  const status = useWatch({ control, name: 'status' });

  // Update payment method when status changes
  useEffect(() => {
    if (status === 'debt') {
      setValue('paymentMethod', 'Crédito');
    } else {
      setValue('paymentMethod', 'Efectivo');
    }
  }, [status, setValue]);

  const onSubmit = async (data: ExpenseFormData) => {
    try {
      await createExpense.mutateAsync({
        categoryId: undefined, // No longer using category in form
        amount: data.amount,
        description: data.description,
        paymentMethod: data.status === 'debt' ? 'Crédito' : (data.paymentMethod || 'Efectivo'),
      });
      reset();
      setIsFormOpen(false);
    } catch (error) {
      console.error('Error creating expense:', error);
      alert('Error al crear el gasto.');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteTransaction.mutateAsync(deleteId);
      setDeleteId(null);
    } catch (error) {
      console.error('Error deleting expense:', error);
      alert('Error al eliminar el gasto.');
    }
  };

  const totalExpenses = transactions.reduce((sum, t) => sum + t.total_amount, 0);

  return (
    <div className="p-6 space-y-6">
      <Header
        title="Gastos"
        subtitle={`${transactions.length} gastos registrados`}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-red-500/10 to-red-600/5">
          <p className="text-sm font-medium text-gray-400">Total gastos del mes</p>
          <p className="text-2xl font-bold text-red-400 mt-1">
            {formatCurrency(totalExpenses)}
          </p>
        </Card>
      </div>

      {/* Add button */}
      <div className="flex justify-end">
        <Button onClick={() => setIsFormOpen(true)}>
          <Plus className="w-5 h-5 mr-2" />
          Nuevo gasto
        </Button>
      </div>

      {/* Expenses list */}
      {isLoading ? (
        <Card className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
          <span className="ml-3 text-gray-400">Cargando gastos...</span>
        </Card>
      ) : transactions.length === 0 ? (
        <Card className="text-center py-12">
          <Receipt className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-100">Sin gastos registrados</h3>
          <p className="text-gray-400 mt-2">
            Registra tus gastos para llevar control de tu negocio
          </p>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-gray-800">
            {transactions.map((expense) => {
               const isDebt = expense.payments?.[0]?.method === 'Crédito';
               const catName = categories.find(c => c.id === expense.category_id)?.name || 'General';
               
               return (
              <div
                key={expense.id}
                className="flex items-center justify-between p-4 hover:bg-gray-800/30 transition-colors group"
              >
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${isDebt ? 'bg-amber-500/10' : 'bg-red-500/10'}`}>
                    <Receipt className={`w-5 h-5 ${isDebt ? 'text-amber-400' : 'text-red-400'}`} />
                  </div>
                  <div>
                    <p className="font-medium text-gray-100">
                      {expense.description || catName}
                    </p>
                    <p className="text-xs text-gray-500">{catName}</p>
                    <p className="text-sm text-gray-400">
                      {formatDateTime(expense.transaction_date)} • {isDebt ? 'Pendiente de pago' : 'Pagado'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className={`text-lg font-semibold ${isDebt ? 'text-amber-400' : 'text-red-400'}`}>
                      -{formatCurrency(expense.total_amount)}
                    </p>
                    {expense.payments?.[0] && (
                      <p className="text-sm text-gray-500">
                        {expense.payments[0].method}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => setDeleteId(expense.id)}
                    className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    title="Eliminar gasto"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )})}
          </div>
        </Card>
      )}

      {/* Delete Expense Modal */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Eliminar Gasto"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteId(null)}>
              Cancelar
            </Button>
            <Button
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
              loading={deleteTransaction.isPending}
            >
              Eliminar
            </Button>
          </>
        }
      >
        <div className="text-gray-300">
          ¿Estás seguro de que deseas eliminar este gasto? Esta acción no se puede deshacer.
        </div>
      </Modal>

      {/* New expense modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          reset();
          setIsFormOpen(false);
        }}
        title="Registrar Gasto"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                reset();
                setIsFormOpen(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit(onSubmit)}
              loading={isSubmitting}
            >
              Registrar gasto
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Status Selection */}
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setValue('status', 'paid')}
              className={`flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${
                status === 'paid'
                  ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400'
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'
              }`}
            >
              <CheckCircle2 className="w-6 h-6 mb-2" />
              <span className="font-medium">Pagada</span>
            </button>
            <button
              type="button"
              onClick={() => setValue('status', 'debt')}
              className={`flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${
                status === 'debt'
                  ? 'bg-amber-500/10 border-amber-500/50 text-amber-400'
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'
              }`}
            >
              <AlertCircle className="w-6 h-6 mb-2" />
              <span className="font-medium">En deuda</span>
            </button>
          </div>

          <Input
            label="Monto *"
            type="number"
            placeholder="0"
            error={errors.amount?.message}
            {...register('amount', { valueAsNumber: true })}
          />

          <Input
            label="Descripción (Opcional)"
            placeholder="Detalles adicionales..."
            {...register('description')}
          />

          {status === 'paid' && (
            <Select
              label="Método de pago"
              options={[
                { value: 'Efectivo', label: '💵 Efectivo' },
                { value: 'Tarjeta', label: '💳 Tarjeta' },
                { value: 'Transferencia', label: '📱 Transferencia' },
              ]}
              {...register('paymentMethod')}
            />
          )}
        </form>
      </Modal>
    </div>
  );
}