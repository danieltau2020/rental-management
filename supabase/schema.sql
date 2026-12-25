-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum for user roles
CREATE TYPE user_role AS ENUM ('admin', 'property_manager', 'staff', 'tenant');

-- Create enum for lease status
CREATE TYPE lease_status AS ENUM ('active', 'expired', 'terminated', 'pending');

-- Create enum for payment status
CREATE TYPE payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded');

-- Create enum for maintenance status
CREATE TYPE maintenance_status AS ENUM ('pending', 'in_progress', 'resolved', 'cancelled');

-- Profiles table (linked to auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'tenant',
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Settings table (singleton)
CREATE TABLE settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_name TEXT NOT NULL DEFAULT 'Rental Management Co.',
  company_logo_url TEXT,
  company_address TEXT,
  company_phone TEXT,
  company_email TEXT,
  tax_rate DECIMAL(5,2) DEFAULT 0.00,
  late_fee_percentage DECIMAL(5,2) DEFAULT 5.00,
  grace_period_days INTEGER DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Properties table
CREATE TABLE properties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  zip_code TEXT NOT NULL,
  property_type TEXT NOT NULL,
  total_units INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  amenities TEXT[],
  photos TEXT[],
  manager_id UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Units table
CREATE TABLE units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_number TEXT NOT NULL,
  bedrooms INTEGER NOT NULL DEFAULT 1,
  bathrooms DECIMAL(3,1) NOT NULL DEFAULT 1.0,
  square_feet INTEGER,
  monthly_rent DECIMAL(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'available',
  amenities TEXT[],
  photos TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(property_id, unit_number)
);

-- Leases table
CREATE TABLE leases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES profiles(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  monthly_rent DECIMAL(10,2) NOT NULL,
  security_deposit DECIMAL(10,2) NOT NULL DEFAULT 0,
  status lease_status NOT NULL DEFAULT 'active',
  terms TEXT,
  document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Payments table
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lease_id UUID NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  payment_date DATE NOT NULL,
  payment_method TEXT NOT NULL,
  status payment_status NOT NULL DEFAULT 'completed',
  reference_number TEXT,
  notes TEXT,
  receipt_url TEXT,
  recorded_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maintenance requests table
CREATE TABLE maintenance_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES profiles(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium',
  status maintenance_status NOT NULL DEFAULT 'pending',
  photos TEXT[],
  assigned_to UUID REFERENCES profiles(id),
  resolution_notes TEXT,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_properties_manager ON properties(manager_id);
CREATE INDEX idx_units_property ON units(property_id);
CREATE INDEX idx_leases_unit ON leases(unit_id);
CREATE INDEX idx_leases_tenant ON leases(tenant_id);
CREATE INDEX idx_leases_status ON leases(status);
CREATE INDEX idx_payments_lease ON payments(lease_id);
CREATE INDEX idx_payments_date ON payments(payment_date);
CREATE INDEX idx_maintenance_unit ON maintenance_requests(unit_id);
CREATE INDEX idx_maintenance_tenant ON maintenance_requests(tenant_id);
CREATE INDEX idx_maintenance_status ON maintenance_requests(status);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_requests ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view their own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Settings policies
CREATE POLICY "Authenticated users can view settings"
  ON settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can update settings"
  ON settings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Properties policies
CREATE POLICY "Authenticated users can view properties"
  ON properties FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins and managers can insert properties"
  ON properties FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager')
    )
  );

CREATE POLICY "Admins and managers can update properties"
  ON properties FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager')
    )
  );

CREATE POLICY "Only admins can delete properties"
  ON properties FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Units policies
CREATE POLICY "Authenticated users can view units"
  ON units FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins and managers can insert units"
  ON units FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager')
    )
  );

CREATE POLICY "Admins and managers can update units"
  ON units FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager')
    )
  );

CREATE POLICY "Only admins can delete units"
  ON units FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Leases policies
CREATE POLICY "Authenticated users can view leases"
  ON leases FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Tenants can view their own leases"
  ON leases FOR SELECT
  USING (tenant_id = auth.uid());

CREATE POLICY "Admins and managers can insert leases"
  ON leases FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager')
    )
  );

CREATE POLICY "Admins and managers can update leases"
  ON leases FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager')
    )
  );

CREATE POLICY "Only admins can delete leases"
  ON leases FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Payments policies
CREATE POLICY "Authenticated users can view payments"
  ON payments FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Tenants can view their own payments"
  ON payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM leases
      WHERE leases.id = payments.lease_id AND leases.tenant_id = auth.uid()
    )
  );

CREATE POLICY "Staff and above can insert payments"
  ON payments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager', 'staff')
    )
  );

CREATE POLICY "Staff and above can update payments"
  ON payments FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager', 'staff')
    )
  );

CREATE POLICY "Only admins can delete payments"
  ON payments FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Maintenance requests policies
CREATE POLICY "Authenticated users can view maintenance requests"
  ON maintenance_requests FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Tenants can view their own maintenance requests"
  ON maintenance_requests FOR SELECT
  USING (tenant_id = auth.uid());

CREATE POLICY "Tenants can insert their own maintenance requests"
  ON maintenance_requests FOR INSERT
  WITH CHECK (tenant_id = auth.uid());

CREATE POLICY "Staff and above can update maintenance requests"
  ON maintenance_requests FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role IN ('admin', 'property_manager', 'staff')
    )
  );

CREATE POLICY "Only admins can delete maintenance requests"
  ON maintenance_requests FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Function to auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_count INTEGER;
  new_role user_role;
BEGIN
  -- Count existing users
  SELECT COUNT(*) INTO user_count FROM profiles;
  
  -- First user becomes admin, others become tenant by default
  IF user_count = 0 THEN
    new_role := 'admin';
  ELSE
    new_role := 'tenant';
  END IF;
  
  INSERT INTO public.profiles (id, role, full_name, phone)
  VALUES (
    NEW.id,
    new_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'phone'
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-create profile
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_settings_updated_at BEFORE UPDATE ON settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_properties_updated_at BEFORE UPDATE ON properties
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_units_updated_at BEFORE UPDATE ON units
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_leases_updated_at BEFORE UPDATE ON leases
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_maintenance_updated_at BEFORE UPDATE ON maintenance_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Views for complex queries
CREATE OR REPLACE VIEW property_stats AS
SELECT 
  p.id,
  p.name,
  COUNT(DISTINCT u.id) as total_units,
  COUNT(DISTINCT CASE WHEN l.status = 'active' THEN u.id END) as occupied_units,
  ROUND(
    COUNT(DISTINCT CASE WHEN l.status = 'active' THEN u.id END)::DECIMAL / 
    NULLIF(COUNT(DISTINCT u.id), 0) * 100, 
    2
  ) as occupancy_rate,
  COALESCE(SUM(CASE WHEN l.status = 'active' THEN l.monthly_rent ELSE 0 END), 0) as monthly_revenue
FROM properties p
LEFT JOIN units u ON u.property_id = p.id
LEFT JOIN leases l ON l.unit_id = u.id AND l.status = 'active'
GROUP BY p.id, p.name;

CREATE OR REPLACE VIEW tenant_balance AS
SELECT 
  l.id as lease_id,
  l.tenant_id,
  l.unit_id,
  l.monthly_rent,
  l.start_date,
  l.end_date,
  COALESCE(SUM(p.amount), 0) as total_paid,
  COALESCE(SUM(
    CASE 
      WHEN p.payment_date < l.start_date THEN 0
      ELSE l.monthly_rent
    END
  ), 0) as total_due,
  COALESCE(SUM(
    CASE 
      WHEN p.payment_date < l.start_date THEN 0
      ELSE l.monthly_rent
    END
  ), 0) - COALESCE(SUM(p.amount), 0) as balance
FROM leases l
LEFT JOIN payments p ON p.lease_id = l.id AND p.status = 'completed'
WHERE l.status = 'active'
GROUP BY l.id, l.tenant_id, l.unit_id, l.monthly_rent, l.start_date, l.end_date;

-- Insert default settings
INSERT INTO settings (company_name, company_email)
VALUES ('Rental Management Co.', 'info@rentalmanagement.com');

-- Grant permissions
GRANT ALL ON profiles TO authenticated;
GRANT SELECT ON settings TO authenticated;
GRANT UPDATE ON settings TO authenticated;
GRANT ALL ON properties TO authenticated;
GRANT ALL ON units TO authenticated;
GRANT ALL ON leases TO authenticated;
GRANT ALL ON payments TO authenticated;
GRANT ALL ON maintenance_requests TO authenticated;