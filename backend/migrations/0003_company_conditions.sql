CREATE TABLE company_conditions (
  company_id TEXT PRIMARY KEY NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  base_monthly_pay INTEGER CHECK (base_monthly_pay>=0),
  fixed_overtime_pay INTEGER CHECK (fixed_overtime_pay>=0),
  fixed_overtime_minutes INTEGER CHECK (fixed_overtime_minutes>=0),
  annual_holidays INTEGER CHECK (annual_holidays BETWEEN 0 AND 366),
  location TEXT,
  bonus TEXT,
  housing_support TEXT,
  vocational_eligible TEXT CHECK (vocational_eligible IN ('yes','no')),
  client_site TEXT CHECK (client_site IN ('yes','no')),
  source_url TEXT,
  checked_on TEXT,
  updated_at TEXT NOT NULL
);
