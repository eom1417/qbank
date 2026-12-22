/** Help articles in both languages: title, body, where it leads. */
export interface Article {
  id: string;
  title: [string, string];
  body: [string, string];
  href: string;
}

const a = (id: string, title: [string, string], body: [string, string], href: string): Article => ({
  id,
  title,
  body,
  href,
});

export const ARTICLES: readonly Article[] = [
  a(
    'modes',
    ['Tutor and Exam modes', 'وضعا المعلم والاختبار'],
    [
      'Tutor shows the answer and explanation after each question. Exam shows them only after you submit the whole session.',
      'يعرض وضع المعلم الإجابة والشرح بعد كل سؤال. ويعرضهما الاختبار فقط بعد تسليم الجلسة كاملة.',
    ],
    '#/study/new',
  ),
  a(
    'timing',
    ['Timed sessions', 'الجلسات الموقتة'],
    [
      'A session can be untimed, timed per question, or timed as a whole. When time runs out, answered questions are kept.',
      'يمكن أن تكون الجلسة بلا وقت أو بوقت لكل سؤال أو بوقت كلي. عند انتهاء الوقت تُحفظ الإجابات.',
    ],
    '#/study/new',
  ),
  a(
    'highlight',
    ['Highlighting and crossing out', 'التظليل والشطب'],
    [
      'Select text to highlight it. Tap a highlight to change its colour or remove it. Cross out options you have ruled out; crossing out never answers.',
      'حدد نصًا لتظليله. اضغط على التظليل لتغيير لونه أو إزالته. اشطب الخيارات المستبعدة؛ الشطب لا يجيب أبدًا.',
    ],
    '#/lab/type',
  ),
  a(
    'import',
    ['Importing a book', 'استيراد كتاب'],
    [
      'Upload a PDF. Pages are read in order; questions that need a look are held for review instead of being guessed.',
      'ارفع ملف PDF. تُقرأ الصفحات بالترتيب، والأسئلة التي تحتاج مراجعة تُعلَّق بدل تخمينها.',
    ],
    '#/imports',
  ),
  a(
    'held',
    ['Why a question is held', 'لماذا يُعلَّق سؤال'],
    [
      'A missing answer, a missing figure, an unclear boundary or a check that disagrees holds a question until you resolve it in the editor.',
      'إجابة أو صورة مفقودة أو حدود غير واضحة أو فحص مخالف يعلّق السؤال حتى تحله في المحرر.',
    ],
    '#/imports/quality',
  ),
  a(
    'retention',
    ['Original files are kept 7 days', 'تُحفظ الملفات الأصلية 7 أيام'],
    [
      'After an import ends, its original file is kept for 7 days so you can reread pages, then deleted. Questions stay.',
      'بعد انتهاء الاستيراد يُحفظ ملفه الأصلي 7 أيام لإعادة قراءة الصفحات ثم يُحذف. تبقى الأسئلة.',
    ],
    '#/library',
  ),
  a(
    'sharing',
    ['Sharing a bank', 'مشاركة بنك'],
    [
      'Invite people by email to a bank or to chosen book years. They study it read-only with their own private flags and notes. You can revoke access at any time.',
      'ادعُ أشخاصًا بالبريد إلى بنك أو إلى سنوات كتب محددة. يدرسونه للقراءة فقط بعلاماتهم وملاحظاتهم الخاصة. يمكنك إلغاء الوصول في أي وقت.',
    ],
    '#/library/sharing',
  ),
  a(
    'ai',
    ['AI is optional', 'الذكاء الاصطناعي اختياري'],
    [
      'Nothing uses AI unless you choose a provider and turn on a capability. Each capability says what it sends. Suggestions are labelled and never applied by themselves.',
      'لا شيء يستخدم الذكاء الاصطناعي ما لم تختر مزوّدًا وتفعّل قدرة. تذكر كل قدرة ما ترسله. الاقتراحات موسومة ولا تُطبَّق تلقائيًا.',
    ],
    '#/settings?section=ai',
  ),
  a(
    'insights',
    ['Reading your insights', 'قراءة الأداء'],
    [
      'Accuracy is correct ÷ answered. Score is correct ÷ all questions. Systems with few answers are grouped as Other.',
      'الدقة = الصحيحة ÷ المُجابة. الدرجة = الصحيحة ÷ كل الأسئلة. تُجمع الأجهزة قليلة الإجابات في «أخرى».',
    ],
    '#/insights',
  ),
];
