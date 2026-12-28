/**
 * CloudClass Assessment Evaluator Engine
 * Evaluates student responses against canonical answer keys for auto-gradable archetypes
 * and computes cryptographic seals upon submission.
 */

import crypto from 'node:crypto';

export interface EvaluationResult {
  autoGradedMarks: number | null;
  isFullyAutoGraded: boolean;
  evaluationNote: string;
}

/**
 * Normalizes string for text comparison
 */
function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:!?]+$/, '');
}

/**
 * Evaluates an individual question answer
 */
export function evaluateQuestionAnswer(
  questionType: string,
  marks: number,
  negativeMarks: number,
  answerKeyJson: string | null,
  studentAnswerJson: string | null
): EvaluationResult {
  if (!studentAnswerJson || studentAnswerJson.trim() === '') {
    return {
      autoGradedMarks: 0,
      isFullyAutoGraded: true,
      evaluationNote: 'Unanswered question.',
    };
  }

  let answerKey: any = null;
  let studentAnswer: any = null;

  try {
    answerKey = answerKeyJson ? JSON.parse(answerKeyJson) : null;
  } catch {
    answerKey = answerKeyJson;
  }

  try {
    studentAnswer = studentAnswerJson ? JSON.parse(studentAnswerJson) : null;
  } catch {
    studentAnswer = studentAnswerJson;
  }

  switch (questionType) {
    case 'mcq_single': {
      const correctId = answerKey?.correctOptionId;
      const chosenId = typeof studentAnswer === 'object' ? studentAnswer?.selectedOptionId : studentAnswer;
      if (correctId && chosenId && correctId.toLowerCase() === chosenId.toLowerCase()) {
        return { autoGradedMarks: marks, isFullyAutoGraded: true, evaluationNote: 'Correct option selected.' };
      }
      const penalty = negativeMarks > 0 ? -Math.abs(negativeMarks) : 0;
      return { autoGradedMarks: penalty, isFullyAutoGraded: true, evaluationNote: 'Incorrect option selected.' };
    }

    case 'mcq_multiple': {
      const correctIds = (answerKey?.correctOptionIds || []).map((id: string) => id.toLowerCase()).sort();
      const chosenIds = (
        Array.isArray(studentAnswer)
          ? studentAnswer
          : studentAnswer?.selectedOptionIds || []
      ).map((id: string) => id.toLowerCase()).sort();

      const isExactMatch =
        correctIds.length === chosenIds.length &&
        correctIds.every((id: string, idx: number) => id === chosenIds[idx]);

      if (isExactMatch) {
        return { autoGradedMarks: marks, isFullyAutoGraded: true, evaluationNote: 'All correct options chosen.' };
      }

      // Check partial credit: correct chosen minus incorrect chosen
      let correctPicks = 0;
      let wrongPicks = 0;
      for (const id of chosenIds) {
        if (correctIds.includes(id)) correctPicks++;
        else wrongPicks++;
      }

      if (correctPicks > 0 && wrongPicks === 0) {
        const partialMarks = Number(((correctPicks / correctIds.length) * marks).toFixed(2));
        return { autoGradedMarks: partialMarks, isFullyAutoGraded: true, evaluationNote: 'Partial credit awarded.' };
      }

      const penalty = negativeMarks > 0 ? -Math.abs(negativeMarks) : 0;
      return { autoGradedMarks: penalty, isFullyAutoGraded: true, evaluationNote: 'Incorrect combination selected.' };
    }

    case 'true_false': {
      const correctId = String(answerKey?.correctOptionId || answerKey?.correctAnswer || '').toLowerCase();
      const chosenId = String(
        typeof studentAnswer === 'object' ? studentAnswer?.selectedOptionId || studentAnswer?.answer : studentAnswer
      ).toLowerCase();
      if (correctId === chosenId) {
        return { autoGradedMarks: marks, isFullyAutoGraded: true, evaluationNote: 'Correct answer.' };
      }
      return { autoGradedMarks: 0, isFullyAutoGraded: true, evaluationNote: 'Incorrect answer.' };
    }

    case 'fill_blank':
    case 'one_word': {
      const accepted: string[] = (
        answerKey?.acceptedAnswers || [answerKey?.exactMatch || answerKey?.canonicalAnswer || '']
      ).map((a: string) => normalizeText(String(a)));

      const studentVal = normalizeText(
        typeof studentAnswer === 'object' ? studentAnswer?.text || '' : String(studentAnswer || '')
      );

      if (accepted.some((ans) => ans === studentVal)) {
        return { autoGradedMarks: marks, isFullyAutoGraded: true, evaluationNote: 'Exact match.' };
      }
      return { autoGradedMarks: 0, isFullyAutoGraded: true, evaluationNote: 'Answer does not match key.' };
    }

    case 'match_following': {
      const correctPairs: Record<string, string> = answerKey?.pairs || {};
      const studentPairs: Record<string, string> =
        typeof studentAnswer === 'object' ? studentAnswer?.pairs || studentAnswer : {};

      const totalPairs = Object.keys(correctPairs).length;
      if (totalPairs === 0) {
        return { autoGradedMarks: 0, isFullyAutoGraded: true, evaluationNote: 'No key defined.' };
      }

      let matches = 0;
      for (const [key, expectedVal] of Object.entries(correctPairs)) {
        if (studentPairs[key] && normalizeText(studentPairs[key]) === normalizeText(String(expectedVal))) {
          matches++;
        }
      }

      const awarded = Number(((matches / totalPairs) * marks).toFixed(2));
      return {
        autoGradedMarks: awarded,
        isFullyAutoGraded: true,
        evaluationNote: `${matches} of ${totalPairs} pairs correctly matched.`,
      };
    }

    case 'assertion_reason': {
      const correctId = String(answerKey?.correctOptionId || '').toLowerCase();
      const chosenId = String(
        typeof studentAnswer === 'object' ? studentAnswer?.selectedOptionId : studentAnswer
      ).toLowerCase();
      if (correctId === chosenId) {
        return { autoGradedMarks: marks, isFullyAutoGraded: true, evaluationNote: 'Correct reasoning selected.' };
      }
      return { autoGradedMarks: 0, isFullyAutoGraded: true, evaluationNote: 'Incorrect reasoning.' };
    }

    case 'numerical': {
      const correctVal = parseFloat(answerKey?.correctValue ?? answerKey?.value);
      const tolerance = parseFloat(answerKey?.marginOfError ?? 0);
      const studentVal = parseFloat(
        typeof studentAnswer === 'object' ? studentAnswer?.value : studentAnswer
      );

      if (!isNaN(correctVal) && !isNaN(studentVal)) {
        if (Math.abs(studentVal - correctVal) <= Math.abs(tolerance)) {
          return { autoGradedMarks: marks, isFullyAutoGraded: true, evaluationNote: 'Value within tolerance.' };
        }
      }
      return { autoGradedMarks: 0, isFullyAutoGraded: true, evaluationNote: 'Numerical value outside allowed range.' };
    }

    // Subjective types: require instructor evaluation
    case 'short_answer':
    case 'long_answer':
    case 'descriptive_essay':
    case 'code_editor':
    default:
      return {
        autoGradedMarks: null,
        isFullyAutoGraded: false,
        evaluationNote: 'Subjective question: Requires instructor evaluation with marking rubric.',
      };
  }
}

/**
 * Computes a SHA-256 cryptographic seal receipt for an assessment attempt
 */
export function generateAttemptSeal(
  attemptId: string,
  assignmentId: string,
  studentId: string,
  submittedAt: string,
  answersCount: number
): string {
  const payload = `CLOUDCLASS:SEAL:${attemptId}:${assignmentId}:${studentId}:${submittedAt}:ANSWERS_${answersCount}`;
  return 'ccp_seal_' + crypto.createHash('sha256').update(payload).digest('hex');
}

