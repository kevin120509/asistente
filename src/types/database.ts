// Database types based on the provided SQL schema

export type PaymentMethod =
  | "Efectivo"
  | "Tarjeta"
  | "Transferencia"
  | "Crédito";
export type TransactionType = "sale" | "expense" | "income";
export type CategoryType = "income" | "expense";

export interface Business {
  id: string;
  name: string;
  industry_type: string | null;
  currency: string;
  created_at: string;
}

export interface Category {
  id: string;
  business_id: string;
  name: string;
  type: CategoryType;
  icon: string | null;
  price?: number | null;
}

export interface Product {
  id: string;
  business_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  cost_price: number;
  sale_price: number;
  current_stock: number;
  min_stock: number;
}

export interface Client {
  id: string;
  business_id: string;
  name: string;
  phone: string | null;
  address: string | null;
  total_debt: number;
}

export interface Transaction {
  id: string;
  business_id: string;
  client_id: string | null;
  category_id?: string | null;
  type: TransactionType;
  total_amount: number;
  discount_amount: number;
  description: string | null;
  transaction_date: string;
  service_status?: 'active' | 'completed';
}

export interface Payment {
  id: string;
  transaction_id: string;
  method: PaymentMethod;
  amount: number;
}

export interface TransactionItem {
  id: string;
  transaction_id: string;
  product_id: string | null;
  description?: string | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

// Insert types (without id and default fields)
export type BusinessInsert = Omit<Business, "id" | "created_at">;
export type CategoryInsert = Omit<Category, "id">;
export type ProductInsert = Omit<Product, "id">;
export type ClientInsert = Omit<Client, "id" | "total_debt"> & { total_debt?: number };
export type TransactionInsert = Omit<Transaction, "id" | "transaction_date">;
export type PaymentInsert = Omit<Payment, "id">;
export type TransactionItemInsert = Omit<TransactionItem, "id">;

// Update types (partial, without id)
export type BusinessUpdate = Partial<Omit<Business, "id" | "created_at">>;
export type ProductUpdate = Partial<Omit<Product, "id" | "business_id">>;
export type ClientUpdate = Partial<Omit<Client, "id" | "business_id">>;
export type CategoryUpdate = Partial<Omit<Category, "id" | "business_id">>;

// Extended types with relations
export interface ProductWithCategory extends Product {
  category?: Category | null;
}

export interface TransactionWithDetails extends Transaction {
  items: (TransactionItem & { product: Product })[];
  payments: Payment[];
  client?: Client | null;
}
