'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui';
import { useCreateProduct, useUpdateProduct } from '@/lib/queries';
import type { Product } from '@/types';

const productSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido'),
  description: z.string().optional(),
  current_stock: z.number().min(0, 'El stock debe ser mayor o igual a 0'),
  min_stock: z.number().min(0, 'El stock mínimo debe ser mayor o igual a 0'),
});

type ProductFormData = z.infer<typeof productSchema>;

interface ProductFormProps {
  isOpen: boolean;
  onClose: () => void;
  product?: Product | null;
}

export function ProductForm({ isOpen, onClose, product }: ProductFormProps) {
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const [error, setError] = useState<string | null>(null);

  const isEditing = !!product;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? {
          name: product.name,
          description: product.description || '',
          current_stock: product.current_stock,
          min_stock: product.min_stock,
        }
      : {
          name: '',
          description: '',
          current_stock: 0,
          min_stock: 5,
        },
  });

  // Reset form when product changes
  useEffect(() => {
    if (product) {
      reset({
        name: product.name,
        description: product.description || '',
        current_stock: product.current_stock,
        min_stock: product.min_stock,
      });
    } else {
      reset({
        name: '',
        description: '',
        current_stock: 0,
        min_stock: 5,
      });
    }
  }, [product, reset]);

  const onSubmit = async (data: ProductFormData) => {
    try {
      setError(null);

      if (isEditing && product) {
        await updateProduct.mutateAsync({
          id: product.id,
          updates: {
            name: data.name,
            description: data.description || null,
            category_id: null,
            cost_price: 0,
            sale_price: 0,
            current_stock: data.current_stock,
            min_stock: data.min_stock,
          },
        });
      } else {
        await createProduct.mutateAsync({
          name: data.name,
          description: data.description || null,
          category_id: null,
          cost_price: 0,
          sale_price: 0,
          current_stock: data.current_stock,
          min_stock: data.min_stock,
        });
      }

      reset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el producto');
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? 'Editar Producto' : 'Nuevo Producto'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            loading={isSubmitting}
          >
            {isEditing ? 'Guardar cambios' : 'Crear producto'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-center justify-between">
            {error}
            <button type="button" onClick={() => setError(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Name */}
        <Input
          label="Nombre del producto *"
          placeholder="Ej: Coca-Cola 350ml"
          error={errors.name?.message}
          {...register('name')}
        />

        {/* Description */}
        <Input
          label="Descripción"
          placeholder="Descripción opcional del producto"
          {...register('description')}
        />

        {/* Category selection - Improved UI */}
        {/* Stock */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            type="number"
            label="Stock actual"
            placeholder="0"
            min={0}
            step="1"
            error={errors.current_stock?.message}
            helperText="Cantidad disponible en inventario"
            {...register('current_stock', { valueAsNumber: true })}
          />

          <Input
            type="number"
            label="Stock mínimo"
            placeholder="5"
            min={0}
            step="1"
            error={errors.min_stock?.message}
            helperText="Alerta cuando el stock sea menor"
            {...register('min_stock', { valueAsNumber: true })}
          />
        </div>
      </form>
    </Modal>
  );
}
