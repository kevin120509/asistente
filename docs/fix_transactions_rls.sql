-- Enable UPDATE and DELETE for transactions
CREATE POLICY "Users can update own business transactions" ON transactions
  FOR UPDATE USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can delete own business transactions" ON transactions
  FOR DELETE USING (business_id IN (SELECT get_user_business_ids()));

-- Enable UPDATE and DELETE for transaction_items
CREATE POLICY "Users can update items for own transactions" ON transaction_items
  FOR UPDATE USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

CREATE POLICY "Users can delete items for own transactions" ON transaction_items
  FOR DELETE USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

-- Enable UPDATE and DELETE for payments
CREATE POLICY "Users can update payments for own transactions" ON payments
  FOR UPDATE USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

CREATE POLICY "Users can delete payments for own transactions" ON payments
  FOR DELETE USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );
