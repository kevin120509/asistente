import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useBusiness } from '@/providers/BusinessProvider';
import { useRef, useEffect } from 'react';
import type { Business, BusinessUpdate } from '@/types';

export function useUpdateBusiness() {
  const queryClient = useQueryClient();
  const { businessId } = useBusiness();
  const businessIdRef = useRef(businessId);

  useEffect(() => {
    businessIdRef.current = businessId;
  }, [businessId]);

  return useMutation({
    mutationFn: async (updates: BusinessUpdate) => {
      const currentBusinessId = businessIdRef.current;
      if (!currentBusinessId) throw new Error('No business selected');

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('businesses')
        .update(updates)
        .eq('id', currentBusinessId)
        .select()
        .single();

      if (error) throw error;
      return data as Business;
    },
    onSuccess: (data) => {
      // Invalidate the business query to refresh the data in BusinessProvider
      queryClient.invalidateQueries({ queryKey: ['business'] });
      // Also invalidate specific business key if used elsewhere
      if (data.id) {
         queryClient.invalidateQueries({ queryKey: ['business', data.id] });
      }
    },
  });
}
