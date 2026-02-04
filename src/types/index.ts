// Re-export all database types
export * from './database';

// Application-specific types

export interface CartItem {
  product: import('./database').Product;
  quantity: number;
  subtotal: number;
}

export interface PaymentEntry {
  id: string;
  method: import('./database').PaymentMethod;
  amount: number;
}

export interface SaleData {
  items: CartItem[];
  payments: PaymentEntry[];
  clientId?: string;
  discount: number;
  subtotal: number;
  total: number;
}

// Dashboard KPI types
export interface DashboardKPIs {
  totalSales: number;
  totalExpenses: number;
  productCosts: number;
  netProfit: number;
  salesCount: number;
  lowStockProducts: number;
}

// Navigation items
export interface NavItem {
  name: string;
  href: string;
  icon: string;
}

// Default expense categories
export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Servicios públicos', icon: 'Lightbulb' },
  { name: 'Compra de productos', icon: 'Package' },
  { name: 'Arriendo', icon: 'Home' },
  { name: 'Nómina', icon: 'Users' },
  { name: 'Transporte', icon: 'Truck' },
  { name: 'Otros', icon: 'MoreHorizontal' },
] as const;
