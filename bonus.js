/**
 * @param {string[]} strs
 * @return {string}
 */
function longestCommonPrefix(strs) {
  if (strs.length === 0) return '';

  const first = strs[0];
  let length = first.length;

  for (let i = 1; i < strs.length && length > 0; i++) {
    const word = strs[i];
    let common = 0;
    while (common < length && common < word.length && first[common] === word[common]) {
      common++;
    }
    length = common;
  }

  return first.slice(0, length);
}
