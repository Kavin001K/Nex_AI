-- Add Portfolio Generation Columns to Profiles Table

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS portfolio_config JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS portfolio_status TEXT DEFAULT 'pending' CHECK (portfolio_status IN ('pending', 'processing', 'ready', 'error')),
ADD COLUMN IF NOT EXISTS portfolio_url TEXT;

COMMENT ON COLUMN public.profiles.portfolio_config IS 'Stores the AI-generated website configuration (theme, sections, content)';
COMMENT ON COLUMN public.profiles.portfolio_status IS 'Tracks the status of the AI portfolio generation process';
COMMENT ON COLUMN public.profiles.portfolio_url IS 'The final public URL of the generated portfolio';

-- Create an index to quickly find profiles waiting for portfolio generation
CREATE INDEX IF NOT EXISTS idx_profiles_portfolio_status ON public.profiles(portfolio_status);
