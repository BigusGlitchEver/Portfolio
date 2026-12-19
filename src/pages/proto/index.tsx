import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import TabNav from '@/components/TabNav';
import MobileDetails from '@/components/MobileDetails';
import { Poppins, JetBrains_Mono } from "next/font/google";
import ProtoCarousel, { CarouselItem } from '@/components/ProtoCarousel';

const FEEDBACK_EMAIL = 'shmoogames@yahoo.com';

function FeedbackForm() {
  const GAME_TITLES = [...games.filter((g) => g.playable !== false).map((g) => g.title), 'More than one'];
  const [game, setGame] = useState(GAME_TITLES[0]);
  const [thoughts, setThoughts] = useState('');
  const [email, setEmail] = useState('');
  const [canContact, setCanContact] = useState(false);

  const subject = `Prototype feedback — ${game}`;
  const body =
    `Which one did you play?\n${game}\n\n` +
    `Any thoughts — what'd you like, what didn't you?\n${thoughts || '(fill in here)'}\n\n` +
    `Their email: ${email || '(not given)'}\n` +
    `OK to email about future updates: ${canContact ? 'Yes' : 'No'}\n\n` +
    `Thanks for playing!!`;
  const mailtoHref = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="max-w-md mx-auto text-left bg-[#16202d] border border-[#2a475e] rounded-lg p-5 sm:p-6">
      <h3 className="text-base sm:text-lg text-white mb-1">Got feedback?</h3>
      <p className="text-xs sm:text-sm text-[#acb2b8] mb-4">
        Let me know which one you played and what you thought — good or bad, I want to hear it.
      </p>

      <label className="block text-xs uppercase tracking-wide text-[#66c0f4] mb-1">
        Which one did you play?
      </label>
      <select
        value={game}
        onChange={(e) => setGame(e.target.value)}
        className="w-full bg-[#1b2838] border border-[#2a475e] rounded px-3 py-2 text-sm text-white mb-4"
      >
        {GAME_TITLES.map((g) => (
          <option key={g} value={g}>{g}</option>
        ))}
      </select>

      <label className="block text-xs uppercase tracking-wide text-[#66c0f4] mb-1">
        What&apos;d you like? What didn&apos;t you?
      </label>
      <textarea
        value={thoughts}
        onChange={(e) => setThoughts(e.target.value)}
        rows={4}
        placeholder="Type your thoughts here..."
        className="w-full bg-[#1b2838] border border-[#2a475e] rounded px-3 py-2 text-sm text-white placeholder-[#5d7a99] mb-4"
      />

      <label className="block text-xs uppercase tracking-wide text-[#66c0f4] mb-1">
        Your email (optional)
      </label>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        className="w-full bg-[#1b2838] border border-[#2a475e] rounded px-3 py-2 text-sm text-white placeholder-[#5d7a99] mb-3"
      />

      <label className="flex items-start gap-2 text-xs sm:text-sm text-[#acb2b8] mb-4 cursor-pointer">
        <input
          type="checkbox"
          checked={canContact}
          onChange={(e) => setCanContact(e.target.checked)}
          className="mt-0.5"
        />
        <span>OK to email me about future updates on any of these games</span>
      </label>

      <a
        href={mailtoHref}
        className="inline-block px-4 py-2 bg-[#4C6B22] hover:bg-[#6AA621] text-white text-sm font-medium rounded transition-colors"
      >
        Send Feedback
      </a>
      <p className="text-xs text-[#5d7a99] mt-3">
        Opens your email app, addressed to {FEEDBACK_EMAIL}. Or just email me directly.
      </p>
    </div>
  );
}

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jet-brains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

type Game = {
  slug: string;
  title: string;
  tags: string[];
  blurb: string;
  howToPlay: string[];
  howToPlayHeading?: string;
  media: CarouselItem[];
  // false = no browser build yet: no Play button, shown with media only.
  playable?: boolean;
  status?: string;
  studio?: string;
  note?: string;
  downloads?: { label: string; href: string }[];
};

const games: Game[] = [
  {
    slug: 'plush-panic',
    title: 'Plush Panic',
    tags: ['Pixel-art vertical shooter', '2 player', 'Phone upright'],
    blurb: "You fly an alien saucer over Snugglebury, a candy-coloured planet of teddy bears with symbols on their tummies. Pop the wishes falling from the sky and catch the light they drop: it dives down onto the bears below. They build cozy homes, then pillow forts, hug cannons, teddy rockets, catapults and a giant robot bear to fight back, and they beg you to stop the whole time. Six sectors, three bosses, and a body count for a score.",
    howToPlay: [
      "Drag anywhere, or use the arrows or WASD, to fly. Your saucer fires on its own.",
      "Swap between the wide Giggle gun and the heavy Grumble gun with the round button, X or Shift. Some wishes are tough against one gun.",
      "Catch the light that wishes drop. It dives at the nearest bear or building under you, and every kind of wish hits differently: darts, sugar bombs, acid rain, deep freeze, stampedes.",
      "Only your light can wreck what the bears build. Watch for the “!” before cannons fire, and the flashing column before a rainbow tower beams.",
      "Spend your glow in the Toy Chest between sectors on gun upgrades and spare saucers.",
      "2 Player: one planet, one phone. Each time the saucer blows up, hand it to the other player. Most bodies wins.",
    ],
    media: [
      { type: 'image', src: '/proto/media/plush-panic/shot-gameplay.jpg', alt: 'Plush Panic — the bears build homes and cannons while wishes fall' },
      { type: 'image', src: '/proto/media/plush-panic/shot-title.jpg', alt: 'Plush Panic — title screen' },
      { type: 'image', src: '/proto/media/plush-panic/shot-plead.jpg', alt: 'Plush Panic — a bear pleads from the planet' },
      { type: 'image', src: '/proto/media/plush-panic/shot-boss.jpg', alt: 'Plush Panic — the Forever Scarf coiled round the moon' },
    ],
  },
  {
    slug: 'trickle-down',
    title: 'Trickle Down',
    tags: ['Pixel-art arcade shooter', '2 player', 'Phone sideways'],
    blurb: "A Sunday-funnies satire. Mabel the waitress and Rudy the bike courier take a cork popgun to the fat cats: literal cats in top hats who burst into coins that rain down on the street. Four jobs at a bank, a country club, Wall Street and a charity gala, ending with the Big Cheese himself, while a cop in the company limo sweeps the street with a spotlight.",
    howToPlay: [
      "Tap or click to shoot. Reload with the Reload button or R.",
      "Tap the dumpster or the golf cart (or press Space) to hide. You're safe from pink slips and the spotlight, but you can't shoot while hidden.",
      "Smokes are your health: you start with 5. Fat cats throw pink slips, lawyers serve subpoenas, hedge hogs steal smokes and bulls trample you. Shoot slips and subpoenas out of the air. At zero, the run is over.",
      "If the limo's spotlight catches you, or you shoot the limo, you're busted. Bribe the cop with smokes (the price goes up each time) or donuts.",
      "Every limo has a fat cat in the sunroof worth a big jackpot. From job 2 he ducks, and a shot while he's down hits the limo.",
      "Golden parachutes are bonus cash. Don't hit the mail carrier: he's union.",
      "2 Player: Rudy joins by the bench. He shoots on the right half of the screen or with WASD + F, and hides with E or by tapping his spot.",
    ],
    media: [
      { type: 'image', src: '/proto/media/trickle-down/shot-gameplay.jpg', alt: 'Trickle Down — the Big Cheese at the charity gala' },
      { type: 'image', src: '/proto/media/trickle-down/shot-title.jpg', alt: 'Trickle Down — title screen' },
      { type: 'image', src: '/proto/media/trickle-down/shot-pops.jpg', alt: 'Trickle Down — Pops outside Greed & Sons Bank' },
      { type: 'image', src: '/proto/media/trickle-down/shot-wallstreet.jpg', alt: 'Trickle Down — the bull run on Wall Street' },
    ],
  },
  {
    slug: 'varmint-solutions',
    title: 'Varmint Solutions',
    tags: ['Pixel-art arcade shooter', '2 player', 'Phone sideways'],
    blurb: "Wade and Lonnie run a two-man pest control outfit out of a trailer park. They have a pellet gun and a couch to hide behind, and every critter in the neighborhood is after their smokes. Four jobs at two locations, each with a quota of critters to clear, while the constable keeps an eye out.",
    howToPlay: [
      "Tap or click to shoot. Reload with the Reload button or R.",
      "Tap the couch (or press Space) to hide. You're safe from critters and from the constable's flashlight, but you can't shoot while hidden.",
      "Smokes are your health: you start with 5. Raccoons steal them, dogs knock you over, skunks spray you, bulls gore you. At zero, the run is over.",
      "If the constable's flashlight catches you, or you shoot his cruiser, you're busted. Bribe him with smokes (the price goes up each time) or donuts.",
      "A raccoon on the cop car's roof is a cash jackpot. Just don't hit the car.",
      "2 Player: Lonnie joins by the kiddie pool. He shoots on the right half of the screen or with WASD + F, and hides with E or by tapping the pool.",
    ],
    media: [
      { type: 'image', src: '/proto/media/varmint-solutions/shot-gameplay.jpg', alt: 'Varmint Solutions — gameplay' },
      { type: 'image', src: '/proto/media/varmint-solutions/shot-title.jpg', alt: 'Varmint Solutions — title screen' },
      { type: 'image', src: '/proto/media/varmint-solutions/shot-dolores.jpg', alt: 'Varmint Solutions — Dolores has a job' },
      { type: 'image', src: '/proto/media/varmint-solutions/shot-raccoons.jpg', alt: 'Varmint Solutions — raccoons at Lot 4' },
    ],
  },
  {
    slug: 'kosher-butcher',
    title: 'Kosher Butcher',
    studio: 'Kosher Pixels',
    downloads: [
      { label: 'Windows (.zip, 38 MB)', href: '/proto/downloads/KosherButcher-0.54-windows.zip' },
      { label: 'Android (.apk, 57 MB)', href: '/proto/downloads/KosherButcher-0.54.apk' },
    ],
    tags: ['Shop sim', 'Real kashrut rules', 'Portrait / touch'],
    blurb: "Run a kosher butcher shop. Sharpen and check your knife, perform shechita, break the animal down for the day's orders, and kasher the meat before closing. The boss calls out every step, and every mistake earns a lecture: the reason from the real rule, plus where to look it up in the Shulchan Aruch.",
    howToPlay: [
      "Built for phones in portrait. On PC, mouse clicks act as taps. The boss tells you what to do at every step.",
      "Sharpen the knife on the whetstone, then check the edge with a fingernail.",
      "Shechita: pick the right bracha, cut in the marked place in one smooth stroke, hang it by the back legs, let it drain, then check the knife.",
      "Cutting room: split each side between the 12th and 13th ribs and cut the forequarter primals to fill today's orders.",
      "Kashering: soak, salt both sides, rinse 3 times. The soak and the salt run on the shop clock, so wait or go do other work. Anything still kashering at closing is lost.",
      "Order tray: tap a piece, then tap the order it goes to. Deliver, or get another cow.",
      "Tap any underlined word to see what it means. The Book lists every rule with its sources.",
    ],
    media: [
      { type: 'image', src: '/proto/media/kosher-butcher/shot-title.jpg', alt: 'Kosher Butcher — title screen' },
      { type: 'image', src: '/proto/media/kosher-butcher/shot-mom-loan.jpg', alt: 'Kosher Butcher — Mom lends you $600' },
      { type: 'image', src: '/proto/media/kosher-butcher/shot-pick-animal.jpg', alt: 'Kosher Butcher — choosing cow, lamb or chickens' },
      { type: 'image', src: '/proto/media/kosher-butcher/shot-tools-table.jpg', alt: 'Kosher Butcher — the boss at the tools table' },
    ],
  },
  {
    slug: 'the-shamir',
    title: 'The Shamir',
    studio: 'Kosher Pixels',
    tags: ['Digging', 'Upgrade loop', 'Phone first'],
    blurb: "A digging game from the old story. The hoopoe carries the Shamir, the worm that cuts stone, and drops it into the rock. Dig routes, collect sparks and gem stones, then return to the nest to upgrade.",
    howToPlay: [
      "Pick where to dig in the nest, then Dive. The hoopoe flies across: tap (or click, or Space) to drop the Shamir.",
      "The worm crawls toward your finger or mouse and cracks any rock it touches. WASD / arrows steer it from the keyboard.",
      "Glowing fault lines chain-crack when you bite them. Space spends a Split charge.",
      "Esc pauses, or calls the hoopoe early. Back at the nest, spend what you dug up on Upgrades.",
      "Backtick (`) opens the tuning panel and cheats.",
    ],
    media: [
      { type: 'image', src: '/proto/media/the-shamir/shot-title.jpg', alt: 'The Shamir — title screen' },
      { type: 'image', src: '/proto/media/the-shamir/shot-nest.jpg', alt: "The Shamir — the hoopoe's nest: where to dig" },
      { type: 'image', src: '/proto/media/the-shamir/shot-new-helper.jpg', alt: 'The Shamir — a new helper: seeds' },
    ],
    note: 'Music is left out of this web copy.',
  },
  {
    slug: 'maccabees',
    title: 'Maccabees',
    studio: 'Kosher Pixels',
    tags: ['Match-3', 'Battles', 'Chanukah'],
    blurb: "Modi'in, 167 BCE. Match your shepherds, farmers, recruits and kohanim to win each battle, through Modi'in, Beth Horon and Emmaus to Jerusalem, where the win shows the Temple rededicated.",
    howToPlay: [
      "Match your people to win the battle. Match through the enemy and they lay down their arms and join you, right where they stand.",
      "Start with the short training rounds (one new thing each), or skip straight to Modi'in.",
      "Tap the dreidel button to see what each blessing does.",
      "On the title screen you can switch the enemy between the Seleucid Greeks and Rome.",
    ],
    media: [
      { type: 'image', src: '/proto/media/maccabees/shot-title.jpg', alt: 'Maccabees — title screen' },
      { type: 'image', src: '/proto/media/maccabees/shot-training.jpg', alt: 'Maccabees — training round 1: match three' },
    ],
  },
  {
    slug: 'chanukiah-snap',
    title: 'Chanukiah Snap',
    studio: 'Kosher Pixels',
    tags: ['Puzzle', 'Tap to slide', '13 levels'],
    blurb: "Slide the pigs and broken columns out of the Temple, then rebuild the chanukiah piece by piece. Light a new night every level.",
    howToPlay: [
      "Clear the Temple: tap a piece and it slides off the way it faces, if nothing blocks it.",
      "Then gold chanukiah pieces fly in. A piece flies until it hits something, and snaps in only if it stops on an empty spot of its own shape. Otherwise it bumps.",
      "Finish with no bumps for 3 flames.",
      "Stuck? Press Hint.",
    ],
    media: [
      { type: 'image', src: '/proto/media/chanukiah-snap/shot-level-1.jpg', alt: 'Chanukiah Snap — level 1, clear the Temple' },
      { type: 'image', src: '/proto/media/chanukiah-snap/shot-levels.jpg', alt: 'Chanukiah Snap — title and level select' },
    ],
  },
  {
    slug: 'one-big-klub',
    title: 'One. Big. Klub.',
    tags: ['3D action', 'Korean folklore', 'Combo combat'],
    blurb: "A 3D third-person action game rooted in Korean folklore. You play a Dokkaebi with a club. This prototype is the combat core: movement and lock-on, light and heavy strings with finishers, air juggles, parries, and magic gems socketed into the Klub. It will become a roguelite where the goblin dies again and again and is always brought back, because of his deal to collect souls.",
    howToPlayHeading: 'Controls',
    howToPlay: [
      "Keyboard + mouse or controller. Move with WASD (hold Shift to run), camera on the mouse, Space to jump, Ctrl to roll.",
      "Left mouse is a light attack, right mouse is a heavy. Hold the third heavy to charge it.",
      "Finishers: Light → Heavy launches, Light ×2 → Heavy sweeps, Light ×3 → Heavy slams. In the air, Heavy is a Slam Down.",
      "Middle mouse locks on, scroll wheel switches target. Q parries: watch enemies lean back and turn red, then parry as the hit lands.",
      "E throws magic, 1 / 2 switch it, Tab opens the Klub to socket gems.",
    ],
    media: [
      { type: 'image', src: '/proto/media/one-big-klub/shot-title.jpg', alt: 'One. Big. Klub. — title screen' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-where-to.jpg', alt: 'One. Big. Klub. — choosing where to go with the Jeoseung Saja (browser build)' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-combat.jpg', alt: 'One. Big. Klub. — combat in The Clearing' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-start.jpg', alt: 'One. Big. Klub. — starting pickups' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-saja.jpg', alt: 'One. Big. Klub. — the Jeoseung Saja' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-combo.jpg', alt: 'One. Big. Klub. — new combo: Big Swoosh' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-gem.jpg', alt: 'One. Big. Klub. — socketing a Fire Gem into the Klub' },
      { type: 'image', src: '/proto/media/one-big-klub/shot-death.jpg', alt: 'One. Big. Klub. — Down You Go: souls caught this run' },
    ],
    note: "The browser build uses Godot's simpler web renderer, so lighting and fog look flatter than on PC. Plays best with a controller or keyboard and mouse.",
  },
  {
    slug: 'coin-flipper',
    title: 'Coin Flipper',
    tags: ['Balatro-inside', 'Cookie Clicker-outside', 'Tiddlywinks'],
    blurb: "Collect and flip to win! Conquer your neighborhood by beating out the competition in a high-scoring, combo-rich game of flipping.",
    howToPlay: [
      "Click a coin with your striker to make a shot. A middle touch is a short hop, an edge touch is a long drive. One click and it's airborne.",
      "Land on the marked scoring zones — bare table pays nothing and wears your coin's value down (High → Med → Low).",
      "Use A / D to switch which coin under the striker flips, and right-click to aim a pocket trick (call a zone, tack a coin down). Esc puts an aimed trick back in your pocket.",
      "Beat each kid's meter to conquer their turf, then work your way across the whole neighborhood map.",
    ],
    media: [
      { type: 'video', src: '/proto/media/coin-flipper/demo.mp4' },
      { type: 'image', src: '/proto/media/coin-flipper/shot-hopscotch.png', alt: 'Coin Flipper — Hopscotch Court match' },
      { type: 'image', src: '/proto/media/coin-flipper/shot-psst-new-kid.png', alt: 'Coin Flipper — Tutorial Tommy dialog' },
      { type: 'image', src: '/proto/media/coin-flipper/shot-neighborhood.png', alt: 'Coin Flipper — the neighborhood map' },
    ],
  },
  {
    slug: 'beaver-necromancer',
    title: 'Beaver Necromancer',
    tags: ['Necromancer Sim', 'Beaver Sim', 'Vampire Survivor'],
    blurb: "Create your horde, build your dam, defeat the damn industrial developers! Level up and utilize your surroundings in order to defeat your enemies, but when that's not enough you can always resort to Demonic Rituals.",
    howToPlay: [
      "Move with WASD / Arrow keys.",
      "Your circle of influence follows you. Any salmon caught inside it rises as an undead fish and heals you.",
      "Your undead gather wood and build the dam automatically. Tap an undead to open a slow-mo job wheel and set it to GATHER or DEFEND.",
      "Drag a box to select a group of your undead, or drag over a stream to mark a dam site (narrow = cheap, wide = slow to build).",
      "Stand on the dam and press F to release the river down the one open path, wiping out the industrial camp at the end of it. Rebuild and repeat until every camp is flooded.",
      "Hit SPACE once Frenzy is charged to call the whole horde to your side. When things get desperate, demonic rituals are on the table.",
    ],
    media: [
      { type: 'video', src: '/proto/media/beaver-necromancer/demo.mp4' },
      { type: 'image', src: '/proto/media/beaver-necromancer/shot-title.png', alt: 'Beaver Necromancer — title screen' },
      { type: 'image', src: '/proto/media/beaver-necromancer/shot-boon.png', alt: 'Beaver Necromancer — choose a boon' },
      { type: 'image', src: '/proto/media/beaver-necromancer/shot-objective.png', alt: 'Beaver Necromancer — early objective, Dam Level 1' },
      { type: 'image', src: '/proto/media/beaver-necromancer/shot-dam7.png', alt: 'Beaver Necromancer — the horde swarms at Dam Level 7' },
      { type: 'image', src: '/proto/media/beaver-necromancer/shot-dam9.png', alt: 'Beaver Necromancer — defending Dam Level 9' },
    ],
  },
  {
    slug: 'music-mayhem',
    title: 'Musical Mayhem',
    tags: ['Band manager', 'Rhythm', 'Roguelite runs'],
    blurb: "You are the manager and hiring force behind your band. Create your musical sound, develop your musicians, collect gear, and get paid. Sometimes you go to the audience, and sometimes the audience comes to you! But you always hit them with all you've got.",
    howToPlay: [
      "Pick a performer (each has a specialty) and a starting genre — matching your performer's element gives a +15% bonus.",
      "Move with WASD. Play your five band slots with Space, J, K, L, and ; — timing a press on the beat's strike gives a PERFECT.",
      "Leveling up allows you to hire band members and buy gear to build out your line-up.",
      "In between runs, go to the Green Room to spend your earnings on permanent upgrades and gear.",
      "Backstage (the Pause screen), drag a slot to rearrange your line-up, or tick Auto to let a slot play itself. Esc pauses, M mutes.",
      "Practice Mode can be found within the Pause/Backstage menu.",
    ],
    media: [
      { type: 'video', src: '/proto/media/music-mayhem/demo.mp4' },
      { type: 'image', src: '/proto/media/music-mayhem/shot-title.png', alt: 'Musical Mayhem — pick your performer and style' },
      { type: 'image', src: '/proto/media/music-mayhem/shot-audition.png', alt: 'Musical Mayhem — audition and gear shop' },
      { type: 'image', src: '/proto/media/music-mayhem/shot-nice-hire.png', alt: 'Musical Mayhem — practice prompt after a new hire' },
      { type: 'image', src: '/proto/media/music-mayhem/shot-topdown-blue.png', alt: 'Musical Mayhem — on stage gameplay' },
      { type: 'image', src: '/proto/media/music-mayhem/shot-topdown-green.png', alt: 'Musical Mayhem — on stage gameplay, later set' },
      { type: 'image', src: '/proto/media/music-mayhem/shot-crowd.png', alt: 'Musical Mayhem — The Opening Act, crowd approval' },
    ],
  },
];

type StudioTab = {
  id: string;
  name: string;
  intro: string;
};

// A game with no `studio` belongs to Shmoo Games.
const STUDIOS: StudioTab[] = [
  {
    id: 'shmoo-games',
    name: 'Shmoo Games',
    intro: 'Game prototypes I make on my own.',
  },
  {
    id: 'kosher-pixels',
    name: 'Kosher Pixels',
    intro: 'Kosher Pixels makes Jewish games.',
  },
];

const studioOf = (g: Game) => (g.studio === 'Kosher Pixels' ? 'kosher-pixels' : 'shmoo-games');

export default function ProtoIndex() {
  const [tab, setTab] = useState(STUDIOS[0].id);

  // Keep the tab in the URL (#kosher-pixels) so a link can open it directly.
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.replace('#', '');
      if (STUDIOS.some((t) => t.id === h)) setTab(h);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);

  const pick = (id: string) => {
    setTab(id);
    history.replaceState(null, '', `#${id}`);
  };

  const studio = STUDIOS.find((t) => t.id === tab) ?? STUDIOS[0];
  const shown = games.filter((g) => studioOf(g) === studio.id);
  const playableCount = shown.filter((g) => g.playable !== false).length;

  return (
    <div className={`${poppins.variable} ${jetBrainsMono.variable} min-h-screen bg-[#1b2838] text-gray-100`}>
      <Head>
        <title>Prototype Lab — Samuel Shmoo Bigus</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <TabNav />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-36 sm:pt-32 pb-20">
        <header className="mb-8 sm:mb-10">
          <h1 className="text-3xl sm:text-5xl font-light mb-3 sm:mb-4">Prototype Lab</h1>
          <div role="tablist" className="flex gap-2 border-b border-[#2a475e] mb-5">
            {STUDIOS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => pick(t.id)}
                className={`px-4 py-2 -mb-px text-sm sm:text-base border-b-2 transition-colors ${
                  tab === t.id
                    ? 'border-[#66c0f4] text-white'
                    : 'border-transparent text-[#acb2b8] hover:text-white'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <p className="text-sm sm:text-base text-[#acb2b8] max-w-2xl">
            {studio.intro} {playableCount} playable builds.
          </p>
          <div className="mt-5 max-w-2xl border-l-4 border-[#e5a00d] bg-[#e5a00d]/10 px-4 py-3 rounded-r">
            <p className="text-sm sm:text-base text-white font-medium mb-1">Everything here is a work in progress.</p>
            <p className="text-sm sm:text-base text-[#acb2b8]">
              These are early prototypes for friends and family to playtest and have fun with. Expect bugs, placeholder
              art and things that change from week to week. If something breaks or you have an idea, tell me with the
              feedback form at the bottom of the page.
            </p>
          </div>
        </header>

        <div className="space-y-10 sm:space-y-14">
          {shown.map((game) => (
            <section key={game.slug} className="border border-[#2a475e] rounded-lg p-5 sm:p-8 bg-[#16202d]">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                <h2 className="text-2xl sm:text-3xl font-light text-white">
                  {game.title}
                  <span className="ml-3 align-middle text-xs font-medium px-2 py-0.5 rounded bg-[#e5a00d]/20 text-[#e5a00d]">
                    WIP
                  </span>
                </h2>
                {game.playable === false ? (
                  <span className="inline-block px-3 py-2 border border-[#2a475e] text-[#acb2b8] text-xs sm:text-sm rounded">
                    {game.status ?? 'Not playable yet'}
                  </span>
                ) : (
                  <a
                    href={`/proto/${game.slug}`}
                    className="inline-block px-4 py-2 bg-[#4C6B22] hover:bg-[#6AA621] text-white text-sm sm:text-base font-medium rounded transition-colors"
                  >
                    ▶ Play
                  </a>
                )}
              </div>

              <div className="mb-4">
                <ProtoCarousel items={game.media} />
              </div>

              <MobileDetails desktopOpen>
                <div className="flex flex-wrap gap-2 mb-4">
                  {game.tags.map((tag) => (
                    <span key={tag} className="px-2 py-1 sm:px-3 sm:py-1 bg-[#67c1f533] rounded text-xs sm:text-sm text-[#66c0f4]">
                      {tag}
                    </span>
                  ))}
                </div>

                <p className="text-sm sm:text-base text-[#acb2b8] mb-5">{game.blurb}</p>

                {game.downloads && game.downloads.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 mb-5">
                    <span className="text-xs sm:text-sm uppercase tracking-wide text-[#66c0f4] mr-1">Download</span>
                    {game.downloads.map((d) => (
                      <a
                        key={d.href}
                        href={d.href}
                        download
                        className="inline-block px-3 py-1.5 border border-[#4C6B22] hover:bg-[#4C6B22] text-white text-xs sm:text-sm rounded transition-colors"
                      >
                        ⬇ {d.label}
                      </a>
                    ))}
                  </div>
                )}

                <div>
                  <h3 className="text-sm sm:text-base uppercase tracking-wide text-[#66c0f4] mb-2">{game.howToPlayHeading ?? 'How to play'}</h3>
                  <ul className="list-disc pl-4 sm:pl-5 space-y-1.5 text-sm sm:text-base text-[#acb2b8]">
                    {game.howToPlay.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                  {game.note && <p className="text-xs sm:text-sm text-[#5d7a99] mt-4">{game.note}</p>}
                </div>
              </MobileDetails>
            </section>
          ))}
        </div>

        <footer className="mt-16 sm:mt-20 pt-10 border-t border-[#2a475e] text-center">
          <h2 className="text-2xl sm:text-3xl font-light text-white mb-2">Thanks for playing!!</h2>
          <p className="text-sm sm:text-base text-[#acb2b8] mb-1">Samuel Shmoo Bigus</p>
          <p className="text-sm sm:text-base text-[#66c0f4] mb-10">{studio.name}</p>

          <FeedbackForm />
        </footer>
      </main>
    </div>
  );
}
