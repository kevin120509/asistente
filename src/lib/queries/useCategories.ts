import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useBusiness } from '@/providers/BusinessProvider';
import { useRef, useEffect } from 'react';

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon?: string | null;
  price?: number;
  is_default?: boolean;
}

export function useCategories(type?: 'income' | 'expense') {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['categories', businessId, type],
    queryFn: async () => {
      if (!businessId) return [];

      const supabase = getSupabaseClient();
      let query = supabase
        .from('categories')
        .select('*')
        .eq('business_id', businessId);
      
      if (type) {
        query = query.eq('type', type);
      }

      const { data, error } = await query.order('name');

      if (error) {
        console.error('Error fetching categories:', error);
        return [];
      }
      return data as Category[];
    },
    enabled: !!businessId,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (category: Partial<Category>) => {
      if (!businessIdRef.current) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('categories')
        .insert({
          ...category,
          business_id: businessIdRef.current,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Category;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories', businessIdRef.current] });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Category> }) => {
      if (!businessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('categories')
        .update(updates)
        .eq('id', id)
        .eq('business_id', businessId)
        .select()
        .single();

      if (error) throw error;
      return data as Category;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories', businessId] });
    },
  });
}

// Backward compatibility for Expenses page
export function useExpenseCategories() {
  return useCategories('expense');
}

export function useCreateExpenseCategory() {
  const createCategory = useCreateCategory();
  
  return useMutation({
    mutationFn: async (name: string) => {
      return createCategory.mutateAsync({
        name,
        type: 'expense',
        is_default: false,
      });
    },
    onSuccess: () => {
      // Invalidation handled by useCreateCategory
    }
  });
}