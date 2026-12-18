/** English strings of the AI triage choice (DEC-33) and its results. */
export const triageEn = {
  'triage.usage':
    'What it uses of your subscription, roughly: 3 to 4 requests for every 8 questions (organizing them, two independent solvers, and a judge when they disagree). A topic review or notes on the options add about one request per question that gets one.',
  'triage.with':
    'Your AI organizes the file: it finds and splits the questions and links answers printed on other pages, without changing a word. Below, choose what else it improves.',
  'triage.quality': 'How thorough',
  'triage.quality.high': 'High (strongest models, uses more of your plan)',
  'triage.quality.balanced': 'Balanced (recommended)',
  'triage.quality.economy': 'Economy (lightest models)',
  'triage.quality.custom': 'Custom (choose each model)',
  'triage.role.solvers': 'Solving',
  'triage.role.first': 'First solver',
  'triage.role.second': 'Second solver',
  'triage.role.judge': 'Judge',
  'triage.role.improver': 'Organizing and improving',
  'triage.recheck': 'Check again with AI',
  'triage.recheck.lead':
    'Your AI goes through this file’s saved questions again: it organizes them and makes the improvements you choose. It does not read the book again; for that, use “Read the book again”. Answers you set yourself are never changed. To reclassify only, choose just “Classify”: your own classifications and tags stay as they are.',
  'triage.recheck.start': 'Start the check',
  'triage.fileSaid': 'The file said:',
  'triage.why': 'Why:',
  'enhance.title': 'Improve questions with AI',
  'enhance.lead':
    'Your AI does only what you switch on here, and nothing when all are off: the free reading still finds the questions, splits them and keeps every word as printed. Choose what it may do:',
  'enhance.completeOptions': 'Complete the options',
  'enhance.completeOptions.off': 'Do not add options',
  'enhance.completeOptions.to': 'Up to this many options:',
  'enhance.improveCapture': 'Improve capture with AI',
  'enhance.improveCapture.hint':
    'Only where the free reading is unsure: it sets the role of each line and links a question to its options, answer and explanation. It writes no words of its own.',
  'enhance.mapping': 'Map the document',
  'enhance.mapping.local': 'On this server only',
  'enhance.mapping.hybrid': 'On this server, the AI where unsure',
  'enhance.mapping.ai': 'The AI first, on sampled pages',
  'enhance.mapping.hint':
    'The map tells question pages from answer keys, explanations and notes, and where chapters start again. It only guides: every page is still read.',
  'enhance.ocrCorrection': 'Correct OCR spelling',
  'enhance.ocrCorrection.hint':
    'On scanned lines the OCR read poorly: fixes misread letters ("rnorphine" → "morphine"). A fix that changes a number, unit or negation is refused.',
  'enhance.readMarks': 'Read hand marks',
  'enhance.readMarks.hint':
    'Reads the answer circled or ticked by hand on the page. A mark is evidence beside the printed key, never a replacement for it.',
  'enhance.recoverSource': 'Recover the source structure',
  'enhance.recoverSource.hint':
    'Where the free reading lost the layout: the kind of each picture, and questions split across pages. It recovers what is printed and invents nothing.',
  'enhance.organize': 'Organize the questions',
  'enhance.organize.hint':
    'Separates a question whose options or answer were read into its text, and puts its parts in order. Every word stays as printed.',
  'enhance.spelling': 'Fix spelling only',
  'enhance.spelling.hint':
    'Typing and spelling mistakes only, without rewording. Numbers, units and negations are kept, and a fix that changes the answer is undone.',
  'enhance.polishText': 'Polish the wording',
  'enhance.polishText.hint':
    'Spelling, grammar and clarity. Every number, unit and negation (NOT, EXCEPT) is kept, and a rewrite that changes the answer is undone.',
  'enhance.verifyAnswers': 'Check the book’s answers',
  'enhance.verifyAnswers.hint':
    'For questions the book answers: two models answer each on their own, a stronger one settles disagreements. The book’s answer is never replaced; a disagreement is shown beside it.',
  'enhance.findAnswer': 'Suggest answers the book does not give',
  'enhance.findAnswer.hint':
    'For questions with no printed answer only: the same team proposes one. It stays a suggestion until you accept it.',
  'enhance.topicReview': 'Topic review for incomplete questions',
  'enhance.topicReview.hint':
    'For a question that is only notes, missing data, or unclear: a short review of its topic from authoritative sources found on the web, with "if it were… then…" variations.',
  'enhance.explainOptions': 'Explain every option',
  'enhance.explainOptions.hint':
    'A short note on why each option is right or wrong, for every answered question.',
  'enhance.updateNotes': 'Note outdated answers',
  'enhance.updateNotes.hint':
    'When the book’s answer follows an older guideline, a separate note says what current guidance says. The book’s answer is not changed.',
  'enhance.classify': 'Classify: subject, main category, subtopic, chapter and difficulty',
  'enhance.classify.hint':
    'Names come from your library and the book; a name you already use is reused as you left it. Your own choices are never replaced.',
  'enhance.duplicates': 'Find questions that ask the same thing',
  'enhance.duplicates.hint': 'Listed for you to compare, never merged.',
  'change.organized': 'organized by AI',
  'change.polished': 'reworded by AI',
  'change.options_added': 'options added by AI',
  'change.answer_from_text': 'answer found in the text',
  'change.answer_verified': 'answer verified by AI',
  'change.answer_suggested': 'answer suggested by AI',
  'change.answer_corrected': 'AI suggests another answer',
  'change.study_note': 'study note',
  'change.update_note': 'update note by AI',
  'change.classified': 'classified by AI',
  'note.title': 'Study note (AI)',
  'note.topicReview': 'Topic review (AI)',
  'note.keyIdea': 'Key idea',
  'note.whyAnswer': 'The answer',
  'note.options': 'The options',
  'note.ifThen': 'If it were…',
  'note.pearls': 'Remember',
  'note.sources': 'Sources',
  'note.issue': 'About this question',
  'note.unverifiedSource': '(not opened)',
  'topics.title': 'Topic cards',
  'topics.lead':
    'Questions you cannot answer as printed (only notes, missing data, unclear): read each one, think, then show its topic review.',
  'topics.empty':
    'No topic cards yet. They appear when "Topic review for incomplete questions" runs on an import or a check.',
  'topics.show': 'Show the review',
  'topics.hide': 'Hide',
  'topics.open': 'Topic cards',
} as const;
