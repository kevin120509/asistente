'use client';

import { useState } from 'react';
import { Search, Plus, Minus, X } from 'lucide-react';
import { useProducts } from '@/lib/queries';
import type { Product, CartItem } from '@/types';

interface ProductSearchProps {
  onAddToCart: (product: Product) => void;
  cart: CartItem[];
}

export function ProductSearch({ onAddToCart, cart }: ProductSearchProps) {
  const { data: products = [], isLoading } = useProducts();
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCartQuantity = (productId: string) => {
    const cartItem = cart.find((item) => item.product.id === productId);
    return cartItem?.quantity || 0;
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar productos para agregar..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          className="w-full pl-10 pr-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-lg"
        />
        {searchQuery && (
          <button
            onClick={() => {
              setSearchQuery('');
              setIsOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-700 rounded"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        )}
      </div>

      {/* Dropdown results */}
      {isOpen && (
        <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-gray-800 border border-gray-700 rounded-xl shadow-xl max-h-80 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-center text-gray-400">Cargando...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-4 text-center text-gray-400">
              No se encontraron productos
            </div>
          ) : (
            <div className="divide-y divide-gray-700">
              {filteredProducts.slice(0, 8).map((product) => {
                const cartQty = getCartQuantity(product.id);
                const hasStock = product.current_stock > cartQty;

                return (
                  <button
                    key={product.id}
                    onClick={() => {
                      if (hasStock) {
                        onAddToCart(product);
                      }
                    }}
                    disabled={!hasStock}
                    className={`w-full flex items-center justify-between p-4 text-left transition-colors ${
                      hasStock
                        ? 'hover:bg-gray-700/50'
                        : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <p className="font-medium text-gray-100">{product.name}</p>
                      <p className="text-sm text-gray-400">
                        Stock: {product.current_stock - cartQty}
                        {cartQty > 0 && (
                          <span className="ml-2 text-emerald-400">
                            ({cartQty} en carrito)
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {hasStock && (
                        <div className="p-2 bg-emerald-500/20 rounded-lg">
                          <Plus className="w-5 h-5 text-emerald-400" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
