#!/bin/bash
# Script to generate Supabase types for local development

echo "Generating Supabase types from local database..."

# Ensure we are in the project root
cd "$(dirname "$0")/.."

# Generate types using the local Supabase instance
npx supabase gen types typescript --local > frontend/types/supabase.ts

echo "✅ Types generated in frontend/types/supabase.ts"
