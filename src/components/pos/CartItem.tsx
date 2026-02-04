'use client';

import { Plus, Minus, Trash2 } from 'lucide-react';
import type { CartItem as CartItemType } from '@/types';

interface CartItemProps {
  item: CartItemType;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  maxStock: number;
}

export function CartItem({
  item,
  onUpdateQuantity,
  onRemove,
  maxStock,
}: CartItemProps) {
  const canIncrease = item.quantity < maxStock;

  return (
    <div className="flex items-center gap-4 p-4 bg-gray-800/50 rounded-xl border border-gray-700/50">
      {/* Product info */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-100 truncate">{item.product.name}</p>
        <p className="text-sm text-gray-400">Cantidad: {item.quantity}</p>
      </div>

      {/* Quantity controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors text-gray-400 hover:text-gray-100"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="w-8 text-center font-medium text-gray-100">
          {item.quantity}
        </span>
        <button
          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
          disabled={!canIncrease}
          className={`p-2 rounded-lg transition-colors ${
            canIncrease
              ? 'hover:bg-gray-700 text-gray-400 hover:text-gray-100'
              : 'opacity-50 cursor-not-allowed text-gray-600'
          }`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Remove button */}
      <button
        onClick={() => onRemove(item.product.id)}
        className="p-2 hover:bg-red-500/10 rounded-lg transition-colors text-gray-400 hover:text-red-400"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
