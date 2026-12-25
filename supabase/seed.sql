-- Demo data for testing (optional)
-- Run this after schema.sql if you want sample data

-- Note: You'll need to create actual auth.users first
-- This is just a template

-- INSERT INTO profiles (id, role, full_name, phone)
-- VALUES 
--   ('user-uuid-1', 'admin', 'John Admin', '555-0100'),
--   ('user-uuid-2', 'property_manager', 'Jane Manager', '555-0101'),
--   ('user-uuid-3', 'tenant', 'Bob Tenant', '555-0102');

-- INSERT INTO properties (name, address, city, state, zip_code, property_type, total_units, manager_id)
-- VALUES 
--   ('Sunset Apartments', '123 Main St', 'Los Angeles', 'CA', '90001', 'apartment', 10, 'user-uuid-2'),
--   ('Downtown Condos', '456 Oak Ave', 'Los Angeles', 'CA', '90002', 'condo', 5, 'user-uuid-2');