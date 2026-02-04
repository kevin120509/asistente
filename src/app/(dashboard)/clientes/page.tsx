'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Header } from '@/components/layout';
import { Button, Card, Input, Modal, Select } from '@/components/ui';
import { useClients, useCreateClient, useUpdateClient, useRegisterPayment } from '@/lib/queries';
import { formatCurrency } from '@/lib/utils';
import {
  Plus,
  Users,
  Phone,
  CreditCard,
  Loader2,
  User,
  Banknote,
  MapPin,
  Edit2,
} from 'lucide-react';

const clientSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido'),
  phone: z.string().optional(),
  address: z.string().optional(),
});

const paymentSchema = z.object({
  amount: z.number().min(1, 'El monto debe ser mayor a 0'),
  method: z.enum(['Efectivo', 'Tarjeta', 'Transferencia']),
});

type ClientFormData = z.infer<typeof clientSchema>;
type PaymentFormData = z.infer<typeof paymentSchema>;

export default function ClientesPage() {
  const { data: clients = [], isLoading } = useClients();
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const registerPayment = useRegisterPayment();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  
  // selectedClient now can hold full client data for editing
  const [selectedClient, setSelectedClient] = useState<{ id: string; name: string; phone?: string; address?: string; total_debt: number } | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
  });

  const {
    register: registerPaymentForm,
    handleSubmit: handleSubmitPayment,
    reset: resetPayment,
    formState: { errors: paymentErrors, isSubmitting: isPaymentSubmitting },
    setValue: setPaymentValue,
  } = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      method: 'Efectivo',
    },
  });

  const handleOpenCreate = () => {
    setIsEditMode(false);
    setSelectedClient(null);
    reset({ name: '', phone: '', address: '' });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (client: any) => {
    setIsEditMode(true);
    setSelectedClient(client);
    setValue('name', client.name);
    setValue('phone', client.phone || '');
    setValue('address', client.address || '');
    setIsFormOpen(true);
  };

  const onSubmit = async (data: ClientFormData) => {
    try {
      if (isEditMode && selectedClient) {
        await updateClient.mutateAsync({
          id: selectedClient.id,
          updates: {
            name: data.name,
            phone: data.phone || null,
            address: data.address || null,
          },
        });
      } else {
        await createClient.mutateAsync({
          name: data.name,
          phone: data.phone || null,
          address: data.address || null,
        });
      }
      reset();
      setIsFormOpen(false);
      setSelectedClient(null);
      setIsEditMode(false);
    } catch (error) {
      console.error('Error saving client:', error);
    }
  };

  const onPaymentSubmit = async (data: PaymentFormData) => {
    if (!selectedClient) return;

    try {
      await registerPayment.mutateAsync({
        clientId: selectedClient.id,
        amount: data.amount,
        method: data.method,
      });
      resetPayment();
      setPaymentModalOpen(false);
      setSelectedClient(null);
    } catch (error) {
      console.error('Error registering payment:', error);
    }
  };

  const handleOpenPaymentModal = (client: any) => {
    setSelectedClient(client);
    setPaymentValue('amount', client.total_debt); // Default to full debt
    setPaymentModalOpen(true);
  };

  const totalDebt = clients.reduce((sum, c) => sum + c.total_debt, 0);
  const clientsWithDebt = clients.filter((c) => c.total_debt > 0);

  return (
    <div className="p-6 space-y-6">
      <Header
        title="Clientes"
        subtitle={`${clients.length} clientes registrados`}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <p className="text-sm font-medium text-gray-400">Total clientes</p>
          <p className="text-2xl font-bold text-gray-100 mt-1">{clients.length}</p>
        </Card>

        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-600/5">
          <p className="text-sm font-medium text-gray-400">Clientes con deuda</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">
            {clientsWithDebt.length}
          </p>
        </Card>

        <Card className="bg-gradient-to-br from-red-500/10 to-red-600/5">
          <p className="text-sm font-medium text-gray-400">Total deudas</p>
          <p className="text-2xl font-bold text-red-400 mt-1">
            {formatCurrency(totalDebt)}
          </p>
        </Card>
      </div>

      {/* Add button */}
      <div className="flex justify-end">
        <Button onClick={handleOpenCreate}>
          <Plus className="w-5 h-5 mr-2" />
          Nuevo cliente
        </Button>
      </div>

      {/* Clients list */}
      {isLoading ? (
        <Card className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
          <span className="ml-3 text-gray-400">Cargando clientes...</span>
        </Card>
      ) : clients.length === 0 ? (
        <Card className="text-center py-12">
          <Users className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-100">Sin clientes registrados</h3>
          <p className="text-gray-400 mt-2">
            Agrega clientes para llevar control de sus compras y deudas
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((client) => (
            <Card 
              key={client.id} 
              hover 
              className="cursor-pointer relative group transition-all"
              onClick={() => handleOpenEdit(client)}
            >
              <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  className="p-2 bg-gray-700/50 hover:bg-emerald-500/20 text-gray-400 hover:text-emerald-400 rounded-full"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenEdit(client);
                  }}
                  title="Editar información"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-gray-700 rounded-full">
                  <User className="w-6 h-6 text-gray-300" />
                </div>
                <div className="flex-1 min-w-0 pr-8">
                  <h3 className="font-semibold text-gray-100 truncate">
                    {client.name}
                  </h3>
                  {client.phone && (
                    <p className="text-sm text-gray-400 flex items-center gap-1 mt-1">
                      <Phone className="w-3 h-3" />
                      {client.phone}
                    </p>
                  )}
                  {client.address && (
                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3" />
                      {client.address}
                    </p>
                  )}
                </div>
              </div>

              {client.total_debt > 0 && (
                <div className="mt-4 space-y-3">
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-red-400 flex items-center gap-1">
                        <CreditCard className="w-4 h-4" />
                        Deuda
                      </span>
                      <span className="font-semibold text-red-400">
                        {formatCurrency(client.total_debt)}
                      </span>
                    </div>
                  </div>
                  <Button 
                    variant="secondary" 
                    className="w-full text-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenPaymentModal(client);
                    }}
                  >
                    <Banknote className="w-4 h-4 mr-2" />
                    Registrar Abono
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Client Form Modal (Create / Edit) */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          reset();
          setIsFormOpen(false);
          setIsEditMode(false);
          setSelectedClient(null);
        }}
        title={isEditMode ? "Editar Cliente" : "Nuevo Cliente"}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                reset();
                setIsFormOpen(false);
                setIsEditMode(false);
                setSelectedClient(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit(onSubmit)}
              loading={isSubmitting}
            >
              {isEditMode ? "Guardar Cambios" : "Crear Cliente"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Input
            label="Nombre *"
            placeholder="Nombre del cliente"
            error={errors.name?.message}
            {...register('name')}
          />

          <Input
            label="Teléfono"
            placeholder="Número de contacto (opcional)"
            {...register('phone')}
          />
          
          <Input
            label="Dirección"
            placeholder="Dirección del cliente (opcional)"
            {...register('address')}
          />
        </form>
      </Modal>

      {/* Payment modal */}
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => {
          resetPayment();
          setPaymentModalOpen(false);
          setSelectedClient(null);
        }}
        title={`Abonar deuda - ${selectedClient?.name}`}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                resetPayment();
                setPaymentModalOpen(false);
                setSelectedClient(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmitPayment(onPaymentSubmit)}
              loading={isPaymentSubmitting}
            >
              Registrar Abono
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitPayment(onPaymentSubmit)} className="space-y-6">
          <div className="p-4 bg-gray-800 rounded-lg border border-gray-700 mb-4">
            <p className="text-sm text-gray-400 mb-1">Deuda actual</p>
            <p className="text-xl font-bold text-red-400">
              {formatCurrency(selectedClient?.total_debt || 0)}
            </p>
          </div>

          <Input
            label="Monto a abonar *"
            type="number"
            placeholder="0"
            error={paymentErrors.amount?.message}
            {...registerPaymentForm('amount', { valueAsNumber: true })}
          />

          <Select
            label="Método de pago"
            options={[
              { value: 'Efectivo', label: '💵 Efectivo' },
              { value: 'Tarjeta', label: '💳 Tarjeta' },
              { value: 'Transferencia', label: '📱 Transferencia' },
            ]}
            {...registerPaymentForm('method')}
          />
        </form>
      </Modal>
    </div>
  );
}
