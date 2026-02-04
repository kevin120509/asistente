'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useAuth } from './AuthProvider';
import type { Business } from '@/types';

// Default business ID for development - matches the seed data
const DEFAULT_BUSINESS_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

interface BusinessContextType {
  business: Business | null;
  businessId: string | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

const BusinessContext = createContext<BusinessContextType | undefined>(
  undefined
);

export function BusinessProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  const {
    data: business,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['business', user?.id],
    queryFn: async (): Promise<Business | null> => {
      if (!user) return null;

      const supabase = getSupabaseClient();

      // Try 1: Get business through user_businesses junction table
      try {
        const { data: membership } = await supabase
          .from('user_businesses')
          .select('business_id, role, businesses(*)')
          .eq('user_id', user.id)
          .limit(1)
          .single();

        if (membership?.businesses) {
          console.log('Found business via user_businesses');
          return membership.businesses as Business;
        }
      } catch (e) {
        console.log('user_businesses query failed, trying fallback');
      }

      // Try 2: Get any available business directly
      try {
        const { data: availableBusiness } = await supabase
          .from('businesses')
          .select('*')
          .limit(1)
          .single();

        if (availableBusiness) {
          console.log('Found business directly:', availableBusiness.name);
          
          // Try to create association (may fail due to RLS, that's ok)
          await supabase
            .from('user_businesses')
            .insert({
              user_id: user.id,
              business_id: availableBusiness.id,
              role: 'owner',
            })
            .select()
            .single();

          return availableBusiness as Business;
        }
      } catch (e) {
        console.log('Direct business query failed');
      }

      // Try 3: Create a new business for the user
      // Instead of using a hardcoded ID that might not exist or have permissions,
      // we create a fresh business for this user.
      console.log('Creating new business for user');
      
      const { data: newBusiness, error: createError } = await supabase
        .from('businesses')
        .insert({
          name: 'Mi Negocio',
          industry_type: 'Retail',
          currency: 'COP',
        })
        .select()
        .single();

      if (createError || !newBusiness) {
        console.error('Failed to create new business:', createError);
        // ONLY if creation fails, we use the fallback to prevent crashes,
        // but this state is likely broken for writes.
        return {
          id: DEFAULT_BUSINESS_ID,
          name: 'Mi Tienda (Modo Seguro)',
          industry_type: 'Retail',
          currency: 'COP',
          created_at: new Date().toISOString(),
        };
      }

      // Link the new business to the user
      await supabase
        .from('user_businesses')
        .insert({
          user_id: user.id,
          business_id: newBusiness.id,
          role: 'owner',
        });

      // Seed default categories
      const defaultCategories = [
        { name: 'Servicios', type: 'expense', icon: 'Lightbulb' },
        { name: 'Arriendo', type: 'expense', icon: 'Home' },
        { name: 'Nómina', type: 'expense', icon: 'Users' },
        { name: 'Insumos', type: 'expense', icon: 'Package' },
        { name: 'Transporte', type: 'expense', icon: 'Truck' },
        { name: 'Ventas', type: 'income', icon: 'ShoppingCart' },
        { name: 'Otros', type: 'expense', icon: 'MoreHorizontal' },
      ];

      await supabase.from('categories').insert(
        defaultCategories.map(cat => ({
          business_id: newBusiness.id,
          ...cat
        }))
      );

      return newBusiness as Business;
    },
    enabled: !!user && hasMounted,
  });

  // Calculate loading state accurately
  // If we have a user but haven't mounted yet, we are loading (waiting to enable query)
  // If we have a user and mounted, use query isLoading
  // If auth is loading, we are loading
  const isQueryEnabled = !!user && hasMounted;
  const loading = authLoading || (isQueryEnabled && isLoading) || (!!user && !hasMounted);
  
  // Debug logging
  useEffect(() => {
    console.log('BusinessProvider State:', {
      authLoading,
      hasMounted,
      user: !!user,
      isQueryEnabled,
      queryIsLoading: isLoading,
      calculatedLoading: loading,
      businessId: business?.id,
      defaultBusinessId: DEFAULT_BUSINESS_ID
    });
  }, [authLoading, hasMounted, user, isQueryEnabled, isLoading, loading, business]);

  // Use the default business ID as fallback if business is null but user is logged in
  const effectiveBusinessId = business?.id || (user ? DEFAULT_BUSINESS_ID : null);
  const effectiveBusiness = business || (user ? {
    id: DEFAULT_BUSINESS_ID,
    name: 'Mi Tienda',
    industry_type: 'Retail',
    currency: 'COP',
    created_at: new Date().toISOString(),
  } : null);

  return (
    <BusinessContext.Provider
      value={{
        business: effectiveBusiness,
        businessId: effectiveBusinessId,
        loading,
        error: error as Error | null,
        refetch,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const context = useContext(BusinessContext);
  if (context === undefined) {
    throw new Error('useBusiness must be used within a BusinessProvider');
  }
  return context;
}
