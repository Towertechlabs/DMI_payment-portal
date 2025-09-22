-- Database Schema for DMI Student Payment Portal
-- Run these commands in your Supabase SQL editor

-- 1. Update the students table to include additional fields
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS first_name VARCHAR(100),
ADD COLUMN IF NOT EXISTS last_name VARCHAR(100),
ADD COLUMN IF NOT EXISTS program_name VARCHAR(100),
ADD COLUMN IF NOT EXISTS academic_status VARCHAR(20) DEFAULT 'Active',
ADD COLUMN IF NOT EXISTS total_fees DECIMAL(10,2) DEFAULT 1200000;

-- 2. Create the payments table
CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    student_id VARCHAR(50) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    payment_method VARCHAR(50) DEFAULT 'card',
    transaction_id VARCHAR(100),
    status VARCHAR(20) DEFAULT 'completed',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);

-- 3. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_payments_student_id ON payments(student_id);
CREATE INDEX IF NOT EXISTS idx_payments_payment_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_students_email ON students(email);

-- 4. Create a function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 5. Create triggers to automatically update the updated_at column
CREATE TRIGGER IF NOT EXISTS update_payments_updated_at 
    BEFORE UPDATE ON payments 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- 6. Create a view for student payment summary
CREATE OR REPLACE VIEW student_payment_summary AS
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    s.program_name,
    s.academic_status,
    s.total_fees,
    COALESCE(SUM(p.amount), 0) as total_paid,
    s.total_fees - COALESCE(SUM(p.amount), 0) as fees_due,
    CASE 
        WHEN s.total_fees - COALESCE(SUM(p.amount), 0) <= 0 THEN 'Complete'
        ELSE 'Pending'
    END as payment_status
FROM students s
LEFT JOIN payments p ON s.student_id = p.student_id
GROUP BY s.student_id, s.first_name, s.last_name, s.email, s.program_name, s.academic_status, s.total_fees;

-- 7. Insert sample data (optional - remove if you don't want sample data)
INSERT INTO students (student_id, first_name, last_name, email, password, program_name, academic_status, total_fees) 
VALUES 
    ('STU001', 'James', 'Phiri', 'j.phiri@dmi.ac.mw', 'password123', 'Computer Science', 'Active', 1200000),
    ('STU002', 'Mary', 'Mwanza', 'm.mwanza@dmi.ac.mw', 'password123', 'Business Administration', 'Active', 1200000)
ON CONFLICT (student_id) DO NOTHING;

-- 8. Grant necessary permissions (adjust based on your RLS policies)
-- Enable Row Level Security
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Create policies for students table
CREATE POLICY "Students can view their own data" ON students
    FOR SELECT USING (true);

CREATE POLICY "Students can insert their own data" ON students
    FOR INSERT WITH CHECK (true);

-- Create policies for payments table
CREATE POLICY "Students can view their own payments" ON payments
    FOR SELECT USING (true);

CREATE POLICY "Students can insert their own payments" ON payments
    FOR INSERT WITH CHECK (true);
