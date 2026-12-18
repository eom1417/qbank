/** Strings of the M34 import pipeline: consent, its stops, usage and its review reasons. */
export const pipelineEn = {
  'error.ai_consent_required':
    'Importing with your AI sends the file to your AI provider: agree to it first.',
  'error.ai_required':
    'On this server a file is imported only with your AI. Choose one of your AI providers, then import again.',
  'import.consent.label':
    'The file’s text and page pictures will be sent to the AI provider you connected.',
  'import.error.ai_not_ready':
    'Your AI connection is not available, so nothing was imported. Check it in AI providers, then retry.',
  'import.error.ai_failed':
    'Your AI stopped before the file was read, so nothing was imported. Check it in AI providers, then retry.',
  'import.ai.providerSaid': 'Your provider said:',
  'import.error.ai_stopped':
    'Your AI stopped partway. The file’s questions are kept, and what needed it waits in review. Retry to finish it.',
  'import.error.no_quota':
    'Your AI subscription stayed at its limit for more than 7 days, so the import stopped. Retry it once the subscription renews.',
  'import.cancelPaused': 'Cancel this import',
  'import.paused':
    'Your AI subscription reached its limit. The import goes on by itself from where it stopped at',
  'import.usage.title': 'AI use',
  'import.usage.lesson': 'Step',
  'import.usage.calls': 'Calls',
  'import.usage.tokens': 'Tokens in / out',
  'import.usage.estimated': 'estimated',
  'import.usage.review': 'Questions sent to review',
  'review.reason.single_option': 'Only one option was printed',
  'review.reason.none_of_options': 'The file says none of the options is right',
  'review.reason.key_doubt': 'The printed key itself is doubtful',
  'review.reason.answer_conflict': 'The file’s answer signs disagree',
  'review.reason.mark_unclear': 'The marked option could not be read',
  'review.reason.picture_unreadable': 'A picture of the question’s words could not be read',
  'review.reason.single_signal': 'The answer rests on one signal only and needs confirming',
  'review.reason.picture_place_unsure':
    'Where a picture belongs is not certain; it is hidden until the reveal',
  'review.reason.malformed_options':
    "The options can't be shown as they are: the book's explanation or an answer line is in them, or a table lost its headers",
  'review.reason.unread_question_text':
    'Text shaped like a question after this one was not read; a question may be missing',
  'import.step.map': 'Mapping the book',
  'import.step.inspect': 'Inspecting the file',
  'import.step.read': 'Reading the text',
  'import.step.roles': 'Finding the roles',
  'import.step.link': 'Linking the questions',
  'import.step.check': 'Self-check',
  'import.step.assist': 'AI assistance',
  'import.step.save': 'Saving',
  'import.step.improve': 'Organizing and improving',
  'import.step.verify': 'Verifying answers',
  'import.step.topic_review': 'Topic reviews',
  'import.step.explain_options': 'Option notes',
  'import.step.update_notes': 'Update notes',
  'import.step.classify': 'Classifying and tagging',
  'import.step.duplicates': 'Similar questions',
  'review.reason.detection_doubt': 'Detection is not sure of this question; check its parts',
  'import.report.detectionIssues': 'Capture issues to review',
  'import.report.lines': 'lines',
  'import.check.number': 'Question number needs review',
  'import.check.stem': 'Question text needs review',
  'import.check.option_sequence': 'Option labels need review',
  'import.check.option_holds_other': 'An option may include unrelated text',
  'import.check.answer_in_options': 'The answer names an unavailable option',
  'import.check.explanation_holds_question': 'The explanation may contain another question',
  'import.check.parts_in_order': 'Question parts are out of order',
  'import.check.picture_place': 'Picture placement needs review',
  'import.check.case_link': 'The shared case needs review',
  'import.check.coverage': 'Some source lines need review',
  'import.check.numbering': 'The numbering has a gap',
  'import.check.key_use': 'Answer key matching needs review',
  'import.check.incomplete_read': 'A page or picture was not fully read',
  'import.check.answer_unowned': 'A printed answer whose question was not found',
  'import.check.list_into_question': 'Part of the explanation may be in the question text',
};
