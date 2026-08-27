# V-CAD External Worker
WASCO no longer executes heavy DWG analysis in Vercel Functions. The web app uploads files, creates jobs, displays status and reads results. A dedicated worker claims `cad_analysis_jobs` from Supabase and performs LibreDWG + V-CAD analysis.
Required worker variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. The service-role key is server-side only and must never be exposed through `NEXT_PUBLIC_*`.
