import type { triageEn } from './catalog-triage-en.js';

/** Arabic strings of the AI triage choice; the same keys as catalog-triage-en.ts. */
export const triageAr: Record<keyof typeof triageEn, string> = {
  'triage.usage':
    'ما يستهلكه من اشتراكك تقريباً: 3 إلى 4 طلبات لكل 8 أسئلة (تنظيمها، وحلّان مستقلان، وحَكَم عند الخلاف). ملخص الموضوع أو شرح الخيارات يضيف قرابة طلب لكل سؤال يأخذه.',
  'triage.with':
    'ذكاؤك الاصطناعي ينظّم الملف: يكتشف الأسئلة ويفصلها ويربط الإجابات المطبوعة في صفحات أخرى، دون أن يغيّر كلمة. واختر تحته ما يحسّنه أيضاً.',
  'triage.quality': 'مستوى التدقيق',
  'triage.quality.high': 'عالية (أقوى النماذج، تستهلك من اشتراكك أكثر)',
  'triage.quality.balanced': 'متوازنة (موصى بها)',
  'triage.quality.economy': 'اقتصادية (أخف النماذج)',
  'triage.quality.custom': 'مخصّصة (اختر كل نموذج)',
  'triage.role.solvers': 'الحل',
  'triage.role.first': 'النموذج المُجيب الأول',
  'triage.role.second': 'النموذج المُجيب الثاني',
  'triage.role.judge': 'الحَكَم',
  'triage.role.improver': 'التنظيم والتحسين',
  'triage.recheck': 'افحص من جديد بالذكاء الاصطناعي',
  'triage.recheck.lead':
    'ذكاؤك الاصطناعي يمرّ على أسئلة هذا الملف المحفوظة من جديد: ينظّمها ويطبّق التحسينات التي تختارها. لا يقرأ الكتاب من جديد؛ لذلك استخدم «اقرأ الكتاب من جديد». الإجابات التي حددتها بنفسك لا تتغيّر أبداً. ولإعادة التصنيف فقط اختر «التصنيف» وحده: تبقى تصنيفاتك ووسومك كما هي.',
  'triage.recheck.start': 'ابدأ الفحص',
  'triage.fileSaid': 'الملف يقول:',
  'triage.why': 'السبب:',
  'enhance.title': 'تحسين الأسئلة بمساعدة AI',
  'enhance.lead':
    'لا يفعل ذكاؤك الاصطناعي إلا ما تفعّله هنا، ولا شيء إذا أطفأتها كلها: القراءة المجانية تكتشف الأسئلة وتفصلها وتبقي كل كلمة كما طُبعت. اختر ما يحق له فعله:',
  'enhance.completeOptions': 'إكمال الخيارات',
  'enhance.completeOptions.off': 'لا تضف خيارات',
  'enhance.completeOptions.to': 'حتى هذا العدد من الخيارات:',
  'enhance.improveCapture': 'تحسين الالتقاط بالذكاء الاصطناعي',
  'enhance.improveCapture.hint':
    'للمواضع التي لم تفهمها القراءة المجانية فقط: يحدد أدوار الأسطر ويربط السؤال بخياراته وإجابته وشرحه. لا يكتب كلمة من عنده.',
  'enhance.mapping': 'رسم خريطة المستند',
  'enhance.mapping.local': 'على هذا الخادم فقط',
  'enhance.mapping.hybrid': 'على هذا الخادم، وAI حيث الشك',
  'enhance.mapping.ai': 'AI أولاً على صفحات مختارة',
  'enhance.mapping.hint':
    'تميّز الخريطة صفحات الأسئلة عن مفاتيح الإجابات والشروح والملاحظات، ومواضع بدء الترقيم من جديد. هي إرشاد فقط: كل صفحة تُقرأ مع ذلك.',
  'enhance.ocrCorrection': 'تصحيح إملاء OCR',
  'enhance.ocrCorrection.hint':
    'في الأسطر الممسوحة التي قرأها OCR بضعف: يصحح الحروف المقروءة خطأً ("rnorphine" ← "morphine"). أي تصحيح يغيّر رقماً أو وحدة أو نفياً يُرفض.',
  'enhance.readMarks': 'قراءة علامات اليد',
  'enhance.readMarks.hint':
    'يقرأ الإجابة المحاطة أو المؤشَّر عليها باليد في الصفحة. العلامة دليل بجانب المفتاح المطبوع ولا تحل محله.',
  'enhance.recoverSource': 'استعادة بنية المصدر',
  'enhance.recoverSource.hint':
    'حيث فقدت القراءة المجانية التخطيط: نوع كل صورة، والأسئلة الموزعة على أكثر من صفحة. يستعيد المطبوع ولا يخترع شيئاً.',
  'enhance.organize': 'تنظيم الأسئلة',
  'enhance.organize.hint':
    'يفصل السؤال الذي قُرئت خياراته أو إجابته داخل نصه، ويرتب أجزاءه. تبقى كل كلمة كما طُبعت.',
  'enhance.spelling': 'تصحيح الإملاء فقط',
  'enhance.spelling.hint':
    'أخطاء الكتابة والإملاء فقط دون إعادة صياغة. الأرقام والوحدات وكلمات النفي تبقى، وأي تصحيح يغيّر الإجابة يُلغى.',
  'enhance.polishText': 'تحسين الصياغة',
  'enhance.polishText.hint':
    'الإملاء والقواعد والوضوح. كل رقم ووحدة وكلمة نفي (NOT وEXCEPT) تبقى، وأي صياغة تغيّر الإجابة تُلغى.',
  'enhance.verifyAnswers': 'التحقق من إجابات الكتاب',
  'enhance.verifyAnswers.hint':
    'للأسئلة التي يجيب عنها الكتاب: نموذجان يحلّان كل سؤال كلٌّ وحده، ونموذج أقوى يحسم الخلاف. لا تُستبدل إجابة الكتاب أبداً؛ يُعرض الخلاف بجانبها.',
  'enhance.findAnswer': 'اقتراح إجابات لا يذكرها الكتاب',
  'enhance.findAnswer.hint':
    'للأسئلة التي لا يطبع الكتاب إجابتها فقط: يقترح الفريق نفسه إجابة، وتبقى اقتراحاً حتى تقبلها.',
  'enhance.topicReview': 'ملخص الموضوع للأسئلة الناقصة',
  'enhance.topicReview.hint':
    'للسؤال المكتوب كرؤوس أقلام أو الناقص أو الغامض: مراجعة قصيرة لموضوعه من مصادر موثوقة يبحث عنها في الإنترنت، مع «لو كان… فالإجابة…».',
  'enhance.explainOptions': 'شرح كل خيار',
  'enhance.explainOptions.hint': 'ملاحظة قصيرة: لماذا كل خيار صحيح أو خطأ، لكل سؤال له إجابة.',
  'enhance.updateNotes': 'تنبيه الإجابات القديمة',
  'enhance.updateNotes.hint':
    'إذا كان إجابة الكتاب يتبع إرشاداً أقدم، تُكتب ملاحظة منفصلة بما يقوله الإرشاد الحالي. إجابة الكتاب لا يتغيّر.',
  'enhance.classify': 'التصنيف: المادة والتصنيف الرئيسي والموضوع الفرعي والفصل والصعوبة',
  'enhance.classify.hint':
    'الأسماء من مكتبتك ومن الكتاب؛ والاسم الذي تستخدمه يُعاد استخدامه كما تركته. اختياراتك أنت لا تُستبدل أبداً.',
  'enhance.duplicates': 'كشف الأسئلة المتشابهة في المعنى',
  'enhance.duplicates.hint': 'تُعرض لك للمقارنة، ولا تُدمج أبداً.',
  'change.organized': 'نظّمه AI',
  'change.polished': 'أعاد AI صياغته',
  'change.options_added': 'أضاف AI خيارات',
  'change.answer_from_text': 'الإجابة من نص الملف',
  'change.answer_verified': 'تحقّق AI من الإجابة',
  'change.answer_suggested': 'إجابة مقترحة من AI',
  'change.answer_corrected': 'يقترح AI إجابة أخرى',
  'change.study_note': 'ملخص مذاكرة',
  'change.update_note': 'تنبيه تحديث من AI',
  'change.classified': 'صنّفه AI',
  'note.title': 'ملخص مذاكرة (AI)',
  'note.topicReview': 'ملخص الموضوع (AI)',
  'note.keyIdea': 'الفكرة الأساسية',
  'note.whyAnswer': 'الإجابة',
  'note.options': 'الخيارات',
  'note.ifThen': 'لو كان…',
  'note.pearls': 'للحفظ',
  'note.sources': 'المصادر',
  'note.issue': 'عن هذا السؤال',
  'note.unverifiedSource': '(لم تُفتح)',
  'topics.title': 'بطاقات المواضيع',
  'topics.lead':
    'أسئلة لا تُجاب كما طُبعت (رؤوس أقلام، بيانات ناقصة، غموض): اقرأ كل واحدة وفكّر، ثم اكشف ملخص موضوعها.',
  'topics.empty': 'لا بطاقات بعد. تظهر حين يعمل «ملخص الموضوع للأسئلة الناقصة» في استيراد أو فحص.',
  'topics.show': 'اكشف الملخص',
  'topics.hide': 'أخفِ',
  'topics.open': 'بطاقات المواضيع',
};
