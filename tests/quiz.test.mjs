import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mastery, parseGrades, parseQuiz } from '../lib/quiz.ts';

test('quiz and grades from the AI are kept within limits', () => {
  const quiz = parseQuiz('[{"question":"Q","marks":99,"model_answer":"A"},{"question":"no answer"}]', 3);
  assert.deepEqual(quiz, [{ question: 'Q', marks: 20, model_answer: 'A' }]);
  assert.deepEqual(parseGrades('[{"score":12,"feedback":"ok"},{"score":-1}]', [10, 5]),
    [{ score: 10, feedback: 'ok' }, { score: 0, feedback: '' }]);
  assert.throws(() => parseGrades('[{"score":1}]', [5, 5]));
  assert.throws(() => parseGrades('[{"score":"full"}]', [5]));
});

test('weakest topics come first and only recent answers count', () => {
  const row = (topic, score, marks = 10) => ({ topic, score, marks });
  const out = mastery([row('Joins', 9), row('Keys', 2), row('keys', 4), row('Joins', 1), row('New', null)], 1);
  assert.deepEqual(out, [{ name: 'Keys', percent: 20, answers: 1 }, { name: 'Joins', percent: 90, answers: 1 }]);
});
