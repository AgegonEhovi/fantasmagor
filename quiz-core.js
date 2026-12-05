(function (root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.QuizCore = core;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const types = ['T', 'U', 'A', 'X'];
  function initialState() {
    return { screen: 'start', question: 0, score: { T: 0, U: 0, A: 0, X: 0 }, pick1: null, pick2: null, invoice: null, result: null, appealed: false, locked: false };
  }
  function outcomeId(score) {
    if (types.some(type => !Number.isInteger(score[type]) || score[type] < 0)) throw new TypeError('Invalid score');
    const maximum = Math.max(...types.map(type => score[type]));
    if (score.U === score.X && score.U === maximum) return 2;
    if (maximum === 2) return 6;
    const leader = ['U', 'X', 'A', 'T'].find(type => score[type] === maximum);
    return { U: 1, X: 3, A: 4, T: 5 }[leader];
  }
  function shuffleCharacters(characters, previousIds = [], random = Math.random) {
    const copy = characters.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.length > 1 && copy.every((entry, i) => entry.id === previousIds[i])) copy.push(copy.shift());
    return copy;
  }
  function invoiceNumber(pick1, pick2, random = Math.random) {
    if (![pick1, pick2].every(id => Number.isInteger(id) && id >= 1 && id <= 9)) throw new RangeError('Invalid character');
    return `Накладная № ФМ-${pick1}${pick2}-${100 + Math.floor(random() * 900)}`;
  }
  return { initialState, outcomeId, shuffleCharacters, invoiceNumber };
});
