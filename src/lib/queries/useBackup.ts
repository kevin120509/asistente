import { useMutation } from '@tanstack/react-query';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useBusiness } from '@/providers/BusinessProvider';
import * as XLSX from 'xlsx';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function useBackup() {
  const { businessId } = useBusiness();

  return useMutation({
    mutationFn: async () => {
      if (!businessId) throw new Error('No business selected');
      const supabase = getSupabaseClient();
      const timestamp = new Date().toISOString().split('T')[0];

      // 1. Fetch Data
      const { data: clients } = await supabase
        .from('clients')
        .select('*')
        .eq('business_id', businessId);

      const { data: products } = await supabase
        .from('products')
        .select('*, category:categories(name)')
        .eq('business_id', businessId);

      const { data: transactions } = await supabase
        .from('transactions')
        .select(`
          *, 
          items:transaction_items(description, quantity, unit_price, product:products(name)), 
          payments(amount, method),
          client:clients(name)
        `)
        .eq('business_id', businessId);

      // 2. Format Data for Excel (User Friendly)
      
      // Sheet: Clientes
      const clientsSheet = (clients || []).map(c => ({
        'Nombre': c.name,
        'Teléfono': c.phone || 'N/A',
        'Dirección': c.address || 'N/A',
        'Deuda Actual': formatCurrency(c.total_debt || 0),
        'Registrado': formatDateTime(c.created_at)
      }));

      // Sheet: Inventario
      const productsSheet = (products || []).map(p => ({
        'Producto': p.name,
        'Categoría': p.category?.name || 'General',
        'Descripción': p.description || '',
        'Stock Actual': p.current_stock,
        'Precio Venta': formatCurrency(p.sale_price),
        'Costo': formatCurrency(p.cost_price || 0),
      }));

      // Sheet: Transacciones
      const transactionsSheet = (transactions || []).map(t => {
        const itemsList = t.items?.map((i: any) => 
          `${i.quantity}x ${i.description || i.product?.name || 'Item'}`
        ).join(', ');

        const paymentsList = t.payments?.map((p: any) => 
          `${p.method}: ${formatCurrency(p.amount)}`
        ).join(', ');

        const typeLabel = t.type === 'sale' ? 'Venta/Renta' : 'Gasto';
        const statusLabel = t.type === 'sale' 
          ? (t.service_status === 'completed' ? 'Finalizado' : 'Activo')
          : 'N/A';

        return {
          'Fecha': formatDateTime(t.transaction_date),
          'Tipo': typeLabel,
          'Estado Servicio': statusLabel,
          'Cliente': t.client?.name || 'General',
          'Descripción / Items': itemsList || t.description,
          'Total': formatCurrency(t.total_amount),
          'Pagado': paymentsList,
          'Status Pago': (t.total_amount - (t.payments?.reduce((s:number, p:any) => s + p.amount, 0) || 0)) <= 0 ? 'Pagado' : 'Pendiente'
        };
      });

      // 3. Create Workbook
      const workbook = XLSX.utils.book_new();

      const wsClients = XLSX.utils.json_to_sheet(clientsSheet);
      XLSX.utils.book_append_sheet(workbook, wsClients, "Clientes");

      const wsProducts = XLSX.utils.json_to_sheet(productsSheet);
      XLSX.utils.book_append_sheet(workbook, wsProducts, "Inventario");

      const wsTransactions = XLSX.utils.json_to_sheet(transactionsSheet);
      XLSX.utils.book_append_sheet(workbook, wsTransactions, "Movimientos");

      // 4. Download
      XLSX.writeFile(workbook, `Respaldo_Festeasy_${timestamp}.xlsx`);

      return true;
    },
  });
}
