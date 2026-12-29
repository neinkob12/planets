// Pure data shapes. The whole GameState is JSON, so it can live in a database later.
export type UncleId = 'micke' | 'stefan' | 'florian';
/** Everybody with a portrait. */
export type CastId = UncleId | 'babsi' | 'bigp';
export type HelperId = 'fizz' | 'shake' | 'scoop' | 'inky' | 'patch' | 'hook';
export type ShipType = 'scout' | 'freighter' | 'frigate' | 'cruiser' | 'dreadnought';
export type BuildKind = 'mine' | 'defense' | 'shipyard';
/** iron: hulls and buildings. titanium: weapons. cobalt: engines. */
export type Metal = 'iron' | 'titanium' | 'cobalt';
export type Metals = Record<Metal, number>;
export type EngineType = 'standard' | 'sprint' | 'saver';
export type WeaponType = 'laser' | 'cannon' | 'torpedo';
export interface Design { ship: ShipType; engine: EngineType; weapon: WeaponType }

export interface Player {
  id: number; name: string; color: string; isBot: boolean; credits: number; alive: boolean;
}
export interface Planet {
  id: number; name: string; x: number; y: number;
  owner: number | null;
  /** On a planet without owner these are natives, who defend it and join the winner. */
  colonists: number; metals: Metals; fuel: number;
  mines: number; defense: number; shipyard: boolean;
  /** Richness: how much each mine digs per turn. */
  rates: Metals; fuelRate: number;
  /** Ship under construction, launched when the turn resolves. */
  building: Design | null;
  /** Uncle planets cannot be colonized. Visit them for quests. */
  uncle: UncleId | null;
}
export interface Ship {
  id: number; owner: number; type: ShipType; engine: EngineType; weapon: WeaponType; name: string;
  x: number; y: number;
  /** Planet it is orbiting, or null while in deep space. */
  at: number | null;
  /** Destination planet, or null when idle. */
  dest: number | null;
  /** Land all colonists after arriving (colonize or invade). */
  land: boolean;
  hp: number; fuel: number; metals: Metals; colonists: number;
}
/** Uncle quest: bring metal (from ship cargo) or credits to the uncle's planet. */
export interface ActiveQuest {
  player: number; uncle: UncleId;
  /** Index into UNCLES[uncle].quests. */
  quest: number;
  deadline: number;
}
export type NewsKind = 'battle' | 'conquest' | 'colony' | 'uncle' | 'diplomacy' | 'info' | 'victory';
export interface News {
  kind: NewsKind; text: string;
  /** Player ids who may read it; null means everyone. */
  to: number[] | null;
  planet?: number;
  /** Set when an uncle or Dr. Babsi should pop up for the readers. */
  uncle?: CastId;
}
/** Dr. Babsi. Everybody can see where she is and where she goes next. */
export interface Boss {
  hp: number; max: number; x: number; y: number;
  /** Planet she is at, and the one she will visit when this turn ends. */
  at: number | null; target: number | null;
  /** Per player: last turn she leaves them alone, dinners so far, damage done to her. */
  calm: number[]; dinners: number[]; damage: number[];
}
export interface GameState {
  version: 3; turn: number; seed: number; nextId: number;
  width: number; height: number;
  players: Player[]; planets: Planet[]; ships: Ship[];
  /** pledges[a] holds the player ids a wants as ally. Allied only when mutual. */
  pledges: number[][];
  quests: ActiveQuest[];
  /** completed[player] = keys "uncle:questIndex" */
  completed: string[][];
  news: News[];
  /** Reward ships that arrive when the turn ends. */
  gifts: { owner: number; ship: ShipType; planet: number }[];
  winners: number[] | null;
  /** Planets that count for victory, per player. Public knowledge, updated every turn. */
  scores: number[];
  /** Who has enough planets right now, and for how many turns in a row. */
  lead: { ids: number[]; turns: number } | null;
  /** Fixed teams. Neighbors in the list belong together: 0+1, 2+3, 4+5, or 0+1+2 and 3+4+5. */
  teams?: boolean;
  /** Players per team, 2 when missing. */
  teamSize?: 2 | 3;
  /** Missing until she arrives, null once she went home. */
  boss?: Boss | null;
  /** Helpers at work: hired in turn `from`, free for the same player again after HELPER_REST turns. */
  hired?: { who: HelperId; player: number; from: number }[];
  /** Every purchase at Big P. */
  asked?: { player: number; turn: number }[];
}
export type Order =
  | { t: 'move'; ship: number; dest: number | null; land?: boolean }
  /** Positive loads from the planet, negative unloads. Only at your own planet. */
  | { t: 'transfer'; ship: number; metals: Partial<Metals>; colonists: number }
  | { t: 'build'; planet: number; kind: BuildKind }
  | { t: 'ship'; planet: number; ship: ShipType; engine?: EngineType; weapon?: WeaponType }
  | { t: 'pledge'; to: number; on: boolean }
  /** Promise to come to dinner, so that Dr. Babsi visits somebody else. */
  | { t: 'dinner' }
  /** Hire an uncle's helper. Needs a ship at the uncle. */
  | { t: 'hire'; who: HelperId }
  /** Ask Big P: about the plans of `rival`, or for good moves when there is none. Cannot be undone. */
  | { t: 'seer'; pay: 'credits' | 'metal'; rival?: number }
  | { t: 'acceptQuest'; uncle: UncleId; quest: number }
  | { t: 'deliverQuest'; uncle: UncleId };

export interface QuestDef {
  title: string; brief: string; done: string;
  need: { resource: 'credits' | Metal; amount: number };
  reward: { credits?: number; ship?: ShipType };
  turns: number;
}
export interface UncleDef {
  id: UncleId; name: string; title: string; planet: string; color: string;
  greetings: string[];
  /** Used when his random event hits a player. {planet} and {amount} are filled in. */
  eventLines: string[];
  quests: QuestDef[];
}
