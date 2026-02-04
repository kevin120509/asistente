import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useBusiness } from '@/providers/BusinessProvider';
import { useRef, useEffect } from 'react';
import type { Client, ClientInsert, ClientUpdate } from '@/types';

export function useClients() {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['clients', businessId],
    queryFn: async () => {
      if (!businessId) return [];

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('business_id', businessId)
        .order('name');

      if (error) throw error;
      return data as Client[];
    },
    enabled: !!businessId,
  });
}

export function useClientsWithDebt() {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['clients', businessId, 'with-debt'],
    queryFn: async () => {
      if (!businessId) return [];

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('business_id', businessId)
        .gt('total_debt', 0)
        .order('total_debt', { ascending: false });

      if (error) throw error;
      return data as Client[];
    },
    enabled: !!businessId,
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (client: Omit<ClientInsert, 'business_id'>) => {
      const currentBusinessId = businessIdRef.current;
      
      if (!currentBusinessId) {
        console.error('CreateClient: No business selected', { businessId: currentBusinessId });
        throw new Error('No business selected');
      }

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('clients')
        .insert({
          ...client,
          total_debt: 0,
          business_id: currentBusinessId,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Client;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', businessIdRef.current] });
    },
  });
}

export function useRegisterPayment() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async ({
      clientId,
      amount,
      method,
    }: {
      clientId: string;
      amount: number;
      method: 'Efectivo' | 'Tarjeta' | 'Transferencia';
    }) => {
      const currentBusinessId = businessIdRef.current;
      if (!currentBusinessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();

      // 1. Get current client debt to ensure we don't overpay (optional validation)
      const { data: client, error: clientError } = await supabase
        .from('clients')
        .select('total_debt')
        .eq('id', clientId)
        .single();

      if (clientError) throw clientError;
      
      // 2. Create transaction (Income)
      // Nota: se usa type 'sale' para cumplir con el constraint actual de la tabla
      // (sale/expense). La descripción identifica que es un abono y no se contabiliza
      // como venta en los KPIs.
      const { data: transaction, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          business_id: currentBusinessId,
          client_id: clientId,
          type: 'sale' as const,
          total_amount: amount,
          discount_amount: 0,
          description: 'Abono a deuda',
        })
        .select()
        .single();

      if (transactionError) throw transactionError;

      // 3. Create payment record
      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          transaction_id: transaction.id,
          method,
          amount,
        });

      if (paymentError) throw paymentError;

      // 4. Update client debt
      const newDebt = Math.max(0, (client.total_debt || 0) - amount);
      const { data: updatedClient, error: updateError } = await supabase
        .from('clients')
        .update({ total_debt: newDebt })
        .eq('id', clientId)
        .select()
        .single();

      if (updateError) throw updateError;

      return updatedClient;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', businessIdRef.current] });
      queryClient.invalidateQueries({ queryKey: ['transactions', businessIdRef.current] });
    },
  });
}

export function useUpdateClient() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: ClientUpdate;
    }) => {
      const currentBusinessId = businessIdRef.current;
      if (!currentBusinessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('clients')
        .update(updates)
        .eq('id', id)
        .eq('business_id', currentBusinessId)
        .select()
        .single();

      if (error) throw error;
      return data as Client;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', businessIdRef.current] });
    },
  });
}