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

      // Intento 1: Obtener negocio a través de la tabla user_businesses
      try {
        const { data: membership } = await supabase
          .from('user_businesses')
          .select('business_id, role, businesses(*)')
          .eq('user_id', user.id)
          .limit(1)
          .single();

        if (membership?.businesses) {
          console.log('Negocio encontrado vía asociación.');
          return membership.businesses as Business;
        }
      } catch (e) {
        // Si no hay asociación, continuamos para crear uno
        console.log('No se encontró asociación existente.');
      }

      // Si llegamos aquí, el usuario no tiene negocio asociado.
      // Creamos uno nuevo específicamente para este usuario.
      console.log('Creando nuevo negocio para el usuario...');
      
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
        console.error('Error crítico al crear negocio:', createError);
        // NO devolvemos un negocio por defecto. Lanzamos error para que la UI lo maneje.
        throw new Error('No se pudo inicializar el espacio de trabajo. Por favor contacte soporte.');
      }

      // Asociar el nuevo negocio al usuario
      const { error: linkError } = await supabase
        .from('user_businesses')
        .insert({
          user_id: user.id,
          business_id: newBusiness.id,
          role: 'owner',
        });

      if (linkError) {
         console.error('Error al vincular el usuario con el negocio:', linkError);
         throw linkError;
      }

      // Crear categorías por defecto para el nuevo negocio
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
    retry: false // No reintentar infinitamente si falla la creación
  });

  const isQueryEnabled = !!user && hasMounted;
  const loading = authLoading || (isQueryEnabled && isLoading) || (!!user && !hasMounted);
  
  // Seguridad Estricta: Si no hay negocio cargado, los IDs son nulos.
  // Nunca usar fallbacks o IDs quemados en código.
  const effectiveBusinessId = business?.id || null;
  const effectiveBusiness = business || null;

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