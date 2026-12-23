// What the cards mean, in order, and how three of them make a reading.
// Each line: name, element, its theme and advice, then the same upside down.
export const CARDS = [
  ['the fool', 'air', 'a fresh start', 'Take the step before you feel ready. You will learn the rest on the way.', 'a leap put off', 'Something is holding you at the edge. Find out if it is good sense or just nerves.'],
  ['the magician', 'air', 'making things happen', 'Everything you need is already on the table. Pick one thing and use it.', 'scattered talent', 'You have the tools but too many plans. Finish one before you start another.'],
  ['the high priestess', 'water', 'quiet knowing', 'You already sense the answer. Give it some silence and it will speak up.', 'an ignored hunch', 'You have been asking everyone but yourself. Your first feeling deserves another look.'],
  ['the empress', 'earth', 'things growing', 'Something is doing well because it was looked after. Keep feeding it, and enjoy it.', 'care run dry', 'You have been giving more than you get back. Look after yourself first for a while.'],
  ['the emperor', 'fire', 'solid ground', 'A little structure helps here. Set the rule, make the schedule, and hold to it.', 'a grip too tight', 'Control is costing more than it saves. Loosen one thing and see if it really falls.'],
  ['the hierophant', 'earth', 'learned wisdom', 'Someone has walked this road before. Ask them, or trust the way that has worked.', 'your own rules', 'The usual way may not fit you. You are allowed to do it differently.'],
  ['the lovers', 'air', 'a choice of the heart', 'Choose what matches the person you want to be, and choose it fully.', 'mixed feelings', 'Two parts of you want different things. Say both out loud before you decide.'],
  ['the chariot', 'water', 'momentum', 'You are pulled two ways and moving anyway. Keep your eyes on the road.', 'spinning wheels', 'Pushing harder is not working. Stop, pick a direction, then go.'],
  ['strength', 'fire', 'gentle courage', 'Patience will do more than force. Stay kind and stay put.', 'shaken confidence', 'You are stronger than you feel today. Be as patient with yourself as with others.'],
  ['the hermit', 'earth', 'time alone', 'Step back from the noise. What you are looking for is easier to see from a distance.', 'too much solitude', 'You have thought about it long enough on your own. Let someone in.'],
  ['wheel of fortune', 'fire', 'a turn of luck', 'Things are moving without your help. Be ready to catch the good part.', 'a stuck pattern', 'This has come around before. Change one small thing and it can end differently.'],
  ['justice', 'air', 'an honest account', 'Look at the facts, including the ones about you. A fair answer is close.', 'something unbalanced', 'Something here is not fair, and you know which part. Start by naming it.'],
  ['the hanged man', 'water', 'a useful pause', 'Waiting is not wasted time. Look at it upside down and it may make sense.', 'waiting too long', 'The pause has done its work. Let go of what you were holding out for, and move.'],
  ['death', 'water', 'an ending that makes room', 'It means change, not harm. Something is finished, and clearing it away leaves space.', 'an ending resisted', 'You are keeping something going that is already over. It is all right to put it down.'],
  ['temperance', 'fire', 'the right mix', 'A bit of each will do better than all of one. Take your time blending them.', 'too much of something', 'One part of life is crowding out the rest. Pour a little of it away.'],
  ['the devil', 'earth', 'a habit with a hold', 'The chain is looser than it looks. Notice what you keep going back to, and why.', 'getting free', 'You are closer to dropping it than you think. Do not go back to check.'],
  ['the tower', 'fire', 'a sudden shake-up', 'What falls was not built well. It is loud now, and clearer afterwards.', 'a shake-up avoided', 'You can feel the wobble. Take it apart yourself, while you can choose how.'],
  ['the star', 'air', 'hope', 'The hard part eases. Rest, refill, and let yourself want something again.', 'dimmed hope', 'It is still there behind the clouds. Look for one small good sign today.'],
  ['the moon', 'water', 'uncertain light', 'Not everything is what it seems tonight. Go slowly and do not decide in the dark.', 'fog lifting', 'A worry turns out smaller than its shadow. You can start to trust what you see.'],
  ['the sun', 'fire', 'plain joy', 'This is as good as it looks. Go outside, share it, and do not hunt for the catch.', 'joy half hidden', 'The good thing is here, but you are too busy to feel it. Give it an afternoon.'],
  ['judgement', 'fire', 'a wake-up call', 'You are being called to something bigger. Forgive the old version of you and answer.', 'harsh self-judgement', 'You are replaying an old mistake. You learned from it, so the case is closed.'],
  ['the world', 'earth', 'a circle completed', 'You have finished something real. Celebrate it before you begin the next one.', 'one last step', 'You are nearly done. Find the loose end and tie it.'],
].map(([name, element, theme, says, flipped, warns]) => ({ name, element, theme, says, flipped, warns }));

export const PLACES = ['past', 'present', 'future'];

// A fair shuffle. Each card also has an even chance of being upside down.
export function shuffle(random = Math.random) {
  const deck = CARDS.map((_, number) => ({ number, reversed: random() < 0.5 }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const themeOf = ({ number, reversed }) => CARDS[number][reversed ? 'flipped' : 'theme'];
export const adviceOf = ({ number, reversed }) => CARDS[number][reversed ? 'warns' : 'says'];

const PULL = {
  fire: 'fire, so act while you have the energy',
  water: 'water, so trust how it feels',
  air: 'air, so talk it through',
  earth: 'earth, so keep it practical and take your time',
};

export function together(drawn) {
  const [past, present, future] = drawn.map(themeOf);
  const counts = {};
  for (const { number } of drawn) counts[CARDS[number].element] = (counts[CARDS[number].element] || 0) + 1;
  const [element, most] = Object.entries(counts).sort((one, two) => two[1] - one[1])[0];
  const pull = most > 1
    ? `${most === 3 ? 'All three' : 'Two of the three'} cards belong to ${PULL[element]}.`
    : 'No two cards share an element, so deal with the middle one first.';
  const turned = drawn.filter((card) => card.reversed);
  const way = [
    'Nothing is upside down, so the way is fairly clear.',
    turned.length === 1 && `Only ${CARDS[turned[0].number].name} is upside down, so that is the part to look at twice.`,
    'Two cards are upside down, so go gently.',
    'All three are upside down, so most of this is happening inside you.',
  ][turned.length];
  return `From ${past}, through ${present}, toward ${future}. ${pull} ${way}`;
}
