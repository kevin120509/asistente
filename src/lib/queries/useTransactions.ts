import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useBusiness } from '@/providers/BusinessProvider';
import { useRef, useEffect } from 'react';
import type { 
  Transaction, 
  TransactionWithDetails,
  PaymentInsert,
  TransactionItemInsert 
} from '@/types';

interface CreateSaleData {
  clientId?: string;
  categoryId?: string;
  items: {
    productId?: string | null;
    description?: string;
    quantity: number;
    unitPrice: number;
  }[];
  payments: {
    method: 'Efectivo' | 'Tarjeta' | 'Transferencia' | 'Crédito';
    amount: number;
  }[];
  discountAmount?: number;
}

export function useTransactions(type?: 'sale' | 'expense') {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['transactions', businessId, type],
    queryFn: async () => {
      if (!businessId) return [];
      
      const supabase = getSupabaseClient();
      
      let query = supabase
        .from('transactions')
        .select(`
          *,
          items:transaction_items(
            *,
            product:products(*)
          ),
          payments(*),
          client:clients(*)
        `)
        .eq('business_id', businessId)
        .order('transaction_date', { ascending: false });

      if (type) {
        query = query.eq('type', type);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching transactions:', error);
        throw error;
      }

      let result = data as TransactionWithDetails[];

      return result;
    },
    enabled: !!businessId,
  });
}

export function useCreateSale() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (saleData: CreateSaleData) => {
      const currentBusinessId = businessIdRef.current;
      if (!currentBusinessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();

      // Calculate total
      const subtotal = saleData.items.reduce(
        (sum, item) => sum + item.quantity * item.unitPrice,
        0
      );
      const totalAmount = subtotal - (saleData.discountAmount || 0);

      // Create transaction
      const { data: transaction, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          business_id: currentBusinessId,
          client_id: saleData.clientId || null,
          category_id: saleData.categoryId || null,
          type: 'sale' as const,
          service_status: 'active', // Explicitly set active
          total_amount: totalAmount,
          discount_amount: saleData.discountAmount || 0,
          description: saleData.items.length === 1 && !saleData.items[0].productId 
            ? saleData.items[0].description 
            : 'Venta',
        })
        .select()
        .single();

      if (transactionError) {
        console.error('Error creating transaction:', JSON.stringify(transactionError, null, 2));
        throw transactionError;
      }

      // Create transaction items
      const itemsToInsert: TransactionItemInsert[] = saleData.items.map((item) => ({
        transaction_id: transaction.id,
        product_id: item.productId || null, // Allow null for custom items
        description: item.description || (item.productId ? null : 'Item'),
        quantity: item.quantity,
        unit_price: item.unitPrice,
        subtotal: item.quantity * item.unitPrice,
      }));

      const { error: itemsError } = await supabase
        .from('transaction_items')
        .insert(itemsToInsert);

      if (itemsError) {
         console.error('Error creating transaction items:', JSON.stringify(itemsError, null, 2));
         // Clean up partial transaction to avoid zombie records
         await supabase.from('transactions').delete().eq('id', transaction.id);
         throw itemsError;
      }

      // Create payments
      const paymentsToInsert: PaymentInsert[] = saleData.payments.map((payment) => ({
        transaction_id: transaction.id,
        method: payment.method,
        amount: payment.amount,
      }));

      if (paymentsToInsert.length > 0) {
        const { error: paymentsError } = await supabase
          .from('payments')
          .insert(paymentsToInsert);

        if (paymentsError) {
           console.error('Error creating payments:', JSON.stringify(paymentsError, null, 2));
            // Clean up partial transaction
           await supabase.from('transactions').delete().eq('id', transaction.id);
           throw paymentsError;
        }
      }

      // Update product stock (ONLY for items with productId)
      for (const item of saleData.items) {
        if (item.productId) {
          const { error: stockError } = await supabase.rpc('decrement_stock', {
            product_id: item.productId,
            quantity: item.quantity,
          });

          // If RPC doesn't exist, do it manually
          if (stockError) {
            const { data: product } = await supabase
              .from('products')
              .select('current_stock')
              .eq('id', item.productId)
              .single();

            if (product) {
              await supabase
                .from('products')
                .update({ current_stock: product.current_stock - item.quantity })
                .eq('id', item.productId);
            }
          }
        }
      }

      // If payment includes credit, update client debt
      const creditPayment = saleData.payments.find((p) => p.method === 'Crédito');
      if (creditPayment && saleData.clientId) {
        const { data: client } = await supabase
          .from('clients')
          .select('total_debt')
          .eq('id', saleData.clientId)
          .single();

        if (client) {
          await supabase
            .from('clients')
            .update({ total_debt: (client.total_debt || 0) + creditPayment.amount })
            .eq('id', saleData.clientId);
        }
      }

      return transaction as Transaction;
    },
    onSuccess: async () => {
      // Invalidate all transaction queries for this business, regardless of type
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', businessIdRef.current] }),
        queryClient.invalidateQueries({ queryKey: ['products', businessIdRef.current] }),
        queryClient.invalidateQueries({ queryKey: ['clients', businessIdRef.current] }),
      ]);
    },
  });
}

export function useCreateExpense() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (expenseData: {
      categoryId: string;
      amount: number;
      description?: string;
      paymentMethod: 'Efectivo' | 'Tarjeta' | 'Transferencia' | 'Crédito';
    }) => {
      const currentBusinessId = businessIdRef.current;
      if (!currentBusinessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();

      // Create expense transaction
      const { data: transaction, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          business_id: currentBusinessId,
          type: 'expense' as const,
          total_amount: expenseData.amount,
          discount_amount: 0,
          category_id: expenseData.categoryId,
          description: expenseData.description,
        })
        .select()
        .single();

      if (transactionError) {
        console.error('Error creating expense:', JSON.stringify(transactionError, null, 2));
        throw transactionError;
      }

      // Create payment record
      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          transaction_id: transaction.id,
          method: expenseData.paymentMethod,
          amount: expenseData.amount,
        });

      if (paymentError) {
        console.error('Error creating expense payment:', JSON.stringify(paymentError, null, 2));
        // Clean up
        await supabase.from('transactions').delete().eq('id', transaction.id);
        throw paymentError;
      }

      return transaction as Transaction;
    },
    onSuccess: async () => {
      // Invalidate all transaction queries for this business
      await queryClient.invalidateQueries({ queryKey: ['transactions', businessIdRef.current] });
    },
  });
}

export function useFinalizeTransaction() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (transactionId: string) => {
      const supabase = getSupabaseClient();

      // Get transaction details
      const { data: transaction } = await supabase
        .from('transactions')
        .select(`
          *,
          items:transaction_items(*)
        `)
        .eq('id', transactionId)
        .single();

      if (!transaction) throw new Error('Transaction not found');
      if (transaction.service_status === 'completed') throw new Error('Service already finalized');

      // Update status to completed
      const { data: updatedTx, error: updateError } = await supabase
        .from('transactions')
        .update({ service_status: 'completed' })
        .eq('id', transactionId)
        .select()
        .single();
      
      if (updateError) {
        console.error('Error updating transaction status:', updateError);
        throw updateError;
      }
      
      console.log('Transaction finalized successfully:', updatedTx);

      if (updateError) throw updateError;

      // Restore stock for items
      if (transaction.items) {
        for (const item of transaction.items) {
          if (item.product_id) {
            const { data: product } = await supabase
              .from('products')
              .select('current_stock')
              .eq('id', item.product_id)
              .single();

            if (product) {
              await supabase
                .from('products')
                .update({ current_stock: product.current_stock + item.quantity })
                .eq('id', item.product_id);
            }
          }
        }
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', businessIdRef.current] }),
        queryClient.invalidateQueries({ queryKey: ['products', businessIdRef.current] }),
      ]);
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (transactionId: string) => {
      const supabase = getSupabaseClient();
      
      // First check if it's a sale with stock to restore
      const { data: transaction } = await supabase
        .from('transactions')
        .select(`
          *,
          items:transaction_items(*)
        `)
        .eq('id', transactionId)
        .single();

      // Only restore stock if it's a sale AND service is NOT finalized (items not yet returned)
      // If service is finalized, items were already returned, so deleting the history shouldn't add them again.
      if (
        transaction && 
        transaction.type === 'sale' && 
        transaction.items &&
        transaction.service_status !== 'completed'
      ) {
        // Restore stock for each item
        for (const item of transaction.items) {
          if (item.product_id) {
             const { data: product } = await supabase
              .from('products')
              .select('current_stock')
              .eq('id', item.product_id)
              .single();

            if (product) {
              await supabase
                .from('products')
                .update({ current_stock: product.current_stock + item.quantity })
                .eq('id', item.product_id);
            }
          }
        }
      }

      // If it was a credit sale, reverse client debt
      if (transaction && transaction.client_id) {
         // Check if there was a credit payment
         const { data: payments } = await supabase
           .from('payments')
           .select('*')
           .eq('transaction_id', transactionId)
           .eq('method', 'Crédito');
           
         if (payments && payments.length > 0) {
            const creditAmount = payments.reduce((sum: number, p: any) => sum + p.amount, 0);
            const { data: client } = await supabase
              .from('clients')
              .select('total_debt')
              .eq('id', transaction.client_id)
              .single();
              
            if (client) {
               await supabase
                .from('clients')
                .update({ total_debt: Math.max(0, (client.total_debt || 0) - creditAmount) })
                .eq('id', transaction.client_id);
            }
         }
      }

      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', transactionId);

      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', businessIdRef.current] }),
        queryClient.invalidateQueries({ queryKey: ['products', businessIdRef.current] }),
        queryClient.invalidateQueries({ queryKey: ['clients', businessIdRef.current] }),
      ]);
    },
  });
}

export function useAddPayment() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async ({ transactionId, amount, method }: { transactionId: string; amount: number; method: 'Efectivo' | 'Tarjeta' | 'Transferencia' }) => {
      const supabase = getSupabaseClient();

      // 1. Insert payment
      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          transaction_id: transactionId,
          method,
          amount,
        });

      if (paymentError) throw paymentError;

      // 2. Check if transaction has a client and reduce debt
      const { data: transaction } = await supabase
        .from('transactions')
        .select('client_id')
        .eq('id', transactionId)
        .single();

      if (transaction?.client_id) {
        const { data: client } = await supabase
          .from('clients')
          .select('total_debt')
          .eq('id', transaction.client_id)
          .single();

        if (client) {
          // Reduce debt, but not below 0
          const newDebt = Math.max(0, (client.total_debt || 0) - amount);
          await supabase
            .from('clients')
            .update({ total_debt: newDebt })
            .eq('id', transaction.client_id);
        }
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions', businessIdRef.current] }),
        queryClient.invalidateQueries({ queryKey: ['clients', businessIdRef.current] }),
      ]);
    },
  });
}
