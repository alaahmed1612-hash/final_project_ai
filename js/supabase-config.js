/*
  إعدادات الإرسال المباشر العامة فقط.
  تبقى الميزة مطفأة حتى تُستبدل القيم التالية بإعدادات مشروع Supabase
  المنفصل الخاص بالدرع الرقمي، ثم يُغيَّر enabled إلى true.

  مسموح هنا فقط:
  - Project URL
  - Publishable key أو anon key

  ممنوع نهائيًا وضع service_role أو كلمة سر قاعدة البيانات أو أي مفتاح سري هنا؛
  هذا الملف عام ويصل إلى متصفح كل طالب.
*/
window.SEC6_SUPABASE_CONFIG = Object.freeze({
  enabled: true,
  projectUrl: 'https://ilpuoekvpuwnniidkjcb.supabase.co',
  publishableKey: 'sb_publishable_svYuv5cNrMslVzUKPTYQBA_ux4Ngx8w'
});
