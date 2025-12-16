-- =====================================================
-- Atomic Scan Count Increment RPC Function
-- =====================================================
-- This function safely increments the scan_count on business_cards
-- without race conditions. Run this in Supabase SQL Editor.
-- =====================================================

-- Create or replace the function for atomic scan count increments
create or replace function increment_scan_count(row_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  update business_cards
  set scan_count = coalesce(scan_count, 0) + 1
  where user_id = row_id;
end;
$$;

-- Grant execute permission to authenticated users
grant execute on function increment_scan_count(uuid) to authenticated;

-- Add comment for documentation
comment on function increment_scan_count(uuid) is 
'Atomically increments the scan_count for a business card. 
Prevents race conditions when multiple users scan the same QR code simultaneously.';
