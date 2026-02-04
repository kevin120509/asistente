import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useBusiness } from '@/providers/BusinessProvider';
import type { Product, ProductInsert, ProductUpdate, ProductWithCategory } from '@/types';

export function useProducts() {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['products', businessId],
    queryFn: async () => {
      if (!businessId) return [];

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          category:categories(*)
        `)
        .eq('business_id', businessId)
        .order('name');

      if (error) throw error;
      return data as ProductWithCategory[];
    },
    enabled: !!businessId,
  });
}

export function useProduct(productId: string | null) {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['products', businessId, productId],
    queryFn: async () => {
      if (!businessId || !productId) return null;

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          category:categories(*)
        `)
        .eq('id', productId)
        .eq('business_id', businessId)
        .single();

      if (error) throw error;
      return data as ProductWithCategory;
    },
    enabled: !!businessId && !!productId,
  });
}

export function useLowStockProducts() {
  const { businessId } = useBusiness();

  return useQuery({
    queryKey: ['products', businessId, 'low-stock'],
    queryFn: async () => {
      if (!businessId) return [];

      const supabase = getSupabaseClient();
      // Get products where current_stock < min_stock
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('business_id', businessId)
        .lt('current_stock', supabase.rpc('coalesce', { val: 'min_stock', fallback: 5 }));

      // Fallback: fetch all and filter client-side
      if (error) {
        const { data: allProducts, error: allError } = await supabase
          .from('products')
          .select('*')
          .eq('business_id', businessId);

        if (allError) throw allError;
        return (allProducts as Product[]).filter(
          (p) => p.current_stock < p.min_stock
        );
      }

      return data as Product[];
    },
    enabled: !!businessId,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();

  return useMutation({
    mutationFn: async (product: Omit<ProductInsert, 'business_id'>) => {
      if (!businessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('products')
        .insert({
          ...product,
          business_id: businessId,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Product;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', businessId] });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: ProductUpdate;
    }) => {
      if (!businessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', id)
        .eq('business_id', businessId)
        .select()
        .single();

      if (error) throw error;
      return data as Product;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', businessId] });
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();

  return useMutation({
    mutationFn: async (productId: string) => {
      if (!businessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId)
        .eq('business_id', businessId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', businessId] });
    },
  });
}
