-- ============================================================
-- 1. Helper functions (Fixed to avoid array casting errors)
-- ============================================================
CREATE OR REPLACE FUNCTION public.has_role(required public.user_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = required
  );
$$;

CREATE OR REPLACE FUNCTION public.has_min_role(required public.user_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND (
      (required = 'admin' AND role = 'admin') OR
      (required = 'property_manager' AND role IN ('admin', 'property_manager')) OR
      (required = 'staff' AND role IN ('admin', 'property_manager', 'staff')) OR
      (required = 'tenant' AND role IN ('admin', 'property_manager', 'staff', 'tenant'))
    )
  );
$$;

-- ============================================================
-- 2. PROFILES policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.has_role('admin'));
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins can update all profiles" ON public.profiles FOR UPDATE USING (public.has_role('admin'));

-- ============================================================
-- 3. SETTINGS policies
-- ============================================================
DROP POLICY IF EXISTS "Authenticated users can view settings" ON public.settings;
DROP POLICY IF EXISTS "Only admins can update settings" ON public.settings;
CREATE POLICY "Authenticated users can view settings" ON public.settings FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Only admins can update settings" ON public.settings FOR UPDATE USING (public.has_role('admin'));

-- ============================================================
-- 4. PROPERTIES policies
-- ============================================================
DROP POLICY IF EXISTS "Admins and managers can insert properties" ON public.properties;
DROP POLICY IF EXISTS "Admins and managers can update properties" ON public.properties;
DROP POLICY IF EXISTS "Only admins can delete properties" ON public.properties;
CREATE POLICY "Admins and managers can insert properties" ON public.properties FOR INSERT WITH CHECK (public.has_min_role('property_manager'));
CREATE POLICY "Admins and managers can update properties" ON public.properties FOR UPDATE USING (public.has_min_role('property_manager'));
CREATE POLICY "Only admins can delete properties" ON public.properties FOR DELETE USING (public.has_role('admin'));

-- ============================================================
-- 5. UNITS policies
-- ============================================================
DROP POLICY IF EXISTS "Admins and managers can insert units" ON public.units;
DROP POLICY IF EXISTS "Admins and managers can update units" ON public.units;
DROP POLICY IF EXISTS "Only admins can delete units" ON public.units;
CREATE POLICY "Admins and managers can insert units" ON public.units FOR INSERT WITH CHECK (public.has_min_role('property_manager'));
CREATE POLICY "Admins and managers can update units" ON public.units FOR UPDATE USING (public.has_min_role('property_manager'));
CREATE POLICY "Only admins can delete units" ON public.units FOR DELETE USING (public.has_role('admin'));

-- ============================================================
-- 6. LEASES policies
-- ============================================================
DROP POLICY IF EXISTS "Admins and managers can insert leases" ON public.leases;
DROP POLICY IF EXISTS "Admins and managers can update leases" ON public.leases;
DROP POLICY IF EXISTS "Only admins can delete leases" ON public.leases;
CREATE POLICY "Admins and managers can insert leases" ON public.leases FOR INSERT WITH CHECK (public.has_min_role('property_manager'));
CREATE POLICY "Admins and managers can update leases" ON public.leases FOR UPDATE USING (public.has_min_role('property_manager'));
CREATE POLICY "Only admins can delete leases" ON public.leases FOR DELETE USING (public.has_role('admin'));

-- ============================================================
-- 7. PAYMENTS policies
-- ============================================================
DROP POLICY IF EXISTS "Staff and above can insert payments" ON public.payments;
DROP POLICY IF EXISTS "Staff and above can update payments" ON public.payments;
DROP POLICY IF EXISTS "Only admins can delete payments" ON public.payments;
CREATE POLICY "Staff and above can insert payments" ON public.payments FOR INSERT WITH CHECK (public.has_min_role('staff'));
CREATE POLICY "Staff and above can update payments" ON public.payments FOR UPDATE USING (public.has_min_role('staff'));
CREATE POLICY "Only admins can delete payments" ON public.payments FOR DELETE USING (public.has_role('admin'));

-- ============================================================
-- 8. MAINTENANCE policies
-- ============================================================
DROP POLICY IF EXISTS "Tenants can insert their own maintenance requests" ON public.maintenance_requests;
DROP POLICY IF EXISTS "Staff and above can update maintenance requests" ON public.maintenance_requests;
DROP POLICY IF EXISTS "Only admins can delete maintenance requests" ON public.maintenance_requests;
CREATE POLICY "Tenants can insert their own maintenance requests" ON public.maintenance_requests FOR INSERT WITH CHECK (tenant_id = auth.uid());
CREATE POLICY "Staff and above can update maintenance requests" ON public.maintenance_requests FOR UPDATE USING (public.has_min_role('staff'));
CREATE POLICY "Only admins can delete maintenance requests" ON public.maintenance_requests FOR DELETE USING (public.has_role('admin'));