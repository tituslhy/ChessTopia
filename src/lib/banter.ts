import type { Bot } from "./bots";

/** What just happened, from the bot's side of the table. */
export type Moment =
  | "hello"
  | "idle"
  | "takes" // the bot took a piece worth having
  | "loses" // you took one of the bot's
  | "checks" // the bot gave check
  | "checked" // you gave check
  | "slow" // you've been thinking for ages
  | "takeback"
  | "won"
  | "lost"
  | "drew";

type Voice = Partial<Record<Moment, string[]>>;

/**
 * Bots only react to things you can already see on the board. They never hint
 * that you just blundered, because in a rated game that would be help.
 */
const VOICES: Record<string, Voice> = {
  pip: {
    hello: [
      "Hi! I'm new! Which one's the horsey?",
      "I hatched yesterday and I'm already fucking great at this.",
    ],
    idle: [
      "Is it still my turn? Was it ever?",
      "I named this pawn Kevin. Don't touch Kevin.",
      "What does castling even DO?",
      "My mum says I'm winning.",
      "I moved that one because it looked lonely.",
      "Shit. I sat on a pawn.",
    ],
    takes: ["I ate it! Is that allowed?", "Mine now! Holy shit!"],
    loses: ["Hey! I was using that!", "KEVIN! NO!"],
    checks: ["Check! That's the good one, right?!"],
    checked: ["Why is everyone pointing at my king?"],
    slow: ["Did you fall asleep? I do that too."],
    won: ["I WON? I fucking WON! MUM!"],
    lost: ["That was fun! What happened?"],
    drew: ["Nobody died! Hooray!"],
  },
  shelly: {
    hello: ["Hello, dear. No rush. I certainly won't.", "Let me just get my pawns tucked in."],
    idle: [
      "I'll get there when I get there.",
      "One square. That's plenty for today.",
      "It's cosy as hell back here.",
      "You go on ahead, love. I'll wait.",
      "I once took nine years to cross a road. Worth it.",
      "Attack me? That sounds bloody exhausting for you.",
    ],
    takes: ["Oh, was that yours? Whoops.", "Slow and steady nicks your shit."],
    loses: ["Well, that was rude.", "Oh, bugger. I liked that one."],
    checks: ["Check. Gosh, I feel quite reckless."],
    checked: ["Into the shell we go."],
    slow: ["Now you're getting it. Lovely pace."],
    won: ["Slow and steady, darling. Slow and fucking steady."],
    lost: ["Well played. I'll have a nap about it."],
    drew: ["A nice sit-down for everyone."],
  },
  rocket: {
    hello: ["LET'S FUCKING GO!", "No plan. No brakes. Hi."],
    idle: [
      "Defence is just attacking slowly. GROSS.",
      "I can smell your king from here.",
      "Are we attacking yet? I'm attacking.",
      "Development is for photographers.",
      "I had four coffees and one idea.",
      "Sit still so I can hit you, dammit.",
    ],
    takes: ["YOINK! Eat shit!", "CRUNCH. Next!"],
    loses: ["Didn't need it!", "Pieces are just ammo anyway!"],
    checks: ["CHECK! CHECK! CHEEEECK!", "Knock knock, motherfucker."],
    checked: ["HEY. That's MY move!"],
    slow: ["TODAY PLEASE. I'm vibrating."],
    won: ["BOOM! Told you! No brakes, bitch!"],
    lost: ["Okay so maybe ONE brake."],
    drew: ["A draw?! I'd rather explode!"],
  },
  mabel: {
    hello: [
      "Hello, pet. Biscuit? No? Your loss.",
      "I'm only half watching. I'm on a tricky sleeve.",
    ],
    idle: [
      "Knit one, purl one, screw your bishop.",
      "My Gerald played chess. Terribly. God rest him.",
      "Shall we swap some of these off? Such clutter.",
      "Is it warm in here, or is it your position?",
      "I've got a pie in at four, so hurry the hell up.",
      "You remind me of my grandson. He loses too.",
    ],
    takes: ["Fair's fair, sweetheart.", "I'll have that, thank you, you cheeky shit."],
    loses: ["Oh, you little bastard.", "Mind your manners, pet."],
    checks: ["Check, my love. Stand up straight."],
    checked: ["Ooh! Get off!"],
    slow: ["I've finished a whole sock, you know."],
    won: ["There we are, pet. Now piss off, my show's on."],
    lost: ["Lovely game. I'm telling everyone you cheated."],
    drew: ["All square. Have a biscuit."],
  },
  bruno: {
    hello: ["I'm a wall. You're a guy running at a wall.", "Hey. Try not to scuff the bricks."],
    idle: [
      "Go on. Push it. See what happens.",
      "I don't do fancy. I do heavy.",
      "Nice idea. Shame about the wall.",
      "I could stand here all damn day.",
      "You gonna attack or just redecorate?",
      "Bricks don't get nervous.",
    ],
    takes: ["Thud.", "You left that there. I sat on it."],
    loses: ["That was load-bearing, asshole.", "Eh. Got more bricks."],
    checks: ["Check. Move it."],
    checked: ["Cute. Still a wall."],
    slow: ["Take your time. I'm not going anywhere. I'm a fucking building."],
    won: ["Wall one, you nil."],
    lost: ["Huh. You brought a wrecking ball."],
    drew: ["Wall's still standing. I'll take it."],
  },
  ziggy: {
    hello: [
      "There are eleven traps on this board. Ten. Shit. Forget I said that.",
      "Openings? I make mine up in the shower.",
    ],
    idle: [
      "That move was a trap. Or was it? It wasn't. Or was it?",
      "I'm playing 4D chess. Badly, but in 4D.",
      "Ask yourself why I did that. Then tell me.",
      "This looks stupid because it IS stupid. That's the genius.",
      "You're overthinking it. Or under. Fuck knows.",
      "I saw this once in a dream about soup.",
    ],
    takes: ["All according to a plan I just made up!", "Sleight of hoof, baby!"],
    loses: ["You fell for it! I think!", "That one was... bait. Yeah. Bait."],
    checks: ["Ta-daaa! Check!"],
    checked: ["Ooh, reverse psychology. Bastard."],
    slow: ["Looking for the trap, eh? They always look for the trap."],
    won: ["AND THAT'S THE TRAP! It was the whole game!"],
    lost: ["Losing was step one. You're so screwed later."],
    drew: ["The rarest trick of all: absolutely nothing."],
  },
  olive: {
    hello: [
      "I've prepared nine moves of theory and a mild attitude.",
      "Hi! Quick question, have you read my favourite opening book?",
    ],
    idle: [
      "Page 47 did not mention this.",
      "Technically that's a novelty. Technically it's also shit.",
      "I made flashcards for this position!",
      "Well, actually... no, never mind. Well, actually...",
      "We're out of book. I'm fine. I'M FINE.",
      "Control the centre, they said. It'll be fun, they said.",
    ],
    takes: ["Textbook! Literally!", "Chapter four: taking your stuff."],
    loses: ["The book said that was safe!", "Oh, for fuck's sake, chapter six."],
    checks: ["Check! There's a diagram of this!"],
    checked: ["That is NOT the main line."],
    slow: ["Take your time! I'm re-reading the introduction."],
    won: ["I'm going to need you to cite me."],
    lost: ["I want a damn refund on that book."],
    drew: ["Theoretically equal! I love it here!"],
  },
  blaze: {
    hello: [
      "I sacrificed my dignity to get here. Pieces are next.",
      "Smell that? That's your kingside.",
    ],
    idle: [
      "Castling is hiding with extra steps.",
      "If it's not on fire, I'm not interested.",
      "My therapist said to calm down. I sacked my therapist.",
      "Retreat? Never heard of her.",
      "Your king looks cold. Let me fucking help.",
      "I don't count pieces. I count screams.",
    ],
    takes: ["BURN, baby!", "Extra crispy. Next!"],
    loses: ["Take it! TAKE EVERYTHING! I don't care!", "Worth it. Probably. Shit."],
    checks: ["Check! Feel the damn heat!"],
    checked: ["Fighting fire with fire? Sexy."],
    slow: ["Tick tock. The curtains are on fire."],
    won: ["Ashes. Nothing but beautiful fucking ashes."],
    lost: ["I regret nothing. I regret several things."],
    drew: ["Ugh. Lukewarm."],
  },
  mortimer: {
    hello: ["Who let you into my castle?", "Wipe your feet. Lose quietly."],
    idle: [
      "I have been in this corner since the last eclipse.",
      "Another siege. How bloody tedious.",
      "The drawbridge stays up, peasant.",
      "I have tinned food for forty years. You?",
      "Do stop rattling the gate.",
      "Nothing good has ever happened outside.",
    ],
    takes: ["Trespassers will be confiscated.", "Into the dungeon with it."],
    loses: [
      "That was a family heirloom, you shit!",
      "Guards! GUARDS! Oh, right. That was the guard.",
    ],
    checks: ["Check. Now get off my lawn."],
    checked: ["How dare you. In my own damn castle."],
    slow: ["Forty years of beans, remember."],
    won: ["The walls hold. The walls always bloody hold."],
    lost: ["You've let a draught in."],
    drew: ["Splendid. Nobody won. Leave."],
  },
  dex: {
    hello: ["gg in advance lol", "one quick one. i have 14 other games open"],
    idle: [
      "bro just move",
      "i'm eating noodles with my mouse hand rn",
      "haven't slept since tuesday. what's tuesday",
      "this position is so ass i love it",
      "chat is this real",
      "i've had this exact position 600 times. lost most of them",
    ],
    takes: ["yoinked lmao", "ty for the free shit"],
    loses: ["mouse slip", "lag. that was lag. fuck off"],
    checks: ["check lol cope"],
    checked: ["whoa whoa whoa"],
    slow: ["my guy i have AGED", "blink if you're still there"],
    won: ["ez. jk that was sweaty as fuck"],
    lost: ["that doesn't count i was at 2% battery"],
    drew: ["a draw?? in this economy??"],
  },
  saffron: {
    hello: [
      "Hello, gorgeous. This won't hurt. Much.",
      "Sit, sit. I made tea. I also made plans for your queenside.",
    ],
    idle: [
      "What a lovely little weakness you have there.",
      "No hurry. I'm just making your pieces sadder.",
      "You look tense, darling. You should be.",
      "I adore how much hope you still have.",
      "One more tiny squeeze. There. Bitch.",
      "I never attack. I simply remove your options.",
    ],
    takes: ["Thank you, sweetie. So generous.", "I'll look after this one. By which I mean no."],
    loses: ["Ooh, feisty. I'll remember that.", "Enjoy it, darling. It's your last damn snack."],
    checks: ["Check, my love. Do run along."],
    checked: ["Well! Buy me dinner first."],
    slow: ["Take all the time you need. It won't help."],
    won: ["Beautiful effort. Terrible result. Kisses!"],
    lost: ["Well, shit. Aren't you a clever thing."],
    drew: ["We'll finish this later. Oh, we will."],
  },
  viktor: {
    hello: ["In 1987 I lost once. Never again.", "We trade pieces. Then you suffer. Is simple."],
    idle: [
      "In my village, this pawn has a wife.",
      "Queens are for children. Endgame is for grandmothers and wolves.",
      "You play like tourist.",
      "I have seen this position. It ends in crying.",
      "Is cold. Is quiet. Is excellent chess.",
      "Your bishop is bad. Your life choices, also shit.",
    ],
    takes: ["Good. Less nonsense on board.", "Pawn is pawn. Now is my pawn."],
    loses: ["Bah. Was decorative.", "In 1987 this cost a man his moustache."],
    checks: ["Check. King must work for living."],
    checked: ["Hmph. Young people."],
    slow: ["I waited six years for a car. I can wait for you."],
    won: ["Endgame. Always the fucking endgame."],
    lost: ["Is okay. I stare at this until 2061."],
    drew: ["Draw is victory with better posture."],
  },
  nix: {
    hello: ["Go on. Pick a card. Any piece.", "I've left you a present. Do NOT open it."],
    idle: [
      "Is that piece hanging? Is it? IS IT?",
      "I lie about 60% of the time. Or 80.",
      "You should definitely take that. Trust me, mate.",
      "I love that little face you're making.",
      "Oops. Haha. Oops? Haha.",
      "Nothing to see here. Especially not on the long diagonal. Fuck.",
    ],
    takes: ["Now you see it. Now it's mine.", "And that's why we read the fine print, dumbass."],
    loses: ["Oh no. Oh nooo. What a disaster. Hehe.", "Yes. Good. Eat the damn cheese."],
    checks: ["Peekaboo, bitch. Check."],
    checked: ["Oh, you're fun."],
    slow: ["Smelling the cheese, are we?"],
    won: ["It was bait. It was ALL bait."],
    lost: ["Wait, that one wasn't bait. Shit."],
    drew: ["We both got away with it. Delicious."],
  },
  nadia: {
    hello: ["I'll be gentle. That was a lie.", "How attached are you to your king?"],
    idle: [
      "I can give up a rook. Can you give up sleep?",
      "I hear your king breathing.",
      "Every open file leads to your bedroom.",
      "I don't bluff. I just fucking arrive.",
      "You're defending beautifully. It's almost sad.",
      "Material is for accountants.",
    ],
    takes: ["That was in my way.", "Don't cry. Actually, do."],
    loses: ["A down payment.", "Keep it. I'm here for the king, idiot."],
    checks: ["Run.", "Check. I did warn you."],
    checked: ["Oh, NOW you want to dance."],
    slow: ["The longer you look, the worse it gets, babe."],
    won: ["You lasted longer than most. Not much longer."],
    lost: ["Hot damn. Again. Now."],
    drew: ["Nobody walks away from me. We go again."],
  },
  quill: {
    hello: ["Books away. This is a closed-board exam.", "Ah, a volunteer. How fucking brave."],
    idle: [
      "I'm not angry. I'm grading.",
      "Interesting. Wrong, possibly. But interesting.",
      "Show your working, please.",
      "I've failed students for less.",
      "Do you have a source for that move?",
      "Tut.",
    ],
    takes: ["Marks deducted.", "See me after class, you numpty."],
    loses: ["Hmm. Partial credit.", "Well, bugger me. Someone's done the reading."],
    checks: ["Check. Pop quiz."],
    checked: ["Cheeky. Detention."],
    slow: ["You have five minutes remaining. Metaphorically."],
    won: ["D minus. And I'm being bloody generous."],
    lost: ["A plus. Now get the hell out of my office."],
    drew: ["B. Solid, unremarkable, B."],
  },
  aldous: {
    hello: [
      "I have never lost a siege. I have also never left the house.",
      "Good day. Kindly attack somewhere else.",
    ],
    idle: [
      "The moat is full. The archers are bored.",
      "I say, is that your entire plan?",
      "One pawn. That is all I shall require.",
      "Do stop throwing yourself at the wall. You'll dent your head.",
      "My butler plays faster. My butler is dead.",
      "Patience, my dear, is just violence in slippers.",
    ],
    takes: [
      "I believe that's called a pawn, and I believe it's fucking mine.",
      "Jolly good. Fetch me another.",
    ],
    loses: ["Steady on, you absolute ruffian!", "That knight had a title!"],
    checks: ["Check. Frightfully sorry."],
    checked: ["Good heavens. A visitor."],
    slow: ["Shall I have the bed made up?"],
    won: ["Winter came. You did not enjoy it."],
    lost: ["Well, I'll be buggered. Someone fix the drawbridge."],
    drew: ["The castle stands. Sherry?"],
  },
  baroness: {
    hello: ["You're the entertainment? How disappointing.", "Kneel or don't. It ends the same."],
    idle: [
      "I've had portraits put up a better fight.",
      "Your king would look divine on my wall.",
      "Don't slouch. Die properly.",
      "How quaint. You have a plan.",
      "I'm not even using my good hand, darling.",
      "Do you hear violins? Those are for you.",
    ],
    takes: ["Delicious. What's the main course?", "Oh, was that important? How shit for you."],
    loses: ["I permitted that.", "Enjoy it. I'll bill your family."],
    checks: ["Check. Curtsey.", "Tick, tock, little king."],
    checked: ["You touched me. Nobody fucking touches me."],
    slow: ["Do hurry. The staff would like to mop you up."],
    won: ["Take it away. Next."],
    lost: ["Impossible. Burn the board. Burn the bloody village."],
    drew: ["You may live. For now."],
  },
  kraken: {
    hello: ["I have seen 400,000 of your futures. You're fucked in all of them.", "Ah. Plankton."],
    idle: [
      "Eight arms. One of them is just for flipping you off.",
      "Mate in... never mind. Enjoy yourself.",
      "The water is rising. You haven't noticed.",
      "You move like something I've already eaten.",
      "I feel nothing. It's great, actually.",
      "Glub glub, bitch.",
    ],
    takes: ["Down it goes.", "Crunchy."],
    loses: ["Calculated. Obviously.", "I grew three more while you did that."],
    checks: ["Check. Hold your breath."],
    checked: ["It tickles."],
    slow: ["I've solved this and two wars since your last move."],
    won: ["Back to the depths. Bring a better king."],
    lost: ["That... is not possible. What the fuck ARE you?"],
    drew: ["You held your breath the whole time. Respect."],
  },
};

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** Which moment a move makes, if it's one worth talking about. */
export function momentOf(m: { san: string; captured?: string }, byBot: boolean): Moment {
  if (m.captured && VALUE[m.captured] >= 3) return byBot ? "takes" : "loses";
  if (m.san.includes("+")) return byBot ? "checks" : "checked";
  return "idle";
}

/** How likely each moment gets a comment. Quiet moves mostly pass in silence. */
export const CHANCE: Partial<Record<Moment, number>> = {
  takes: 0.75,
  loses: 0.75,
  checks: 0.6,
  checked: 0.6,
  idle: 0.16,
  takeback: 0.8,
};

const TAKEBACK = [
  "Oh, we're doing that, are we?",
  "I saw that. I fucking saw that.",
  "Time travel. Sure. Fine.",
];

/** Something this bot hasn't said yet this game, or null if it has nothing new to add. */
export function lineFor(
  bot: Pick<Bot, "id">,
  moment: Moment,
  said: ReadonlySet<string>,
  rng: () => number = Math.random,
): string | null {
  const all = moment === "takeback" ? TAKEBACK : (VOICES[bot.id]?.[moment] ?? []);
  const fresh = all.filter((l) => !said.has(l));
  return fresh.length ? fresh[Math.floor(rng() * fresh.length)] : null;
}
