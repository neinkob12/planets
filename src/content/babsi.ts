import type { CastId, UncleId } from '../engine/types.ts';
import { BIGP } from './bigp.ts';
import { UNCLES } from './uncles.ts';

/** The strongest force in the galaxy. Loves everybody, and nobody can stop her. */
export const BABSI = {
  name: 'Dr. Babsi', title: 'Chief Physician of the Universe', ship: 'The Loving Hand', color: '#7dfc7a',
  greetings: [
    'Sweetheart, you look pale. Sit down. That was not a question.',
    'I only want the best for you. Hold still.',
    'My potions can heal anything. My patience is another matter.',
    'I love every single one of you. That is why nobody leaves without a check-up.',
    'Have you eaten today? I can see your whole empire on my scanner, so think before you answer.',
  ],
  warning: 'I hear you are all playing war, and nobody is wearing a scarf. I am packing my potions. See you in two turns, my darlings.',
  arrival: 'Here I am, sweethearts! Whoever has the biggest empire works too much, so I will visit there first. This will not hurt. Much.',
  visitLines: [
    'House call at {planet}! {amount} colonists are now in bed with hot tea. Doctor\'s orders, darling.',
    'Look at the dark circles around {planet}! I sent {amount} colonists home to sleep. You will thank me later.',
    'I found {planet} completely overworked. {amount} colonists are on sick leave, and I switched off some of those noisy cannons.',
    'No scarf, no vegetables, no visit in weeks? {planet} gets bed rest for {amount} colonists. I love you. Lie down.',
  ],
  soupLines: [
    'You poor thing, you are far too thin! I left a healing potion at {planet}: {amount} new colonists, and your ships are as good as new.',
    'Do not tell the others, but you are my favorite today. One potion for {planet}, {amount} healthy colonists. Eat something!',
    'Everybody is so mean to you. Here, a potion for {planet}. That makes {amount} fresh colonists, and I repaired your ships as well.',
  ],
  dinner: 'You are coming to dinner? Oh, how lovely! Then I will leave you alone for a while and check on somebody else.',
  defeat: 'Fine, fine, you are all healthy enough to argue with your doctor. I am proud of you. I am going home, but wear a scarf!',
  reward: 'You stood up to me, and that takes courage. Here is my strongest potion: your colonists are bursting with health, your ships are like new, and I slipped you {amount} credits. Do not spend it all on lasers.',
};
/** Everybody who can pop up with a portrait. */
export const CAST: Record<CastId, { name: string; title: string; color: string }> = { ...UNCLES, babsi: BABSI, bigp: BIGP };
export const isUncle = (id: CastId): id is UncleId => id !== 'babsi' && id !== 'bigp';
