import type { UncleDef, UncleId } from '../engine/types.ts';

export const UNCLES: Record<UncleId, UncleDef> = {
  micke: {
    id: 'micke', name: 'Don Micke', title: 'Godfather of the Milky Way', planet: 'Casa Cola', color: '#ff7088',
    greetings: [
      'You come to me, on the day of my milk delivery, and you ask for a favor?',
      'Sit. Have a milk. Have a cola. Never ask what happens when I mix them.',
      'They call me Don Micke. My mother calls me Michael. You are not my mother.',
      'I am a simple man. I want respect, loyalty and a glass with exactly three ice cubes.',
      'Nice little empire you got there. Would be a shame if somebody spilled cola on it.',
    ],
    eventLines: [
      'Protection money day! I took {amount} credits. You are now protected from me, until next time.',
      'My boys stopped by {planet} and collected {amount} credits. They also finished your milk. Sorry about the milk.',
      'The cola fund was looking a little flat, so you just donated {amount} credits. Very generous. Very voluntary.',
      '{planet} had no milk in the fridge when I visited. That is a fine of {amount} credits. I do not make the rules. Wait, I do.',
      'I made your treasurer an offer he could not refuse. It was a cola. He gave me {amount} credits.',
    ],
    quests: [
      { title: 'A Small Favor', brief: 'My milk fridge has a wobbly leg and it is embarrassing the family. Bring me 40 minerals and I will give you 200 credits.', done: 'Look at that. Level. Not one drop spilled. You are a good kid.', need: { resource: 'minerals', amount: 40 }, reward: { credits: 200 }, turns: 10 },
      { title: 'The Cola Investment', brief: 'I am opening a cola fountain, totally legal, stop asking. Bring me 120 credits and you get back 320.', done: 'The fountain is flowing and nobody asked for a permit. Here is your cut.', need: { resource: 'credits', amount: 120 }, reward: { credits: 320 }, turns: 10 },
      { title: 'The Golden Cow', brief: 'Every Don needs a statue. Mine is a cow, life size, very tasteful. Bring me 130 minerals and one of my frigates is yours, plus 150 credits.', done: 'She is beautiful. I am not crying, it is condensation from the glass. Take the frigate.', need: { resource: 'minerals', amount: 130 }, reward: { ship: 'frigate', credits: 150 }, turns: 12 },
      { title: 'An Offer You Cannot Refuse', brief: 'I am buying the Milky Way. The name alone is worth it. Bring me 350 credits and you get a family cruiser and 300 credits.', done: 'You are family now. Family gets a cruiser. Family also does the dishes on Sunday.', need: { resource: 'credits', amount: 350 }, reward: { ship: 'cruiser', credits: 300 }, turns: 15 },
    ],
  },
  stefan: {
    id: 'stefan', name: 'Stefan', title: 'Oligarch and Editor in Chief of The Stefan Times', planet: 'Chateau Stefan', color: '#d9a8ff',
    greetings: [
      'Breaking news: you are standing on my carpet. More at eight.',
      'Welcome! I plan to destroy everyone, but first we let the wine breathe.',
      'The Stefan Times, all the news that I decide is news. Would you like to be a headline or an obituary?',
      'I own forty moons, nine newspapers and one good corkscrew. I would only miss the corkscrew.',
      'Ah, a visitor! Tonight I pair a dry red with the total collapse of civilization.',
    ],
    eventLines: [
      'BREAKING: {planet} shelled by a handsome billionaire! Defense levels lost: {amount}. Photos on page two.',
      'I asked for a red with more punch and my gunners misheard me. {planet} is down {amount} on defense. Cheers!',
      'Slow news day, so I made some. Defense at {planet} just dropped by {amount}. Exclusive interview, please?',
      'Today in The Stefan Times: my plan to destroy everyone begins at {planet}. Defense damage: {amount}. Weather: sunny.',
      'I rate the defenses of {planet} two stars, with hints of rust and panic. I removed {amount} of the weaker levels.',
    ],
    quests: [
      { title: 'Stop the Presses', brief: 'My printing press broke while printing my own face, it was simply too much glory. Bring me 50 minerals for new parts and earn 240 credits.', done: 'The presses roll again! Page one is me. Page two is also me. You are in the crossword.', need: { resource: 'minerals', amount: 50 }, reward: { credits: 240 }, turns: 10 },
      { title: 'Subscriber of the Year', brief: 'Buy the platinum subscription to The Stefan Times. Bring me 150 credits and the welcome gift is a frigate plus 100 credits.', done: 'Congratulations, you can never cancel. Your frigate is parked behind the wine cellar.', need: { resource: 'credits', amount: 150 }, reward: { ship: 'frigate', credits: 100 }, turns: 10 },
      { title: 'The Orbital Wine Cellar', brief: 'Gravity is bad for my vintage, so the cellar must go to space. Bring me 160 minerals and I will pay you 550 credits.', done: 'Forty thousand bottles in orbit! If one falls, it is a weapon. If none fall, it is a party.', need: { resource: 'minerals', amount: 160 }, reward: { credits: 550 }, turns: 12 },
      { title: 'The Doomsday Edition', brief: 'I am funding a machine that destroys everyone, with a free poster inside. Bring me 400 credits and you get a cruiser and 400 credits.', done: 'The machine works! Sadly it only opens bottles. Doom is postponed, take the cruiser and a glass.', need: { resource: 'credits', amount: 400 }, reward: { ship: 'cruiser', credits: 400 }, turns: 15 },
    ],
  },
  florian: {
    id: 'florian', name: 'Florian', title: 'Pirate Captain of the Sticky Fingers', planet: 'Ahoi Cove', color: '#4fe8c4',
    greetings: [
      'Ahoi! Fist bump! Do not check your pockets yet.',
      'Ahoi ahoi! Bring it in, knuckles first. Nice ring, by the way. It is mine now.',
      'Ahoi, landlubber! I would never steal from you. Again. Today. Before lunch.',
      'Ahoi! Welcome to my cove. Everything you see here fell off a freighter.',
      'Ahoi, best friend! One bump for luck, one bump for trust, one bump while my parrot takes your wallet.',
    ],
    eventLines: [
      'Ahoi! I borrowed {amount} minerals from {planet}. Borrowed forever, that is. Fist bump!',
      'Ahoi from {planet}! Great party, lovely people, unlocked warehouse. I left with {amount} minerals.',
      'Your guards at {planet} wanted a fist bump. While they were bumping, I was pumping {amount} minerals into my hold. Ahoi!',
      'Ahoi! If you are missing {amount} minerals at {planet}, it was not me. If you are not missing them yet, count again.',
      'X marks the spot, and the spot was {planet}. I dug up {amount} minerals, right out of your storage. Ahoi and bye!',
    ],
    quests: [
      { title: 'Ahoi, Leaky Ship', brief: 'Ahoi! My ship has a hole in it, and the hole has a hole. Bring me 30 minerals and I will hand you a scout and 80 credits, almost legally mine.', done: 'Ahoi, she floats! Fist bump! Take the scout, and please repaint it soon.', need: { resource: 'minerals', amount: 30 }, reward: { ship: 'scout', credits: 80 }, turns: 8 },
      { title: 'Bail Out the Parrot', brief: 'Ahoi! My parrot got arrested for stealing crackers, I am so proud. Bring me 100 credits for bail and I will dig up 300 for you.', done: 'Ahoi, he is free! He already stole the keys. And your pen. Here is your treasure.', need: { resource: 'credits', amount: 100 }, reward: { credits: 300 }, turns: 10 },
      { title: 'The Giant Fist', brief: 'Ahoi! I am building a fist so big it can bump a moon. Bring me 150 minerals and you get a frigate and 200 credits.', done: 'BOOM! Did you feel that? The moon bumped back! Ahoi, the frigate is yours.', need: { resource: 'minerals', amount: 150 }, reward: { ship: 'frigate', credits: 200 }, turns: 12 },
      { title: 'The Last Honest Heist', brief: 'Ahoi! I want to steal the biggest treasure in the galaxy and I need a chest to put it in. Bring me 200 minerals and your share is 900 credits.', done: 'Ahoi, we are rich! I counted your share twice and only stole a little. Fist bump, partner!', need: { resource: 'minerals', amount: 200 }, reward: { credits: 900 }, turns: 15 },
    ],
  },
};
