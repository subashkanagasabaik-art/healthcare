CREATE TYPE patient_gender AS ENUM ('Male', 'Female', 'Other');
CREATE TYPE bill_status AS ENUM ('Pending', 'Paid', 'Failed', 'Cancelled');
CREATE TYPE payment_status AS ENUM ('Created', 'Paid', 'Failed', 'Cancelled');

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE patients (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  age SMALLINT NOT NULL CHECK (age BETWEEN 0 AND 125),
  gender patient_gender NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX patients_email_lower_unique ON patients (LOWER(email));

CREATE TABLE bills (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  description VARCHAR(500) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  tax NUMERIC(12, 2) NOT NULL CHECK (tax >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount > 0),
  status bill_status NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bills_total_matches_parts CHECK (total_amount = amount + tax)
);

CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  bill_id INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  razorpay_order_id VARCHAR(255) NOT NULL UNIQUE,
  razorpay_payment_id VARCHAR(255),
  razorpay_signature TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  status payment_status NOT NULL DEFAULT 'Created',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX bills_patient_id_idx ON bills(patient_id);
CREATE INDEX payments_bill_id_idx ON payments(bill_id);
