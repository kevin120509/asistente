'use client';

import { useState, useMemo } from 'react';
import { Header } from '@/components/layout';
import { Button, Card, Modal, Input } from '@/components/ui';
import { ProductForm } from './ProductForm';
import { useProducts, useDeleteProduct } from '@/lib/queries';
import {
  Plus,
  Search,
  Package,
  Edit2,
  Trash2,
  AlertTriangle,
  Loader2,
  Grid3X3,
  List,
  Filter,
} from 'lucide-react';
import type { Product, ProductWithCategory } from '@/types';

type ViewMode = 'grid' | 'list';

export default function InventarioPage() {
  const { data: products = [], isLoading, error } = useProducts();
  const deleteProduct = useDeleteProduct();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      return matchesSearch;
    });
  }, [products, searchQuery]);

  const handleEdit = (product: ProductWithCategory) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const handleDelete = async (productId: string) => {
    try {
      await deleteProduct.mutateAsync(productId);
      setDeleteConfirm(null);
    } catch (err) {
      console.error('Error deleting product:', err);
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingProduct(null);
  };

  const isLowStock = (product: Product) => product.current_stock < product.min_stock;

  const lowStockCount = products.filter(isLowStock).length;

  return (
    <div className="p-6 space-y-6">
      <Header
        title="Inventario"
        subtitle={`${products.length} productos registrados`}
      />

      {/* Top actions bar - Treinta style */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
        {/* Search bar */}
        <div className="flex-1 flex items-center gap-3 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3">
          <button className="p-1.5 hover:bg-gray-700 rounded-lg">
            <Filter className="w-5 h-5 text-gray-400" />
          </button>
          <div className="w-px h-6 bg-gray-700" />
          <Search className="w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar productos"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent text-gray-100 placeholder-gray-500 focus:outline-none min-w-0"
          />
        </div>

        <div className="flex gap-4">
          {/* View mode toggle */}
          <div className="flex bg-gray-800 rounded-lg p-1 shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <Grid3X3 className="w-5 h-5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <List className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Low stock alert */}
      {lowStockCount > 0 && (
        <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <span className="text-amber-400">
            {lowStockCount} producto{lowStockCount > 1 ? 's' : ''} con stock bajo
          </span>
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
          <span className="ml-3 text-gray-400">Cargando productos...</span>
        </div>
      ) : error ? (
        <Card className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-100">Error al cargar productos</h3>
          <p className="text-gray-400 mt-2">
            {error instanceof Error ? error.message : 'Error desconocido'}
          </p>
        </Card>
      ) : (
        <div className={`grid gap-4 ${
          viewMode === 'grid' 
            ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5' 
            : 'grid-cols-1'
        }`}>
          {/* Create product card - ALWAYS FIRST */}
          <button
            onClick={() => setIsFormOpen(true)}
            className="flex flex-col items-center justify-center gap-3 p-8 bg-gray-800/50 hover:bg-gray-800 border-2 border-dashed border-gray-700 hover:border-emerald-500 rounded-xl transition-all group min-h-[180px]"
          >
            <div className="w-12 h-12 flex items-center justify-center rounded-full bg-gray-700 group-hover:bg-emerald-500/20 transition-colors">
              <Plus className="w-6 h-6 text-gray-400 group-hover:text-emerald-400" />
            </div>
            <div className="text-center">
              <p className="font-medium text-gray-100">Crear</p>
              <p className="font-medium text-gray-100">producto</p>
            </div>
          </button>

          {/* Product cards */}
          {filteredProducts.map((product) => {
            return viewMode === 'grid' ? (
              // Grid view card
              <div
                key={product.id}
                onClick={() => handleEdit(product)}
                className="relative bg-gray-800/50 hover:bg-gray-800 border border-gray-700 rounded-xl p-4 transition-colors group cursor-pointer"
              >
                {/* Low stock badge */}
                {isLowStock(product) && (
                  <div className="absolute -top-2 -right-2 w-6 h-6 bg-amber-500 rounded-full flex items-center justify-center z-10">
                    <AlertTriangle className="w-3.5 h-3.5 text-white" />
                  </div>
                )}

                {/* Actions - shown on hover */}
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1 z-10">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEdit(product);
                    }}
                    className="p-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-gray-300" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConfirm(product.id);
                    }}
                    className="p-1.5 bg-gray-700 hover:bg-red-600 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-gray-300" />
                  </button>
                </div>

                {/* Product icon */}
                <div className="w-12 h-12 bg-gray-700 rounded-lg flex items-center justify-center mb-3">
                  <Package className="w-6 h-6 text-gray-400" />
                </div>

                {/* Product info */}
                <h3 className="font-medium text-gray-100 truncate">{product.name}</h3>
                
                <p className="text-xs text-gray-500 mt-1 truncate">
                  {product.category?.name || 'Sin categoría'}
                </p>

                <div className="mt-3 flex items-baseline justify-between">
                  <span className={`text-sm ${isLowStock(product) ? 'text-amber-400' : 'text-gray-500'}`}>
                    Stock: {product.current_stock}
                  </span>
                </div>
              </div>
            ) : (
              // List view row
              <div
                key={product.id}
                onClick={() => handleEdit(product)}
                className="flex items-center gap-4 p-4 bg-gray-800/50 hover:bg-gray-800 border border-gray-700 rounded-xl transition-colors cursor-pointer"
              >
                {/* Icon */}
                <div className="w-12 h-12 bg-gray-700 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Package className="w-6 h-6 text-gray-400" />
                </div>

                {/* Product info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-gray-100 truncate">{product.name}</h3>
                    {isLowStock(product) && (
                      <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                    )}
                  </div>
                  <p className="text-sm text-gray-500 truncate">
                    {product.category?.name || 'Sin categoría'}
                  </p>
                </div>

                {/* Stock */}
                <div className="text-center px-4 hidden md:block">
                  <p className={`font-medium ${isLowStock(product) ? 'text-amber-400' : 'text-gray-100'}`}>
                    {product.current_stock}
                  </p>
                  <p className="text-xs text-gray-500">Stock</p>
                </div>

                {/* Cost / price / profit removed */}

                {/* Actions */}
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => handleEdit(product)}
                    className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-gray-100 hidden md:block"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(product.id)}
                    className="p-2 hover:bg-red-500/10 rounded-lg text-gray-400 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Summary bar removed (no valores de inventario) */}

      {/* Delete confirmation modal */}
      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="¿Eliminar producto?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
              loading={deleteProduct.isPending}
            >
              Eliminar
            </Button>
          </>
        }
      >
        <p className="text-gray-400">
          Esta acción no se puede deshacer. El producto será eliminado permanentemente.
        </p>
      </Modal>

      {/* Product form modal */}
      <ProductForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        product={editingProduct}
      />
    </div>
  );
}
