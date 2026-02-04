'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Header } from '@/components/layout';
import { Button, Card, Input } from '@/components/ui';
import { useBusiness } from '@/providers/BusinessProvider';
import { useUpdateBusiness } from '@/lib/queries';
import { useEffect } from 'react';
import { Store, Loader2, CheckCircle2 } from 'lucide-react';

const businessSchema = z.object({
  name: z.string().min(1, 'El nombre del negocio es requerido'),
  industry_type: z.string().optional(),
});

type BusinessFormData = z.infer<typeof businessSchema>;

export default function SettingsPage() {
  const { business, loading: businessLoading } = useBusiness();
  const updateBusiness = useUpdateBusiness();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<BusinessFormData>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: '',
      industry_type: '',
    },
  });

  useEffect(() => {
    if (business) {
      reset({
        name: business.name,
        industry_type: business.industry_type || '',
      });
    }
  }, [business, reset]);

  const onSubmit = async (data: BusinessFormData) => {
    try {
      await updateBusiness.mutateAsync({
        name: data.name,
        industry_type: data.industry_type || null,
      });
      // Optional: Show success message/toast
      // Since I don't see a toast provider installed in the file list (except maybe inside libraries I haven't fully explored), 
      // I'll stick to basic UI feedback or rely on isSubmitting state.
      // Wait, I see 'sonner' usage in my own import above. 
      // I'll assume sonner might be available or I should check. 
      // Actually, looking at package.json, sonner wasn't listed. 
      // I will remove toast usage and use a simple success state or just reset dirty.
      
      reset(data); // Reset form with new values to clear dirty state
    } catch (error) {
      console.error('Error updating business:', error);
    }
  };

  if (businessLoading) {
    return (
      <div className="p-6 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <Header
        title="Configuración"
        subtitle="Administra la información de tu negocio"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="md:col-span-1">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-emerald-500/10 rounded-xl">
              <Store className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-100">Perfil del Negocio</h3>
              <p className="text-sm text-gray-400">Actualiza los datos básicos</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <Input
              label="Nombre del Negocio"
              placeholder="Ej: Mi Tienda"
              error={errors.name?.message}
              {...register('name')}
            />

            <Input
              label="Tipo de Industria / Categoría"
              placeholder="Ej: Retail, Servicios, Restaurante"
              error={errors.industry_type?.message}
              {...register('industry_type')}
            />

            <div className="flex items-center justify-end gap-3 pt-2">
               {isDirty && !isSubmitting && (
                  <span className="text-sm text-amber-400 animate-pulse">
                    Cambios sin guardar
                  </span>
               )}
               {updateBusiness.isSuccess && !isDirty && (
                  <span className="text-sm text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Guardado
                  </span>
               )}
              
              <Button
                type="submit"
                loading={isSubmitting}
                disabled={!isDirty}
              >
                Guardar Cambios
              </Button>
            </div>
          </form>
        </Card>

        {/* Placeholder for future settings */}
        <Card className="md:col-span-1 opacity-50 pointer-events-none">
          <div className="mb-4">
             <h3 className="text-lg font-semibold text-gray-100">Preferencias (Próximamente)</h3>
             <p className="text-sm text-gray-400">Configuración regional y moneda</p>
          </div>
           <div className="space-y-4">
               <Input label="Moneda" disabled value="COP ($)" />
               <Input label="Zona Horaria" disabled value="America/Bogota" />
           </div>
        </Card>
      </div>
    </div>
  );
}
