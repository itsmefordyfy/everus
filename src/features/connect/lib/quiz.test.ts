import { describe, expect, test } from '@jest/globals';

import { QUIZZES } from '../content/quizzes';
import { encodeQuiz, parseQuiz, quizScore } from './quiz';

describe('content', () => {
  test('five quizzes of ten questions, four options each, unique ids', () => {
    expect(QUIZZES).toHaveLength(5);
    expect(new Set(QUIZZES.map((quiz) => quiz.id)).size).toBe(5);
    for (const quiz of QUIZZES) {
      expect(quiz.questions).toHaveLength(10);
      for (const question of quiz.questions) expect(question.options).toHaveLength(4);
    }
  });
});

describe('parseQuiz', () => {
  test('round-trips a complete answer', () => {
    const value = { me: [0, 1, 2, 3, 0, 1, 2, 3, 0, 1], guess: [3, 2, 1, 0, 3, 2, 1, 0, 3, 2] };
    expect(parseQuiz(encodeQuiz(value), 10)).toEqual(value);
  });

  test('refuses broken, short or out-of-range answers', () => {
    expect(parseQuiz(null, 10)).toBeNull();
    expect(parseQuiz('not json', 10)).toBeNull();
    expect(parseQuiz(JSON.stringify({ me: [0], guess: [0] }), 10)).toBeNull();
    expect(parseQuiz(JSON.stringify({ me: Array(10).fill(4), guess: Array(10).fill(0) }), 10)).toBeNull();
    expect(parseQuiz(JSON.stringify({ me: Array(10).fill(0.5), guess: Array(10).fill(0) }), 10)).toBeNull();
  });
});

describe('quizScore', () => {
  test('scores my guesses against their answers, and theirs against mine', () => {
    const mine = { me: [0, 0, 0, 0], guess: [1, 1, 2, 2] };
    const leo = { me: [1, 1, 1, 1], guess: [0, 3, 0, 3] };
    const score = quizScore(mine, leo);
    expect(score.total).toBe(4);
    expect(score.iKnow).toBe(2);
    expect(score.partnerKnows).toBe(2);
    expect(score.items[0]).toEqual({ index: 0, myAnswer: 0, partnerAnswer: 1, myGuess: 1, partnerGuess: 0, iWasRight: true, partnerWasRight: true });
    expect(score.items[3]).toMatchObject({ iWasRight: false, partnerWasRight: false });
  });
});
