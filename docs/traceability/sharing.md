# التتبّع: المشاركة المحكومة (M30، DEC-39)

بنود المشاركة المحكومة التي قررها المالك في 2026-11-09، كل بند بخطوته في `docs/PLAN.md` وحالته الفعلية. ليست من وثيقة المالك الأصلية، فرموزها `SH-` ولا تدخل في عدّ بنود الوثيقة في `tests/unit/docs/traceability.test.ts`. التفصيل: `docs/plans/m30-governed-sharing.md`.

**الحالات:** كما في `requirements.md`: `planned` مخطط · `partial` منفّذ جزئياً ومختبر · `done` منفّذ بالكامل ومختبر · `accepted` اعتمده المالك.
**المنشأ:** `DEC-39` = قرار المالك 2026-11-09.
**صلة بالوثيقة:** FR-25-006 (لا مشاركة في النسخة الأولى) وDEC-19 وDEC-23 يُرفع منعها للمشاركات المحكومة فقط؛ البنوك نفسها تبقى خاصة.

| المعرّف | المتطلب                                                                        | المنشأ | الخطوة | الحالة  | الدليل                                            |
| ------ | ------------------------------------------------------------------------------ | ------ | ------ | ------- | ------------------------------------------------- |
| SH-01  | مشاركة واحدة بأنواع ثلاثة (agent، واختبار، وتمرين) وسياسة واحدة                | DEC-39 | M30.1  | done    | `tests/integration/sharing-owner.test.ts`         |
| SH-02  | السياسة تجيب الأسئلة الستة، وقواعد كل نوع في العقد                             | DEC-39 | M30.1  | done    | `tests/unit/web/sharing-policy-sentences.test.ts` |
| SH-03  | `exam-rules` مالك واحد للتوقيت والتصحيح والخلط، للمذاكرة والمشاركة             | DEC-39 | M30.1  | done    | `tests/integration/take-exam.test.ts`             |
| SH-04  | بوابة نقية واحدة تطبّق السياسة على كل نقل (REST وMCP والرابط)                   | DEC-39 | M30.2  | done    | `tests/integration/channels-mcp.test.ts`          |
| SH-05  | سجل لا يُمحى لكل مشاركة، بنسخة السياسة في كل سطر                                | DEC-39 | M30.2  | done    | `tests/integration/sharing-owner.test.ts`         |
| SH-06  | الحجز: نطاق الاختبار لا يخرج عبر الـagent حتى أرشفته، ويمكن إلغاؤه             | DEC-39 | M30.2  | done    | `tests/integration/sharing-owner.test.ts`         |
| SH-07  | تحذير الانكشاف قبل النشر                                                       | DEC-39 | M30.2  | done    | `tests/integration/sharing-owner.test.ts`         |
| SH-08  | الإيقاف والإنهاء وتجديد السر فورية؛ تغيير السياسة نسخة للمحاولات الجديدة       | DEC-39 | M30.3  | done    | `tests/integration/sharing-governance.test.ts`    |
| SH-09  | القوالب: اختبار رسمي، وتمرين مفتوح، وسؤال يومي، وAPI/MCP                       | DEC-39 | M30.3  | done    | `tests/unit/web/sharing-presets.test.ts`          |
| SH-10  | نتائج الاختبار والتمرين للمالك وحده، بالاسم أو بلا اسم، ومدة حفظ               | DEC-39 | M30.3  | done    | `tests/integration/sharing-purge.test.ts`         |
| SH-11  | رابط `/t/<link>` لمن لا حساب له: البطاقة، والاسم، ورمز الدخول                  | DEC-39 | M30.4  | done    | `tests/integration/take-exam.test.ts`             |
| SH-12  | الكشف حسب السياسة؛ الاختبار يكشف الدرجة فقط بعد التسليم افتراضياً               | DEC-39 | M30.4  | done    | `tests/integration/take-exam.test.ts`             |
| SH-13  | الوضع المحلي يرفض روابط الاختبار والتمرين (`links_unavailable`)                | DEC-39 | M30.4  | done    | `tests/integration/sharing-links.test.ts`         |
| SH-14  | «المشاركات» في الواجهة تضم القنوات، وبطاقة السياسة قبل النشر                   | DEC-39 | M30.5  | done    | `tests/unit/web/sharing-policy-sentences.test.ts` |
| SH-15  | صفحة المستلم هي صفحة الامتحان نفسها بقطع `exam-ui` المشتركة                    | DEC-39 | M30.5  | done    | `tests/unit/web/xr-take-view.test.ts`             |
| SH-16  | المشاركة لا تمس مذاكرة المالك ولا إتقانه ولا تحليلاته                          | DEC-39 | M30.6  | done    | `tests/integration/take-practice.test.ts`         |
| SH-17  | واجهة الـagent `/api/channel/v1` بلا تغيير، مع `not_revealed_yet` والحد اليومي | DEC-39 | M30.6  | done    | `tests/integration/channels-agent.test.ts`        |
| SH-18  | الدليل بالعربي والإنجليزي، ودليل الربط، والتقرير                               | DEC-39 | M30.7  | partial | `docs/USER-GUIDE.md`؛ الصور قبل الواجهة الجديدة   |
