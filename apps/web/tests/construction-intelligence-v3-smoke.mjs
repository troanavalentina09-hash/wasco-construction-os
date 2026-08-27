import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root=process.cwd();
const read=(p)=>fs.readFileSync(path.join(root,p),'utf8');
const exists=(p)=>fs.existsSync(path.join(root,p));
const must=(p, needles=[])=>{assert.ok(exists(p),`missing ${p}`);const s=read(p);for(const n of needles)assert.ok(s.includes(n),`${p} missing ${n}`);return s};

const m1=must('supabase/commercial-v1-parts/07-construction-intelligence-v3.sql',[
  'wasco_compliance_pack_catalog','document_signatures','document_text_chunks','technical_alerts','project_mailboxes',
  'technical_document_templates','technical_ifc_entities','bcf_topics','ai_conversations','ai_action_proposals','ai_tool_runs','company_sso_settings','consume_api_rate_limit'
]);
const m2=must('supabase/migrations/20260819_construction_intelligence_v3.sql');
assert.equal(m1,m2,'migration copies differ');
for(const id of ['RO-I5-2022-HVAC','RO-I9-2022-SANITARY','RO-I7-ELECTRICAL','RO-P118-2-FIRE-SUPPRESSION','RO-P118-3-FIRE-ALARM'])assert.ok(m1.includes(id),`compliance pack missing ${id}`);

must('app/api/documents/upload/route.ts',['WASCO_MALWARE_SCAN_URL','sha256','quarantined']);
must('app/api/documents/index/route.ts',['document_text_chunks','OPENAI_API_KEY','input_file']);
must('app/api/documents/search/route.ts',['document_text_chunks']);
must('app/api/technical/signatures/route.ts',['document_sha256','WASCO_ESIGN_PROVIDER_URL']);
must('app/api/integrations/esign/route.ts',['WASCO_ESIGN_WEBHOOK_SECRET']);
must('app/api/integrations/inbound-email/route.ts',['project_mailboxes','scanAttachment','project_correspondence']);
must('app/api/technical/documents/generate/route.ts',['createSimpleDocx','technical_generated_documents','docNumber']);
must('app/api/technical/drawing-preview/route.ts',['dxfToSvg','parseIfc']);
must('app/api/technical/revision-diff/route.ts',['diffDxf','diffIfc']);
must('app/api/technical/ifc/import/route.ts',['technical_ifc_entities']);
must('app/api/technical/bcf/import/route.ts',['readZip','bcf_topics']);
must('app/api/technical/bcf/export/route.ts',['bcf_topics']);
must('app/api/technical/alerts/run/route.ts',['CRON_SECRET','handover_due','quarantined_document','sendPush']);

must('lib/ai/wasco-agent.ts',['project_health','missing_evidence','document_search','technical_findings','revision_changes','material_traceability','schedule_risk','cash_summary','compliance_sources','technical_alerts','project_memory']);
must('app/api/assistant-ai/conversations/route.ts',['ai_conversations']);
must('app/api/assistant-ai/conversations/[id]/route.ts',['response_message_id','ai_action_proposals']);
must('app/api/assistant-ai/route.ts',['ai_conversations','ai_messages','ai_action_proposals','https://api.openai.com/v1/responses','gpt-5.6']);
must('app/api/assistant-ai/actions/[id]/execute/route.ts',['create_task','create_risk','create_ncr','create_rfi','create_change','generate_technical_document','save_memory']);
must('components/ai/assistant-panel.tsx',['Confirmă și execută','Respinge']);

must('components/auth/sso-signin.tsx',['signInWithSSO']);
must('app/auth/callback/route.ts',['exchangeCodeForSession']);
must('components/setari/sso-settings.tsx',['company_sso_settings']);
must('vercel.json',['/api/technical/alerts/run','0 5 * * *']);

for(const p of ['app/(dashboard)/planuri-bim/page.tsx','app/(dashboard)/alerte-tehnice/page.tsx','app/(dashboard)/project-mailbox/page.tsx','components/technical/plan-viewer.tsx','components/technical/revision-diff-panel.tsx','components/technical/document-generator.tsx','components/documents/signature-panel.tsx','components/documents/document-index-panel.tsx','components/technical/ifc-asset-linker.tsx'])assert.ok(exists(p),`missing UI ${p}`);
must('components/technical/plan-viewer.tsx',['Asset Passport','linkedAssetId']);
for(const p of ['BACKUP-SUPABASE.ps1','RESTORE-DRILL.ps1','PRODUCTION-READINESS.ps1'])assert.ok(exists(p),`missing production script ${p}`);

const pkg=JSON.parse(read('package.json'));
assert.ok(!Object.keys(pkg.dependencies||{}).some((x)=>/vcad/i.test(x)),'V-CAD dependency unexpectedly added');
const env=read('.env.example');
for(const k of ['CRON_SECRET','WASCO_MALWARE_SCAN_URL','WASCO_ESIGN_PROVIDER_URL','WASCO_NOTIFICATION_EMAIL_URL'])assert.ok(env.includes(k),`.env missing ${k}`);
assert.ok(!/^OPENAI_API_KEY=[^\r\n]+/m.test(env),'.env.example contains a real-looking OpenAI key');

console.log('Construction Intelligence V3 smoke: PASS');
