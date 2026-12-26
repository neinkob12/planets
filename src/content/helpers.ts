import type { HelperId, UncleId } from '../engine/types.ts';

export interface Helper {
  name: string; uncle: UncleId; color: string; cost: number;
  /** What he does for you, in one sentence. */
  skill: string;
  /** What he says when hired. */
  line: string;
}
/** Two helpers per uncle, invented characters. Hire them at their uncle's planet. */
export const HELPERS: Record<HelperId, Helper> = {
  fizz: { name: 'Fizz', uncle: 'micke', color: '#ff7088', cost: 160, skill: 'Guards. Puts 3 more defense cannons on each of your planets, for free. They shoot at attackers and make landings harder.', line: 'Nobody gets past me. Not even the milkman.' },
  shake: { name: 'Shake', uncle: 'micke', color: '#ffd0a0', cost: 200, skill: 'Milk. Each of your planets gets 40 more colonists at once. More colonists pay more taxes.', line: 'Drink up! It makes you big and strong and plentiful.' },
  scoop: { name: 'Scoop', uncle: 'stefan', color: '#d9a8ff', cost: 90, skill: 'Reporter. From next turn on you see everything for 3 turns: all ships, and how strong each planet is.', line: 'I know everything. I just need three turns to write it down.' },
  inky: { name: 'Inky', uncle: 'stefan', color: '#8fa8ff', cost: 120, skill: 'Taxes. For 3 turns you earn twice as many credits from your planets.', line: 'Fresh from the press! Everybody owes you money.' },
  patch: { name: 'Patch', uncle: 'florian', color: '#4fe8c4', cost: 110, skill: 'Workshop. All your ships are repaired and get a full tank at once, wherever they are.', line: 'Good as new! The leftover screws are a gift.' },
  hook: { name: 'Hook', uncle: 'florian', color: '#ffe04a', cost: 130, skill: 'Sneaky. Takes half of the metal, at most 80 tons of each kind, from the rival planet that has the most, and brings it to your main planet.', line: 'It is not stealing if I say ahoi first.' },
};
export const HELPER_IDS = Object.keys(HELPERS) as HelperId[];
