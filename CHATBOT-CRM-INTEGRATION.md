# VISION CREATION CRM — chatbot lead integration

## Required setup before this integration can work
The CRM API uses Supabase. Configure these environment variables in the **CRM's Vercel project** (not just the chatbot project):

- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Server-side only; never add it to browser JavaScript.
- `CRM_WEBHOOK_SECRET`: a long random secret shared with the chatbot.
- `CRM_ADMIN_TOKEN`: a different long random secret for the CRM's manual lead sync button.

Run `supabase/crm_leads.sql` in the Supabase SQL Editor.

In the **chatbot's Vercel project**, set:
- `CRM_WEBHOOK_URL=https://vision-creation-dashboard1-5xhs.vercel.app/api/leads`
- `CRM_WEBHOOK_SECRET`: exactly the same value as the CRM project.

Also set `OPENAI_API_KEY` in the chatbot Vercel project for AI replies. If using the chatbot's own lead database, set its `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` and run the chatbot's `supabase/schema.sql` there.

## Deploy
Merge the pull request into `main`, then allow Vercel to deploy the production branch. Add the variables above and redeploy after saving them. Vercel does not apply newly added environment variables to an already-created deployment.

## How it works
The website callback form posts to the chatbot's `/api/lead`, which forwards the enquiry to the CRM API. WhatsApp text enquiries are forwarded to the same CRM API. The CRM Leads page includes a **Sync website / WhatsApp leads** button to import shared-table records into the existing browser-local dashboard. The existing localStorage records are not migrated or deleted.

The CRM integration API is protected: POST requires the shared webhook bearer secret; GET requires the separate `x-crm-admin-token` header. Do not put either token or the Supabase service-role key in public frontend code.
