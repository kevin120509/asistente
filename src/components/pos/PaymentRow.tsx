'use client';

import { Trash2 } from 'lucide-react';
import { Select, Input } from '@/components/ui';
import type { PaymentEntry, PaymentMethod } from '@/types';

interface PaymentRowProps {
  payment: PaymentEntry;
  onUpdate: (id: string, updates: Partial<PaymentEntry>) => void;
  onRemove: (id: string) => void;
  canRemove: boolean;
  remainingAmount: number;
}

const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: 'Efectivo', label: '💵 Efectivo' },
  { value: 'Tarjeta', label: '💳 Tarjeta' },
  { value: 'Transferencia', label: '📱 Transferencia' },
  { value: 'Crédito', label: '📝 Crédito (Fiado)' },
];

export function PaymentRow({
  payment,
  onUpdate,
  onRemove,
  canRemove,
  remainingAmount,
}: PaymentRowProps) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-800/50 rounded-xl border border-gray-700/50">
      {/* Payment method */}
      <div className="w-48">
        <Select
          value={payment.method}
          onChange={(e) =>
            onUpdate(payment.id, { method: e.target.value as PaymentMethod })
          }
          options={paymentMethods}
        />
      </div>

      {/* Amount */}
      <div className="flex-1">
        <Input
          type="number"
          value={payment.amount || ''}
          onChange={(e) =>
            onUpdate(payment.id, { amount: parseFloat(e.target.value) || 0 })
          }
          placeholder="Monto"
          min={0}
        />
      </div>

      {/* Quick fill button */}
      {remainingAmount > 0 && (
        <button
          onClick={() => onUpdate(payment.id, { amount: payment.amount + remainingAmount })}
          className="px-3 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
        >
          + Restante
        </button>
      )}

      {/* Remove button */}
      {canRemove && (
        <button
          onClick={() => onRemove(payment.id)}
          className="p-2 hover:bg-red-500/10 rounded-lg transition-colors text-gray-400 hover:text-red-400"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
