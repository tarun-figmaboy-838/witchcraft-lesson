/**
 * Willa's workshop lesson: chapter names, button labels and every line she says, by id. The
 * choreography that uses them is in lessonSteps.ts (one entry per storyboard state). Each line is
 * voiced (src/content/voice.ts → public/assets/audio/vo/<id>.m4a, Kokoro "af_heart", Willa's game
 * voice); fractions are written "3/8" so they show stacked and are spoken "three eighths".
 * Change words here, then rebuild the clips: `node design/audio/build-voice.mjs ls-` and
 * `node design/audio/voice-timing.mjs ls-`.
 */

export const LESSON_LABELS = {
  learn: 'Let’s learn',
  next: 'Next',
  fill: 'Fill',
  mix: 'Mix',
  remove: 'Remove',
  check: 'Check',
  collect: 'Collect',
  open: 'Open Potion Café',
  skip: 'Skip lesson',
  replay: 'Hear it again',
  like: 'Like',
  unlike: 'Unlike',
  swipeHelp: 'Swipe right or press the right arrow for like. Swipe left or press the left arrow for unlike.',
} as const;

/**
 * The lesson's key words: they stand out in Willa's narration (as marked words, like the café's
 * "too much"), so the idea being taught is easy to spot. Single words and two-word phrases,
 * case-blind ("like" alone is an ordinary word; "like fractions" is the idea).
 */
export const LESSON_TERMS = {
  words: ['numerator', 'numerators', 'denominator', 'denominators', 'equivalent', 'simplify', 'hcf', 'whole'],
  pairs: [
    ['like', 'fractions'],
    ['unlike', 'fractions'],
    ['like', 'fraction'],
    ['unlike', 'fraction'],
    ['lowest', 'terms'],
    ['common', 'factor'],
    ['common', 'factors'],
    ['same', 'denominator'],
  ],
} as const;

/** Every line Willa says in the workshop, by id. */
export const LESSON_LINES = {
  // Neutral guidance (shared)
  'ls-inc': 'Type a number in each box, then check.',
  'ls-zero': 'The bottom number can’t be zero. It counts the equal parts.',
  'ls-eqv': 'That’s the same amount, but use the equal parts shown here.',
  'ls-pickfirst': 'Tap the jug to choose a level first.',
  'ls-countboth': 'Count the filled parts and all the equal parts.',

  // Chapter 1 — parts of a whole
  'ls-s3': 'My magic isn’t getting the potion amounts quite right! Can you help me measure them using fractions?',
  'ls-s4a': 'Fractions help us measure parts of a whole.',
  'ls-s4b': 'This jug has four equal parts.',
  'ls-s5': 'Let’s fill just one of these four equal parts.',
  'ls-s6a': 'That’s one-fourth!',
  'ls-s6b': 'The numerator, the top number, counts the filled parts.',
  'ls-s6c': 'The denominator, the bottom number, counts all the equal parts in one whole.',
  'ls-s7q': 'Your turn! What fraction of this jug is filled?',
  'ls-s7ok': '3/8! Three of the eight equal parts are filled.',
  'ls-s7n': 'Count only the filled parts.',
  'ls-s7d': 'Count all the equal parts in the whole jug.',
  'ls-s7b': 'Count the filled parts for the top number, and all the equal parts for the bottom number.',
  'ls-count': 'Let’s count together. I’ve numbered the parts for you.',

  // Chapter 2 — like and unlike fractions
  'ls-s8q': 'Look at the denominators. Are they the same or different?',
  'ls-s8ok': 'Yes, they’re the same!',
  'ls-s8no': 'Compare the bottom numbers of the two fractions.',
  'ls-s9a': 'Both denominators are eleven.',
  'ls-s9b': 'Fractions with the same denominator are called like fractions.',
  'ls-s9c': 'The parts are the same size. Only the filled amounts are different.',
  'ls-s10q': 'Do these two fractions have the same denominator?',
  'ls-s10ok': 'Right! One denominator is six and the other is twelve.',
  'ls-s10no': 'Compare the bottom numbers: six and twelve.',
  'ls-s11a': 'Fractions with different denominators are called unlike fractions.',
  'ls-s11b': 'The same numerator does not make them like.',
  'ls-s12q': 'Can you sort these pairs into like and unlike fractions?',
  'ls-s12how': 'Swipe a pair right for like, or left for unlike.',
  'ls-s12no': 'Compare the denominators, not the numerators.',
  'ls-s12x': 'Same bottom numbers means like. Different bottom numbers means unlike.',
  'ls-s12ok': 'All sorted! Like fractions share the same denominator.',

  // Chapter 3 — adding like fractions
  'ls-s13': 'Remember these like fractions? What if we added them together?',
  'ls-s14': 'Let’s combine 3/11 and 5/11.',
  'ls-s15q': 'How many elevenths do we have now?',
  'ls-s15ok': '8/11! Let’s write it as an addition.',
  'ls-s15no': 'Count the filled elevenths. Each part is still one-eleventh.',
  'ls-s16a': '3/11 + 5/11 = 8/11.',
  'ls-s16b': 'Each part is still one-eleventh.',
  'ls-s17a': 'To add like fractions, add the numerators. Keep the denominator.',
  'ls-s17b': 'The parts stay the same size.',
  'ls-s18q': 'Now use the same idea to add 2/8 and 3/8.',
  'ls-s18how': 'Tap the empty jug to show how full it will be, then check.',
  'ls-s18ok': '5/8! The parts are still eighths.',
  'ls-s18no': 'Two parts plus three parts. How many parts is that?',
  'ls-s18x': 'Two parts and three parts. Count them up from the bottom.',
  'ls-s19': 'Back to our 8/11 mixture. Let’s add 2/11 more.',
  'ls-s20a': '10/11! We can add three like fractions by adding all three numerators.',
  'ls-s20b': 'Keep the denominator eleven.',
  'ls-s21q': 'Your turn! Add all three fractions.',
  'ls-s21ok': '7/12! You added one, two and four, and kept twelve as the denominator.',
  'ls-s21n': 'Add the three top numbers.',
  'ls-s21d': 'The denominator stays twelve.',
  'ls-s21b': 'Add the three top numbers. The denominator stays twelve.',
  'ls-s21x': 'One plus two plus four on top. The bottom stays twelve.',

  // Chapter 4 — more than one whole
  'ls-s22q': 'Will these amounts fit in one whole jug?',
  'ls-s22yes': 'Let’s find out!',
  'ls-s22no': 'Good thinking! Let’s find out.',
  'ls-s23i': 'Let’s mix them and see what happens.',
  'ls-s23a': 'It doesn’t all fit! One full jug is 9/9.',
  'ls-s23b': 'With 4/9 more, that’s 13/9. That is more than one whole.',
  'ls-s24q': 'Now try 4/5 + 3/5. Tap the answer.',
  'ls-s24ok': '7/5! Five-fifths fill one jug, and two-fifths fill another.',
  'ls-s24w10': 'The parts are still fifths. Keep five as the denominator.',
  'ls-s24w1': 'That’s smaller! Adding makes more. Put four parts and three parts together.',
  'ls-s24aq': 'Bolt needs 7/8, but we have 3/8. How much more do we need?',
  'ls-s24ano': 'Count the gap from the starting level to the target.',
  'ls-s24ax': 'Count the empty parts between the potion and the gold line.',
  'ls-s24aok': '4/8 more! Let’s add it.',
  'ls-s24adone': '3/8 + 4/8 = 7/8. Just what Bolt ordered!',

  // Chapter 5 — subtracting like fractions
  'ls-s25': 'Here is our 10/11 mixture. What if we take some away?',
  'ls-s26': 'Take away 4/11 from the jug.',
  'ls-s27q': 'How many elevenths are left?',
  'ls-s27ok': '6/11 remain.',
  'ls-s27w4': 'That’s what we removed. Count what’s left in the first jug.',
  'ls-s27no': 'Count the filled parts that remain.',
  'ls-s28a': '10/11 − 4/11 = 6/11.',
  'ls-s28b': '6/11 are left. Each part is still the same size.',
  'ls-s29': 'To subtract like fractions, subtract the numerators. Keep the denominator.',
  'ls-s30q': 'Start with 7/8 and take away 4/8. How much remains?',
  'ls-s30how': 'Tap the Remaining jug to show what’s left, then check.',
  'ls-s30ok': '3/8 are left.',
  'ls-s30w4': '4/8 is what you remove. How much remains?',
  'ls-s30no': 'Start at seven parts and remove four.',
  'ls-s30x': 'Start at the top of the potion and count down four parts.',
  'ls-s31q': 'Use the same rule to subtract 3/9 from 8/9.',
  'ls-s31ok': '5/9! The denominator stays nine.',
  'ls-s31n': 'Subtract three from eight.',
  'ls-s31d': 'The equal parts are still ninths, so the denominator stays nine.',
  'ls-s31b': 'Subtract three from eight. The equal parts are still ninths.',
  'ls-s31x': 'Eight minus three on top. The bottom stays nine.',
  'ls-s31eq': 'Same amount! Now write it in ninths.',

  // Chapter 6 — how much to take away
  'ls-s32q': 'We have 10/11. We need 6/11. How much do we take away?',
  'ls-s32no': 'Count the gap between the starting level and the target.',
  'ls-s32x': 'Count the filled parts above the gold line. I’ve marked them.',
  'ls-s32w6': '6/11 is what Tutu needs. How much do we take away?',
  'ls-s32ok': '4/11! Let’s take it away.',
  'ls-s33': 'Taking away 4/11 leaves 6/11, exactly what Tutu needs!',
  'ls-s34q': 'Start with 11/12. How much should you take away to leave 5/12?',
  'ls-s34no': 'What must you subtract from eleven to get five?',
  'ls-s34w5': '5/12 is what should be left. How much do we take away?',
  'ls-s34ok': '6/12! Eleven take away six leaves five.',

  // Chapter 7 — equivalent fractions
  'ls-s35': 'This jug is 1/4 full.',
  'ls-s36': 'What if we split each part into two equal parts?',
  'ls-s37q': 'Now how much is filled?',
  'ls-s37ok': 'Two of the eight parts are filled.',
  'ls-s37eq': 'That’s the same amount! How many eighths is it?',
  'ls-s38': '1/4 and 2/8 show the same amount.',
  'ls-s39': 'What if we split each part into three equal parts?',
  'ls-s40ok': 'Three of the twelve equal parts are filled.',
  'ls-s40eq': 'Same amount! Now write it in twelfths.',
  'ls-s41a': 'These are equivalent fractions, because they show the same amount.',
  'ls-s41b': 'Multiplying the top and bottom by the same number changes the numbers, not the amount.',
  'ls-s42q': 'Tap the two fractions equivalent to 1/3.',
  'ls-s42each': 'Yes! That one is the same amount.',
  'ls-s42w36': '3/6 is one-half. Is that the same as 1/3?',
  'ls-s42w29': '2/9 is less than 1/3.',
  'ls-s42ok': '2/6 and 3/9 both equal 1/3!',

  // Chapter 8 — lowest terms
  'ls-s43': 'Can we write the same potion amount using smaller numbers?',
  'ls-s44a': 'Let’s find the factors of eight and ten.',
  'ls-s44b': 'A factor divides a number exactly, with nothing left over.',
  'ls-s45a': 'One and two are in both lists, so they are common factors.',
  'ls-s45b': 'Two is the highest common factor.',
  'ls-s46a': 'Divide the numerator and the denominator by two.',
  'ls-s46b': '8/10 becomes 4/5.',
  'ls-s46c': 'Every two parts joined into one bigger part. The amount stays the same.',
  'ls-s47': '4/5 is in lowest terms, because four and five have no common factor other than one.',
  'ls-s47b': 'Making the numbers as small as we can is called simplifying.',
  'ls-s48q': 'What is the highest common factor of six and twelve?',
  'ls-s48no': 'That’s a common factor. Is there a higher one?',
  'ls-s48ok': 'Six is the highest number that divides both.',
  'ls-s49a': 'Divide both by six.',
  'ls-s49b': '6/12 becomes 1/2.',
  'ls-s50q': 'Simplify this fraction to its lowest terms.',
  'ls-s50ok': '3/4! Nine and twelve were both divided by three.',
  'ls-s50same': 'Is there a common factor other than one?',
  'ls-s50more': 'That’s the same amount. Can you simplify it further?',
  'ls-s50no': 'Find the highest common factor of nine and twelve, and divide both by it.',
  'ls-s50x': 'The highest common factor of nine and twelve is three.',
  'ls-s51q': 'Subtract these fractions, then simplify your answer.',
  'ls-s51no1': 'Seven take away three. How many tenths are left?',
  'ls-s51ok1': '4/10! Now simplify it.',
  'ls-s51no2': 'Find the highest common factor of four and ten.',
  'ls-s51x': 'Four and ten can both be divided by two.',
  'ls-s51ok2': '4/10 is the same amount as 2/5.',
  'ls-s51aa': 'We can simplify the result of addition too!',
  'ls-s51ab': '2/8 + 4/8 = 6/8.',
  'ls-s51ac': 'Divide both by two, and 6/8 becomes 3/4.',

  // Chapter 9 — knowledge cards and opening
  'ls-s52i': 'Let’s collect my magical knowledge cards!',
  'ls-c1': 'The numerator counts filled parts; the denominator counts all equal parts in one whole.',
  'ls-c2': 'Like fractions have the same denominator. Unlike fractions have different denominators.',
  'ls-c3': 'Add the numerators and keep the same denominator.',
  'ls-c4': 'A fraction can be greater than one whole. The extra potion fills another jug.',
  'ls-c5': 'Subtract the numerators and keep the denominator. This helps us work out how much potion to remove.',
  'ls-c5b': 'And adding helps us reach a higher target.',
  'ls-c6': 'Equivalent fractions use different numbers for the same amount.',
  'ls-c7': 'To simplify, divide both numbers by their highest common factor.',
  'ls-s52end': 'You’ve learned the magic of fractions!',
  'ls-s53': 'Our customers are waiting. Let’s make their potions using the magic of fractions!',
} as const satisfies Record<string, string>;

export type LessonLineId = keyof typeof LESSON_LINES;

export const lessonLine = (id: string): string => (LESSON_LINES as Record<string, string>)[id] ?? '';
