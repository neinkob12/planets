import type { SceneKind } from '../ui/scenes.ts';
/** A drawn scene, or the face of the editor in chief. */
export type Art = SceneKind | 'stefan';

/** Turns a dry report into a newspaper story. {} in head and body are the parts found by `re`. */
export interface Story { re: RegExp; rank: number; art: Art; head: string[]; body: string[] }
export const STORIES: Story[] = [
  { re: /^(.+) won the galaxy!$/, rank: 0, art: 'victory', head: ['{0} RULES THE GALAXY'], body: ['It is over. {0} owns more sky than anybody can clean. The losers were seen leaving through the kitchen. The editor in chief congratulates the winner and would like his corkscrew back.'] },
  { re: /^(.+) will win in (\d+) turns? unless somebody takes planets away!$/, rank: 1, art: 'victory', head: ['STOP {0}!'], body: ['Only {1} more to go, then {0} takes everything. Experts recommend panic, followed by an attack on any planet within reach. Our own poll shows that nobody was asked.'] },
  { re: /^(.+) lost the lead\. The race is open again\.$/, rank: 1, art: 'handshake', head: ['{0} STUMBLES'], body: ['The champagne was already cold. Now it is back in the cellar, and the race is wide open. Sources close to {0} describe the mood as quiet, with some throwing of plates.'] },
  { re: /^(.+) stood up to Dr\. Babsi!$/, rank: 0, art: 'babsi', head: ['{0} SAYS NO TO THE DOCTOR'], body: ['Nobody thought it possible. {0} argued with Dr. Babsi and is still standing. She went home with a smile, a clean syringe and a long list of people who should wear a scarf.'] },
  { re: /^Dr\. Babsi ordered bed rest on (.+)\.$/, rank: 2, art: 'babsi', head: ['{0} SENT TO BED', 'HOUSE CALL ON {0}', 'SOUP FOR {0}', 'SHE CAME, SHE SAW, SHE TOOK TEMPERATURES'], body: ['The streets of {0} are empty, the tea is hot and the cannons are switched off. A witness reports that she was very kind about it. The witness is now also in bed.', 'She came, she listened to a few hearts, she shook her head. Four in ten citizens of {0} are under blankets tonight. Complaints may be sent to nobody.', 'A large pot of soup has landed on {0}. Everybody had to finish the plate. Four in ten colonists are now asleep, and the army cannot find its boots.', 'The queue on {0} went twice around the planet. Every patient got a plaster and a kiss on the forehead. War is postponed until everybody has had a nap.'] },
  { re: /^Dr\. Babsi was attacked at (.+) and lost (\d+) hull\.$/, rank: 4, art: 'battle', head: ['WHO SHOOTS AT A DOCTOR?', 'RUDE PATIENTS NEAR {0}', 'SHE SAW THAT'], body: ['Shots were fired at {0}. Dr. Babsi lost {1} hull, sighed, and drank a potion. She is not angry, she says. She is just disappointed, which our reporter found much worse.', 'Near {0} somebody opened fire on Dr. Babsi: {1} hull gone, one potion later all better. She has written down the names. In pen.', 'The shots at {0} cost Dr. Babsi {1} hull and one eyebrow raised. The gunners are said to have apologized before the smoke was gone.'] },
  { re: /^(.+) conquered (.+) from (.+)!$/, rank: 3, art: 'conquest', head: ['{0} GRABS {1}', '{1} HAS FALLEN'], body: ['Yesterday {1} still belonged to {2}. This morning the flags are different and so is the menu. {0} calls it a liberation. {2} calls it something we cannot print.', 'It took one landing and very bad manners. {0} now runs {1}, while {2} is said to be writing a long letter. Property prices are down, helmet prices are up.'] },
  { re: /^(.+) beat back an invasion of (.+) by (.+)\.$/, rank: 3, art: 'battle', head: ['{1} HOLDS THE LINE'], body: ['{2} arrived with great plans and left with fewer people. {0} defended {1} with courage, sandbags and what appears to be a soup ladle.'] },
  { re: /^The natives of (.+) chased your (\d+) colonists away\.$/, rank: 3, art: 'natives', head: ['NOT WELCOME ON {0}'], body: ['{1} colonists wanted to move in. The people of {0} had other ideas, and pitchforks. Next time, bring more friends or at least a cake.'] },
  { re: /^(.+) and (.+) are now allies\.$/, rank: 2, art: 'handshake', head: ['BEST FRIENDS, FOR NOW'], body: ['{0} and {1} shook hands in front of our camera. Both smiled. Both were counting their fingers afterwards. We give it ten turns.'] },
  { re: /^The alliance between (.+) and (.+) is over\.$/, rank: 1, art: 'conquest', head: ['IT IS OVER!'], body: ['{0} and {1} are no longer speaking. Friends say it was about planets. Closer friends say it was about the last slice of pizza.'] },
  { re: /^(.+) offers you an alliance\.$/, rank: 1, art: 'handshake', head: ['A LETTER FROM {0}'], body: ['The envelope was perfumed. {0} would like to be your ally, forever, or until it stops being useful. You can answer under Rivals.'] },
  { re: /^(.+) has been wiped out\.$/, rank: 1, art: 'conquest', head: ['FAREWELL, {0}'], body: ['No planets, no ships, no comment. {0} leaves the stage. The buffet after the ceremony was described as better than the empire.'] },
  { re: /^Battle at (.+): (.+)\.$/, rank: 4, art: 'battle', head: ['FIREWORKS OVER {0}', 'LOUD NIGHT ON {0}'], body: ['Residents of {0} complained about the noise. The result of the evening: {1}. The scrap dealers are delighted.', 'It was bright, it was loud and nobody had a permit. Our reporter counted from under a table: {1}.'] },
  { re: /^Hook brought (\d+) tons of metal from (.+) to (.+)\.$/, rank: 4, art: 'ship', head: ['WHERE DID THAT COME FROM?'], body: ['Overnight {0} tons of metal appeared on {2}. By pure chance {1} is missing exactly the same amount. The police have a hunch, and a hook.'] },
  { re: /^Somebody sneaked (\d+) tons of metal out of (.+)\. A tiny hook was found at the scene\.$/, rank: 3, art: 'ship', head: ['BURGLARS ON {1}'], body: ['{0} tons of metal are gone from {1}. The door was locked, the guard was awake, the parrot saw nothing. A tiny hook was found at the scene.'] },
  { re: /^(.+) settled (.+) after winning over the natives\.$/, rank: 5, art: 'natives', head: ['{1} JOINS {0}'], body: ['There were speeches, gifts and a slightly forced dance. The people of {1} now belong to {0} and are already asking about the taxes.'] },
  { re: /^(.+) settled (.+)\.$/, rank: 6, art: 'settle', head: ['{0} MOVES TO {1}', 'NEW NEIGHBORS ON {1}'], body: ['The first tent is up and the first argument about the kitchen has begun. {0} has settled {1}. Our travel section gives the planet two stars.', '{1} was quiet for four billion years. Then {0} arrived with boxes. The view is lovely, the plumbing is on its way.'] },
  { re: /^(.+) is ready at (.+)\.$/, rank: 7, art: 'ship', head: ['SHIP LAUNCHED ON {1}'], body: ['{0} left the yard of {1} this morning. The bottle bounced off the hull twice, which is said to bring luck. The third bottle was saved by the editor.'] },
];
/** When nothing much happened. */
export const QUIET: { art: Art; head: string; body: string }[] = [
  { art: 'quiet', head: 'NOTHING HAPPENED', body: 'We looked everywhere. Nobody fell, nobody rose, nobody even tripped. The editor in chief used the time to photograph himself from the left.' },
  { art: 'stefan', head: 'COUNT STEFAN STILL HANDSOME', body: 'A study paid for by Count Stefan shows that Stefan is still handsome. Scientists are amazed, mostly by the fee. More pictures on every other page.' },
  { art: 'quiet', head: 'SPACE REMAINS LARGE', body: 'Researchers measured it again, and yes, it is still very big. They ask for more money to check whether it is also dark.' },
  { art: 'battle', head: 'COLA PRICE EXPLODES', body: 'So did the cola. Don Micke denies having shaken it. Witnesses describe the foam as beautiful and the cleaning as endless.' },
  { art: 'handshake', head: 'PARROT GIVES INTERVIEW', body: 'He said ahoi eleven times and then left with our microphone. We print the full conversation tomorrow, if we get it back.' },
];
/** Small ads at the bottom, one per turn. */
export const ADS = [
  'FOR SALE: Used planet, one previous owner, slight crater. Smells of cola.',
  'LOST: One frigate, grey, answers to Brenda. Last seen near a pirate.',
  'WANTED: Milk. A lot of milk. No questions. Ask for the Don.',
  'WINE OF THE DAY: Chateau Stefan, dry, with notes of doom.',
  'LESSONS: Learn the fist bump in ten easy steps. Payment in advance, ahoi.',
  'HEALTH TIP by Dr. Babsi: Wear a scarf. There is no second tip.',
  'WEATHER: Dark, minus 270 degrees. Take a jacket.',
  'HOROSCOPE: The stars are in a good position today. Somebody will take them from you.',
];
