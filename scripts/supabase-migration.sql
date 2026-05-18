-- Run this SQL in your Supabase dashboard: SQL Editor → New Query

-- TABLE 1: feedbacks
CREATE TABLE IF NOT EXISTS feedbacks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id     VARCHAR(50)  UNIQUE NOT NULL,
  product_name    VARCHAR(255) NOT NULL,
  feedback_text   TEXT         NOT NULL,
  feedback_source VARCHAR(100) NOT NULL,
  created_date    DATE         NOT NULL,
  rating          INTEGER,
  created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- TABLE 2: feedback_analysis
CREATE TABLE IF NOT EXISTS feedback_analysis (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id      VARCHAR(50)  REFERENCES feedbacks(feedback_id) ON DELETE CASCADE,
  sentiment        VARCHAR(50),
  category         VARCHAR(100),
  subcategory      VARCHAR(100),
  priority         VARCHAR(50),
  feature_request  BOOLEAN,
  ai_summary       TEXT,
  confidence_score FLOAT,
  processed_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_feedbacks_product_name  ON feedbacks(product_name);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created_date  ON feedbacks(created_date DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_feedback_id    ON feedback_analysis(feedback_id);

-- Enable Row Level Security (recommended for production)
ALTER TABLE feedbacks         ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_analysis ENABLE ROW LEVEL SECURITY;

-- Allow all operations for anon key (adjust for production auth requirements)
CREATE POLICY IF NOT EXISTS "Allow all feedbacks"          ON feedbacks         FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY IF NOT EXISTS "Allow all feedback_analysis"  ON feedback_analysis FOR ALL USING (true) WITH CHECK (true);
