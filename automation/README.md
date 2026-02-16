# AI Portfolio Agent Automation

This directory contains the n8n workflow configuration for the AI Portfolio Agent.

## Setup Instructions

### 1. Supabase Webhook
1. Go to your Supabase Dashboard -> Database -> Webhooks.
2. Create a new Webhook:
    - **Name**: `trigger-portfolio-agent`
    - **Table**: `public.profiles`
    - **Events**: `INSERT`, `UPDATE`
    - **Type**: HTTP Request
    - **Method**: POST
    - **URL**: `[YOUR_N8N_WEBHOOK_URL]/webhook/generate-portfolio`
    - **Headers**: `Content-Type: application/json`

### 2. Import n8n Workflow
1. Open your n8n instance.
2. Click **Add Workflow** -> **Import from File**.
3. Select `automation/n8n_workflow.json`.
4. Configure Credentials:
    - **Google Gemini API**: Add your Gemini API Key.
    - **Supabase API**: Add your Supabase URL and Service Role Key.

### 3. Verify
- Create a new user or update a profile in the app.
- Check n8n executions to see the AI agent generating the portfolio.
