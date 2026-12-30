// Turns a plain-English card description into Scryfall oracle tags + ordinary filters.
// build.mjs inlines this file into the page, so keep it free of imports.

export const STOP = new Set(('a an the of to in on at is are be been it its this that these those which who whom with and or but for from by as i me my '
  + 'you your yours they their them card cards some any all each every something thing things stuff like want wants need find show give gives given get gets getting '
  + 'lets let can could will would may when whenever where if then into onto has have having do does also other another one up out so make makes making '
  + 'kind type sort effect effects ability abilities good best magic mtg deck decks commander edh please search looking while during until than just only').split(' '));
const IRREG = { dies: 'die', died: 'die', dying: 'die', death: 'die', dead: 'die', lands: 'land', elves: 'elf', wolves: 'wolf', drew: 'draw', drawn: 'draw', stolen: 'steal',
  leaves: 'leave', dealt: 'deal', cast: 'cast', lost: 'lose', loss: 'lose', exiled: 'exile', countered: 'counter', copies: 'copy', copied: 'copy', plus: 'plus', loses: 'lose' };
export function stem(w) {
  if (IRREG[w]) return IRREG[w];
  if (w.length <= 3) return w;
  let s = w.replace(/'s$/, '').replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^su])s$/, '$1');
  const t = s.replace(/(ing|ed|er)$/, '');
  if (t !== s && t.length >= 3 && /[aeiouy]/.test(t)) s = t.replace(/([^lsz])\1$/, '$1');
  return s.length > 4 ? s.replace(/e$/, '') : s;
}
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'");
export const words = s => (norm(s).match(/[+-]\d+\/[+-]\d+|[a-z][a-z']*|\d+/g) || []);
export const stems = s => words(s).filter(w => !STOP.has(w)).map(stem);
export function terms(s) {            // single words plus neighbouring pairs
  const w = stems(s), out = [...w];
  for (let i = 1; i < w.length; i++) out.push(w[i - 1] + ' ' + w[i]);
  return out;
}

// Player language -> tag. Checked in order; a matched phrase is used up, so specific entries come first.
const PERM = 'creatures?|artifacts?|enchantments?|lands?|planeswalkers?|permanents?';
const A = "(?:(?:a|an|the|your|another|target|all|any|each|every|one|two|more|other|nonland|opponents?'?s?|enemy|their|of|or|up to) )*";
const one = s => s.replace(/s$/, '');
export const CONCEPTS = [
  [/(?:board ?wipes?|sweepers?|wraths?|mass removal)[a-z ]*(?:only|just)[a-z ]*opponents?(?: creatures?| stuff| board)?|(?:board ?wipes?|sweepers?|wraths?)[a-z ]*(?:not|except|keeps?|spares?|doesn't)[a-z ]*(?:my|mine|your)[a-z ]*/, 'sweeper-one-sided'],
  [/(?:sacrifice|sac)s? [a-z ]*(?:for free|for no mana|without paying(?: mana)?|at no cost)/, 'free-sacrifice-outlet'],
  [/(?:punish(?:es)?|hurts?|damages?|stops?|prevents?|hates?) (?:an |each |my |all )*(?:opponents?|players?|people|everyone|them)[a-z ]*?draw(?:s|ing)?(?: extra)?(?: cards?)?|(?:when|whenever) (?:an? )?opponents? draws?(?: a)?(?: cards?)?/, 'draw-hate'],
  [/(?:punish(?:es)?|stops?|prevents?|hates?)[a-z ]*(?:from |for )?(?:search(?:es|ing)?|tutor(?:s|ing)?)(?: their)?(?: library| libraries| decks?)?/, 'hate-tutor'],
  [/(?:stops?|prevents?|keeps?)[a-z ]*(?:from )?cast(?:ing)?[a-z ]*?(?:(?:on|during) (?:my|your) turn)|(?:opponents? )?(?:can't|can ?not) cast(?: spells?)? (?:on|during) (?:my|your) turn/, 'hate-off-turn-cast'],
  [/(?:only )?(?:one|1) spell (?:each|per|a) turn|limits?[a-z ]*spells?[a-z ]*(?:each|per|a) turn/, 'rule-of-law'],
  [/(?:stops?|prevents?|keeps?)[a-z ]*(?:from )?cast(?:ing)?(?: spells?)?|(?:opponents? )(?:can't|can ?not) cast(?: spells?)?/, 'prevent-cast'],
  [/(?:exiles?|exiling) [a-z ]*(?:until|as long as) [a-z ]*?(?:leaves(?: the battlefield)?|remains?[a-z ]*|dies)|o[- ]?rings?|oblivion rings?/, 'banish'],
  [/(?:turns?|makes?)[a-z ]*creatures?[a-z ]*(?:into )?(?:a )?\d\/\d[a-z' ]*|(?:loses?|removes?|strips?|no) (?:all )?(?:of )?(?:its |their |a creature's )?abilities/, 'humble'],
  [/(?:swaps?|exchanges?|trades?) (?:control of )?(?:creatures?|permanents?|control)[a-z ]*/, 'exchange-control'],
  [/(?:swaps?|exchanges?|sets?)[a-z' ]*life totals?|life totals? becomes?/, 'set-life-total'],
  [/soul sisters?|gains? (?:\w+ )?life (?:when|whenever)[a-z ]*creatures? enters?[a-z ]*?(?=battlefield|[ ,])(?:battlefield)?/, 'soul-warden-ability'],
  [/protection from (?:a )?colou?rs?|gives? protection/, 'gives-protection'],
  [/(?:one[- ]sided|asymmetrical) (?:board ?)?(?:wipes?|sweepers?|wraths?)/, 'sweeper-one-sided'],
  [/(?:board ?|mass ?)(?:wipes?|removal|clears?)|sweepers?|wraths?|(?:destroy|kill|exile|damage)s?(?: to)? (?:all|every|each)(?: other)? (?:creatures?|nonland permanents?|permanents?)|wipes? the board/, 'sweeper'],
  [/mass land (?:destruction|denial)|mld/, 'mass-land-denial'],
  [/land (?:destruction|removal)|(?:destroy|kill)s? (?:a |target |an opponent's )?(?:nonbasic )?lands?/, 'removal-land'],
  [new RegExp(`(?:whenever |when )?${A}creatures? (?:you control |i control )?(?:dies|die|dying|is put into a graveyard).{0,40}?(?:opponents? (?:loses?|lose)|drains?)[a-z ]*?(?:life|opponents?|$)`), 'blood-artist-ability'],
  [/blood artists?|aristocrats? (?:payoffs?|drains?)/, 'blood-artist-ability'],
  [/(?:when|if) (?:it|this|this creature) dies|dies triggers?/, 'death-trigger-self'],
  [new RegExp(`(?:whenever|when|if) ${A}creatures? (?:you control |i control )?(?:dies|die)|death triggers?|creatures? dying`), 'death-trigger'],
  [/free sac(?:rifice)? outlets?/, 'free-sacrifice-outlet'],
  [/sac(?:rifice)? outlets? for (creatures?|artifacts?|lands?|enchantments?)/, m => 'sacrifice-outlet-' + one(m[1])],
  [/sac(?:rifice)?[- ]outlets?/, 'sacrifice-outlet'],
  [/(?:make|force)s? (?:an |each |target |your )?(?:opponents?|players?) (?:to )?sac(?:rifice)?[a-z ]*?(?:creatures?|permanents?)?|edicts?|(?:opponents?|players?) sacrifices?(?: a creature)?/, 'removal-sacrifice'],
  [new RegExp(`(?:sacrifice|sacrifices|sacrificing|sac) ${A}(creatures?|artifacts?|lands?|enchantments?|tokens?)`), m => 'sacrifice-outlet-' + one(m[1])],
  [/(?:whenever|when) (?:you|i) sacrifice[a-z ]*|sacrifice payoffs?/, 'your-sacrifice-matters'],
  [/counter(?:s|ing)? (?:target |a |an )?(?:activated |triggered )?(?:or (?:activated|triggered) )?abilit(?:y|ies)|stifles?/, 'counterspell-ability'],
  [/counter(?:s|ing)? (?:target |a |an )?(noncreature|creature|instant|sorcery) spells?/, m => 'counterspell-' + m[1]],
  [/soft counter(?:spell)?s?|counters?[a-z ]*unless[a-z ]*pays?(?: \d+)?/, 'counterspell-soft'],
  [/counter ?(?:spells?|magic)|counter(?:s|ing)? (?:target |a |an |any |opponents?'? )?spells?/, 'counterspell'],
  [/(?:can't|can ?not) be countered|uncounterable/, 'hate-counterspell'],
  [/(?:double|doubles|doubling) (?:the |my |your |all )*(?:number of )?(?:\+1\/\+1 )?counters?|counter doublers?/, 'counter-doubler'],
  [/(?:double|doubles|doubling|extra|more) tokens?|token doublers?/, 'token-doubler'],
  [/(?:double|doubles|doubling|multipl(?:y|ies)) (?:the |all |your )?damage|damage doublers?/, 'damage-multiplier'],
  [/(?:double|doubles|doubling|copy|copies|extra) (?:the |your )?(?:etb |triggered |death |enters )?(?:triggers?|triggered abilit(?:y|ies))|trigger doublers?/, 'trigger-doubler'],
  [/(?:double|doubles|doubling|triple|increases?|more) (?:the |your )?mana|mana doublers?/, 'mana-increaser'],
  [/(?:steal|take|gain)s? (?:temporary )?control[a-z ]*until end of turn|threaten effects?|act of treason|temporar(?:y|ily) (?:steal|theft|control)[a-z ]*/, 'threaten'],
  [new RegExp(`(?:steal|steals|stealing|take control of|takes control of|gain control of|gains control of|theft of) ${A}(creatures?|artifacts?|lands?|planeswalkers?|permanents?)`), m => 'theft-' + one(m[1])],
  [/(?:cast|play|steal)s? (?:spells?|cards?)?[a-z ]*?(?:from )?(?:opponents?'?s?|other players'?|their) (?:spells?|cards?|deck|library|hand|graveyard)/, 'theft-cast'],
  [/steals?|stealing|theft|gains? control/, 'theft'],
  [/(?:mass|all)[a-z ]*reanimat\w+|return all creatures[a-z ]*battlefield/, 'mass-reanimation'],
  [/reanimat\w+ lands?|lands? from (?:your |my |the )?graveyard to (?:the )?(?:battlefield|play)/, 'reanimate-land'],
  [/reanimat\w+ artifacts?|artifacts? from (?:your |my |the )?graveyard to (?:the )?(?:battlefield|play)/, 'reanimate-artifact'],
  [/reanimat\w+(?: creatures?)?|(?:returns?|puts?|brings?)?(?: back)? ?(?:a |target )?creatures?(?: cards?)?(?: back)? from (?:your |my |the |a )?graveyard (?:in)?to (?:the )?(?:battlefield|play)|bring(?:s|ing)? (?:back )?(?:dead )?creatures back/, 'reanimate-creature'],
  [/(?:play|plays|playing) lands? from (?:your |my |the )?graveyard/, 'crucible-of-worlds'],
  [/(?:cast|play)(?:s|ing)? (?:spells?|cards?|things|creatures?|permanents?)?[a-z ]*from (?:your |my |the )?graveyard/, 'gives-castable-from-graveyard'],
  [/(?:cast|play)(?:s|ing)? (?:spells?|cards?|things|creatures?|lands?)?[a-z ]*from (?:the )?(?:top of )?(?:your |my |the )?(?:library|deck)/, 'gives-castable-from-library'],
  [/(?:returns?|gets?|puts?|brings?)?(?: back)? ?(?:a |an |target |any )?(creature|artifact|enchantment|land|instant|sorcery|planeswalker|permanent)s?(?: cards?)?(?: or \w+)?(?: back)? from (?:your |my |the )?graveyard(?: (?:back )?to (?:your |my )?hand)?/, m => 'regrowth-' + m[1]],
  [/regrowths?|(?:cards? )?from (?:your |my |the )?graveyard(?: back)? to (?:your |my )?hand|recursion/, 'recursion'],
  [/graveyard hate|exiles? (?:a |target |all |each |an opponent's |cards from )*graveyards?/, 'hate-graveyard'],
  [/fill(?:s|ing)? (?:up )?(?:your|my|the) (?:own )?graveyard|self[- ]?mill|mills? (?:myself|yourself|my own|your own|me|you)(?: deck| library)?/, 'mill-self'],
  [/mills? (?:your |my |an |target |each |the )?opponents?|mill (?:decks?|win)/, 'mill-opponent'],
  [/mill(?:s|ing)?/, 'mill'],
  [/(?:search(?:es)?|look)(?: your library)? for (?:a |any )?basic lands?|fetch(?:es)? (?:a )?basics?|basic land tutors?/, 'tutor-land-basic'],
  [/tutors? (?:for |up )?(?:a |an |any )?(creature|artifact|land|planeswalker|enchantment|instant|sorcery|equipment|aura)s?|(?:search|searches|searching)(?: your library)?(?: for)? (?:a |an |any )?(creature|artifact|land|planeswalker|enchantment|instant|sorcery|equipment|aura)s?|(creature|artifact|land|planeswalker|enchantment|equipment|aura) tutors?/, m => 'tutor-' + (m[1] || m[2] || m[3])],
  [/tutors?|(?:search|searches|searching) (?:your|my) (?:library|deck)(?: for (?:a |any )?card)?/, 'tutor'],
  [/land ramp|ramps? lands?|puts? (?:extra |more )?lands? (?:from[a-z ]*)?(?:on|in)to (?:the )?(?:battlefield|play)/, 'land-ramp'],
  [/(?:play|plays|playing) (?:an )?(?:extra|additional|more|multiple) lands?(?: (?:each|per|every|a) turn)?|(?:extra|additional) land ?drops?/, 'play-additional-land'],
  [/mana (?:dorks?|creatures?)|creatures? that (?:taps? for|makes?|adds?|produces?) mana/, 'mana-dork'],
  [/mana rocks?|artifacts? that (?:taps? for|makes?|adds?|produces?) mana/, 'mana-rock'],
  [/rituals?/, 'ritual'], [/mana sinks?/, 'mana-sink'],
  [/ramp(?:s|ing)?/, 'ramp'],
  [/landfall|(?:when|whenever)[a-z ]*lands? (?:enters?|comes?)[a-z ]*?(?:battlefield|play|$)|(?:when|whenever) (?:i|you) play (?:a )?lands?/, 'landfall'],
  [/(?:reduces?|cheapen|cheapens|reducing)[a-z ]*(?:costs?)|cost reduc\w+|(?:spells?|creatures?|cards?)[a-z ]*costs? (?:\d )?less|makes?[a-z ]*(?:spells?|creatures?|cards?|things) cheaper/, 'cost-reducer'],
  [/(?:spells?|creatures?|cards?|things)[a-z ]*costs? (?:\d )?more|(?:spells?|creatures?)[a-z ]*more expensive/, 'cost-increaser'],
  [/stax/, 'tax'], [/pillow ?forts?|(?:discourages?|stops?|prevents?|taxe?s?)[a-z ]*(?:from )?attack(?:s|ing|ers)?(?: me| you)?/, 'pillowfort'],
  [/hate ?bears?/, 'hatebear'],
  [/free spells?|(?:cast|casts|casting)[a-z ]*(?:for free|without paying)[a-z ]*?(?:mana cost|$)/, 'free-cast-another'],
  [/(?:sneaks?|cheats?|puts?) (?:a |big |huge |large )*creatures?(?: from (?:your |my )?hand)? (?:in|on)?to (?:play|the battlefield)/, 'sneak-creature'],
  [/extra turns?|(?:take|takes) (?:an )?(?:extra|another|additional) turns?/, 'extra-turn'],
  [/(?:extra|additional|another|multiple) (?:combats?|attack)(?: phases?| steps?)?/, 'extra-combat-phase'],
  [/(?:blinks?|flickers?|blinking|flickering) (?:itself|self)|flickers itself/, 'flicker-self'],
  [/(?:blinks?|flickers?|blinking|flickering) (?:a |target |your |my |all )*(creature|artifact|permanent|land|enchantment)s?/, m => 'flicker-' + m[1]],
  [/blinks?|flickers?|blinking|flickering/, 'flicker'],
  [/(?:opponents?|enemy|each player|target player|players?) (?:to )?discards?(?: (?:a |their )?(?:cards?|hand))?|(?:make|makes|force|forces)[a-z ]*discards?(?: cards?)?|discard spells?/, 'discard'],
  [/discard outlets?|discard(?:s|ing)? (?:my|your)(?: own)?(?: cards?| hand)?/, 'discard-outlet'],
  [/(?:when|whenever) (?:i|you) discard[a-z ]*|discard payoffs?/, 'self-discard-matters'],
  [/loot(?:s|ing|ers?)?|draws?(?: a cards?)?(?:,)? (?:and )?then discards?(?: a card)?/, 'loot'],
  [/rummag(?:e|es|ing)|discards?(?: a cards?)?(?:,)? (?:and |to )?(?:then )?draws?(?: a card)?/, 'rummage'],
  [/wheels?(?: effects?)?|(?:everyone|each player) discards[a-z ]*draws? (?:seven|7)[a-z ]*/, 'wheel'],
  [/cantrips?/, 'cantrip'],
  [/impulse draws?|(?:exiles? )?(?:cards? from )?(?:the )?top (?:card )?(?:of (?:your |my )?library )?(?:and )?(?:you )?may play (?:it|them)[a-z ]*|impulsive draws?/, 'impulsive-draw'],
  [/pay(?:s|ing)? life[a-z ]*?(?:to )?draws?(?: cards?)?|draws?(?: cards?)? (?:for|by paying) life/, 'life-for-cards'],
  [/(?:when|whenever) (?:i|you) draws?(?: (?:a |your )?(?:second )?cards?)?|draw payoffs?/, 'draw-matters'],
  [/(?:repeatable|repeatedly|every turn|each turn)[a-z ]*draws?(?: a)?(?: cards?)?|(?:card )?draw engines?|draws?(?: an?)?(?: extra)?(?: cards?)? (?:every|each) turn/, 'draw-engine'],
  [/(?:draws?|drawing) (?:\w+ )?(?:extra |more )?cards?|card draw|draws?/, 'draw'],
  [/card advantage/, 'card-advantage'],
  [/scry(?:s|ing)?/, 'scry'], [/surveil(?:s|ing)?/, 'surveil'],
  [/gives? (?:a |an |my |your |target |all |other )*(?:creatures? )?(?:you control )?(double strike|first strike|deathtouch|flash|flying|haste|hexproof|indestructible|lifelink|menace|reach|shroud|trample|vigilance|ward|skulk)/, m => 'gives-' + m[1].replace(' ', '-')],
  [/(?:creatures?|team|board) (?:gains?|gets?|have|has) (double strike|first strike|deathtouch|flash|flying|haste|hexproof|indestructible|lifelink|menace|reach|shroud|trample|vigilance|ward|skulk)/, m => 'gives-' + m[1].replace(' ', '-')],
  [/gives?[a-z ]*(?:unblockable|can't be blocked)|makes?[a-z ]*unblockable/, 'gives-unblockable'],
  [/(?:is |are )?unblockable|(?:can't|can ?not) be blocked/, 'unblockable'],
  [/overruns?/, 'overrun'],
  [/anthems?|(?:buff|pump|boost)s? (?:all |my |your |the )*(?:creatures|team|board)|(?:all |my |your |other )*creatures (?:you control )?gets? \+\d\/\+\d/, 'anthem'],
  [/combat tricks?/, 'combat-trick'],
  [/(?:puts?|gives?|adds?|distributes?|gains?)[a-z ]*\+1\/\+1 counters?[a-z ]*?(?:each|all|every)[a-z ]*?creatures?/, 'gives-p1-p1-counters-to-all'],
  [/\+1\/\+1 counters? (?:matters?|payoffs?)/, 'p1-p1-counters-matter'],
  [/\+1\/\+1 counters?/, 'gives-p1-p1-counters'], [/-1\/-1 counters?/, 'gives-m1-m1-counters'],
  [/proliferat(?:e|es|ing)/, 'repeatable-proliferate'],
  [/(?:creates?|makes?|making|creating|generates?)[a-z ]*treasures?(?: tokens?)?|treasure (?:makers?|generators?)/, 'repeatable-treasures'],
  [/(?:creates?|makes?|making|creating|generates?)[a-z ]*food(?: tokens?)?/, 'repeatable-food'],
  [/(?:creates?|makes?|making|creating|investigates?)[a-z ]*clues?(?: tokens?)?|investigates?/, 'repeatable-clues'],
  [/(?:creates?|makes?|making|creating|generates?)[a-z0-9/ ]*tokens?|token (?:makers?|generators?)|go(?:es)? wide/, 'repeatable-creature-tokens'],
  [/(?:prevent|deny|stop|no)(?:s|ing)? (?:opponents?'? )?(?:from )?(?:life ?gain|gain(?:ing)? life)|(?:can't|can ?not) gain life|life ?gain hate/, 'hate-lifegain'],
  [/(?:when|whenever) (?:i|you) gain life|life ?gain payoffs?/, 'lifegain-matters'],
  [/drain(?:s|ing)?(?: (?:each |my |your |target )?(?:opponents?|life))*/, 'drain-life'],
  [/(?:gains?|gaining) (?:\w+ )?life|life ?gain/, 'lifegain'],
  [/group hug|helps? (?:everyone|all players)/, 'group-hug'],
  [/group slug|(?:hurts?|punish(?:es)?|damages?) (?:everyone|all players|each player)/, 'group-slug'],
  [/pingers?|pings?/, 'pinger'],
  [/(?:deals? )?(?:\d+ |x )?damage to (?:a |target |each |any )?(creature|planeswalker)s?/, m => 'burn-' + m[1]],
  [/(?:deals? )?(?:\d+ |x )?damage to (?:a |target |each |any |an |my |your )*(?:opponent|player)s?/, 'burn-player'],
  [/(?:deals? )?(?:\d+ |x )?damage to any target/, 'burn-any'],
  [/burn(?: spells?)?|direct damage/, 'burn'],
  [/(?:opponents?|each opponent|players?) loses? (?:\w+ )?life/, 'opponent-loses-life'],
  [/fogs?|prevents? (?:all )?combat damage/, 'fog'],
  [/fight(?:s|ing)?(?: (?:a |another |target )?creatures?)?|bite spells?/, 'removal-fight'],
  [/exile[- ](?:based )?removal|exiles? (?:a |target |an )?(?:creatures?|permanents?)/, 'removal-exile'],
  [/(?:destroy|kill|remove)s? (?:a |an |target |any )*(creature|artifact|enchantment|planeswalker|permanent)s?|(creature|artifact|enchantment|planeswalker) (?:removal|destruction|hate)/, m => 'removal-' + (m[1] || m[2])],
  [/(?:bounces?|returns?)[a-z ]*(?:permanents?|creatures?|artifacts?|lands?)[a-z ]*to (?:(?:its|their|your|the|my|an) )?(?:owner'?s?'? |opponent'?s? )?hands?|bounces?|bouncing/, 'bounce'],
  [/spot removal|kill spells?/, 'spot-removal'], [/removal/, 'removal'],
  [/(?:sav(?:e|es|ing)|protects?|protecting) (?:my |your |a |all )*(?:creatures?|board|team|commander)|protection spells?/, 'protects-creature'],
  [new RegExp(`(?:copy|copies|copying|clones?|duplicates?) ${A}(creature|artifact|enchantment|land|instant|sorcery|legendary|token|permanent spell|spell|ability)s?`), m => 'copy-' + m[1].replace(' ', '-')],
  [/clones?|copy effects?/, 'copy-creature'],
  [/untaps? (?:a |an |all |target |your |my )*(creature|artifact|land|permanent)s?/, m => 'untapper-' + m[1]],
  [/(?:doesn't|don't|does not) untap|freez(?:e|es|ing)(?: creatures?)?/, 'freeze'],
  [/taps? (?:down )?(?:a |an |all |target |opponents?'? |opposing |enemy )*(creature|artifact|land|permanent)s?/, m => 'tapper-' + m[1]],
  [/alternate win ?con\w*|wins? the game|win ?cons?/, 'alternate-win-condition'],
  [/(?:make|force)s? (?:all |enemy |opponents?'? )*creatures? (?:to )?attack|goads?/, 'force-attacker'],
  [/lures?|must be blocked/, 'force-blocker'],
  [/coin flips?|flips? (?:a )?coins?/, 'coin-flip'], [/dice|rolls? (?:a )?d\d+/, 'dice-roll'],
  [/(?:when|whenever)[a-z ]*(?:attacks?|attacking)/, 'attack-trigger'],
  [/(?:when|whenever)[a-z ]*(?:combat damage|damage to a player)|combat damage triggers?|saboteurs?/, 'saboteur'],
  [/(?:when|whenever) (?:i|you) cast[a-z ]*?(instant|sorcery)[a-z ]*|spell ?slinger(?: payoffs?)?/, 'synergy-instant'],
  [/(?:when|whenever)[a-z ]*creatures? (?:enters?|comes?|etbs?)[a-z ]*?(?:battlefield|play|under your control|$)/, 'creaturefall'],
  [/(?:hand|see|look at)[a-z' ]*(?:opponents?)[a-z' ]*hand|peek at hands?/, 'peek-hand'],
  [/lands? that (?:turns?|becomes?) (?:into )?(?:a )?creatures?|man ?lands?|creature ?lands?/, 'creatureland'],
  [/dual lands?/, 'dual-land'], [/fetch ?lands?/, 'fetchland'], [/utility lands?/, 'utility-land'],
  [/(\w+) (?:tribal|typal|lords?|synergy|kindred)/, m => ['typal-' + stem(m[1]), 'typal-' + m[1], 'synergy-' + m[1], 'synergy-' + one(m[1])]],
  [/(\w+)s? matters?/, m => [m[1] + '-matter', m[1] + '-matters', 'synergy-' + m[1], 'synergy-' + one(m[1])]],
];

const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const COL = { white: 'w', blue: 'u', black: 'b', red: 'r', green: 'g' };
const GUILD = { azorius: 'wu', dimir: 'ub', rakdos: 'br', gruul: 'rg', selesnya: 'gw', orzhov: 'wb', izzet: 'ur', golgari: 'bg', boros: 'rw', simic: 'gu',
  bant: 'gwu', esper: 'wub', grixis: 'ubr', jund: 'brg', naya: 'rgw', abzan: 'wbg', jeskai: 'urw', sultai: 'bgu', mardu: 'rwb', temur: 'gur' };
const TYPES = 'creature artifact enchantment land planeswalker instant sorcery battle equipment aura vehicle saga'.split(' ');
const SUB = ('elf goblin zombie vampire dragon human wizard knight soldier merfolk spirit angel demon dinosaur sliver pirate rogue cleric warrior shaman druid beast cat dog wolf '
  + 'werewolf elemental giant eldrazi phyrexian faerie rat snake spider bird squirrel hydra sphinx god horror construct assassin ninja samurai artificer monk ally treefolk').split(' ');
const KW = 'flying|deathtouch|lifelink|haste|trample|vigilance|flash|hexproof|indestructible|menace|reach|first strike|double strike|ward|defender|cascade|cycling|flashback|convoke|prowess|infect|storm|equip|kicker|undying|persist';
const single = w => ({ sorceries: 'sorcery', elves: 'elf', wolves: 'wolf', werewolves: 'werewolf', faeries: 'faerie', allies: 'ally' }[w] || (w === 'cyclops' ? w : w.replace(/s$/, '')));

export function parse(text, has) {
  let t = ' ' + norm(text).replace(/[.!?;:"()]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const filters = [], concepts = [];
  const add = (label, q) => { if (!filters.some(f => f.q === q)) filters.push({ label, q }); };
  const take = (re, fn) => { let m; while ((m = t.match(re))) { const r = fn(m); t = t.slice(0, m.index) + ' § ' + t.slice(m.index + m[0].length); if (r === false) break; } };
  const n = x => x in NUM ? NUM[x] : +x, N = '(\\d+|zero|one|two|three|four|five|six|seven|eight)';

  // numbers, price, format, rarity
  take(/ (?:for |costs? |costing |priced )?(?:under|below|less than|cheaper than|at most) \$(\d+(?:\.\d+)?)(?= )/, m => add('Under $' + m[1], 'usd<' + m[1]));
  take(/ (?:legal in |in |for )?(standard|pioneer|modern|legacy|vintage|pauper|historic|brawl)(?: legal| format| deck)?(?= )/, m => add(m[1][0].toUpperCase() + m[1].slice(1) + ' legal', 'f:' + m[1]));
  take(/ (?:legal in |in |for |playable in )(?:a |my )?(?:commander|edh)(?: format| deck)?(?= )/, () => add('Commander legal', 'f:commander'));
  take(new RegExp(` (?:(?:for|costs?|costing|with|at|that costs?|mana value|mv|cmc) )*(?:under|less than|below) ${N} mana(?= )`), m => add('Mana value under ' + n(m[1]), 'mv<' + n(m[1])));
  take(new RegExp(` (?:(?:for|costs?|costing|with|at|of|that costs?|mana value|mv|cmc) )*(?:${N}(?: mana)? or (?:less|fewer|under|cheaper)|(?:at most|up to) ${N} mana|(?:mana value|mv|cmc) ?<= ?${N})(?= )`),
    m => { const v = n(m[1] ?? m[2] ?? m[3]); add('Mana value ' + v + ' or less', 'mv<=' + v); });
  take(new RegExp(` (?:(?:for|costs?|costing|with|of|that costs?|mana value|mv|cmc) )*${N}(?: mana)? or (?:more|greater)(?= )`), m => add('Mana value ' + n(m[1]) + ' or more', 'mv>=' + n(m[1])));
  take(new RegExp(` ${N}[- ](?:mana(?= (?:§ )?(?:\\w+ )?(?:${TYPES.join('|')}|instants|sorceries|spell|card|§))|drops?|cost)(?= |s )`), m => add('Mana value ' + n(m[1]), 'mv=' + n(m[1])));
  take(new RegExp(` (?:that )?(?:costs?|costing|mana value|mv|cmc) ${N}(?: mana)?(?! (?:less|more))(?= )`), m => add('Mana value ' + n(m[1]), 'mv=' + n(m[1])));
  take(/ (?:cheap|low[- ]cost|inexpensive)(?= )/, () => add('Cheap (mana value 2 or less)', 'mv<=2'));
  take(/ (mythic|rare|uncommon|common)s?(?: rarity)?(?= )/, m => add(m[1][0].toUpperCase() + m[1].slice(1), 'r:' + m[1]));

  // what the card does
  for (const [re, tag] of CONCEPTS) {
    const r = new RegExp(`(?<=[ ,])(?:${re.source})(?=[ ,])`);
    let guard = 0, m;
    while (guard++ < 4 && (m = t.match(r)) && m[0].trim()) {
      const got = [].concat(typeof tag === 'function' ? tag(m) : tag).find(has);
      if (!got) break;
      if (!concepts.some(c => c.tag === got)) concepts.push({ tag: got, phrase: m[0].trim(), at: m.index });
      t = t.slice(0, m.index) + '§'.repeat(m[0].length) + t.slice(m.index + m[0].length);
    }
  }
  concepts.sort((a, b) => a.at - b.at);

  // colours
  const cn = Object.keys(COL).join('|'), gn = Object.keys(GUILD).join('|');
  const nm = c => c.split('').map(x => Object.keys(COL).find(k => COL[k] === x)).join('-');
  take(new RegExp(` (?:in|for|fits?(?: in)?) (?:a |my |an )*((?:${cn}|${gn})(?:(?:[ ,/-]| and )+(?:${cn}))*) (?:§+ )?(?:commander |edh )?(?:decks?|identity|colou?rs?)(?= )`),
    m => { const c = GUILD[m[1]] || [...new Set((m[1].match(new RegExp(cn, 'g')) || []).map(x => COL[x]))].join(''); add('Fits a ' + nm(c) + ' deck', 'id<=' + c); });
  take(new RegExp(` (${cn}) or (${cn})(?= )`), m => add(m[1] + ' or ' + m[2], `(c:${COL[m[1]]} or c:${COL[m[2]]})`));
  take(new RegExp(` mono[- ]?(${cn})(?= )`), m => add('Mono-' + m[1], 'c=' + COL[m[1]]));
  take(new RegExp(` (${gn})(?= )`), m => add(m[1][0].toUpperCase() + m[1].slice(1) + ' (' + nm(GUILD[m[1]]) + ')', 'c:' + GUILD[m[1]]));
  take(new RegExp(` (${cn})(?:(?:[ /-]| and )(${cn}))?(?= )`), m => { const c = COL[m[1]] + (m[2] ? COL[m[2]] : ''); add(nm(c)[0].toUpperCase() + nm(c).slice(1), 'c:' + c); });
  take(/ colou?rless(?= )/, () => add('Colorless', 'c:c'));

  // card type: only when it names the card itself ("creature that ..."), not a target ("destroy a creature")
  const typeQ = w => TYPES.includes(w) ? 't:' + w : SUB.includes(w) ? 't:' + w : w === 'legendary' || w === 'legend' ? 't:legendary' : w === 'commander' || w === 'general' ? 'is:commander' : w === 'permanent' ? 'is:permanent' : null;
  const filler = new Set('a an the some any find me show give i want need looking for card cards spell spells that is good best big small § or and my with to instant-speed'.split(' '));
  const toks = t.replace(/§+/g, '§').replace(/,/g, ' , ').trim().split(/\s+/);
  const heads = []; let ok = true, sawType = false;
  for (const raw of toks) {
    const w = single(raw), q = typeQ(w);
    if (sawType && /^(that|which|who|with|to|for|when|whenever|and|,|§)$/.test(raw)) break;
    if (q) { heads.push([w, q, raw]); sawType = true; continue; }
    if (raw === 'or' || filler.has(raw)) continue;
    ok = false; break;
  }
  const eat = raw => { t = t.replace(new RegExp(` ${raw}(?= |,)`), ' § '); };
  const cap = w => w[0].toUpperCase() + w.slice(1);
  if (ok && heads.length) {
    if (heads.length > 1 && new RegExp(`${heads[0][2]},? or ${heads[1][2]}`).test(t) || (heads.length === 2 && heads.every(h => /instant|sorcery/.test(h[0]))))
      add(heads.map(h => cap(h[0])).join(' or '), '(' + heads.map(h => h[1]).join(' or ') + ')');
    else heads.forEach(h => add(cap(h[0]), h[1]));
    heads.forEach(h => eat(h[2]));
  } else take(new RegExp(` (?:on|attached to|stapled to) (?:a |an )?(${TYPES.join('|')})s?(?= )`), m => add(cap(m[1]), 't:' + m[1]));
  take(new RegExp(` (?:with|has|have|having) (${KW})(?= |,)`), m => add('Has ' + m[1], 'kw:' + (m[1].includes(' ') ? `"${m[1]}"` : m[1])));
  take(/ instant[- ]speed(?= )/, () => add('Instant or flash', '(t:instant or kw:flash)'));

  return { filters, concepts, rest: t.replace(/§+/g, ' ').replace(/\s+/g, ' ').trim() };
}

// Bookkeeping, joke and design-history tags: fine if named outright, never guessed from wording.
const META = /^(cycle|un|unique|type-errata|type-addition|flavors|french|virtual|vertical|token-errata|day-zero|deprecated|digital|card-names|dnd|40k|alliteration|namesake|punny|triggered-ability|activated-ability|single-|draft|commander-set|intervening|symmetrical|vanity|usg|tmp|white-effect|blue-effect|black-effect|red-effect|green-effect|eponymous|misnomer|fun-ruling|notorious|name-|meme|portmanteau|mixed|multi-character|weaker|bear-with|staple-with|legendary-team|rules-|potentially|front-card|face-commander|keyword-errata|day-night|untracked|unnoted|unprinted|outnumber|rhyming|shares-name|creature-type-name|game-name|real-life|out-of-color|drawback|faux|paper|references|planeswalker-deck|mix-and|quote|anagram|spec-|old-|ce-)|-with-set-|set-mechanic/;

export function createEngine(index) {
  const tags = index.tags, bySlug = new Map(), idf = new Map(), df = new Map();
  for (const t of tags) {
    bySlug.set(t.s, t);
    t.names = [t.s, ...(t.a || [])].map(x => stems(x.replace(/-/g, ' ')));
    t.descW = new Set(stems(t.d || ''));
    t.meta = META.test(t.s);
    for (const w of new Set([...t.names.flat(), ...t.descW])) df.set(w, (df.get(w) || 0) + 1);
    t.prof = new Map(t.p || []);
  }
  for (const [w, c] of df) idf.set(w, Math.log(1 + tags.length / c));
  const weight = w => idf.get(w) ?? 6;

  function rank(text) {
    const q = [...new Set(stems(text))], qt = [...new Set(terms(text))];
    if (!q.length) return [];
    const qSum = q.reduce((s, w) => s + weight(w), 0);
    const tw = qt.map(x => [x, index.idf[x] ?? 0]).filter(x => x[1]);
    const tNorm = Math.hypot(...tw.map(x => x[1])) || 1;
    const out = [];
    for (const t of tags) {
      let name = 0;
      for (const nw of t.names) {
        let hit = 0, tot = 0;
        for (const w of nw) { tot += weight(w); if (q.includes(w)) hit += weight(w); }
        if (hit) name = Math.max(name, 0.55 * hit / qSum + 0.45 * hit / tot);
      }
      let desc = 0; for (const w of q) if (t.descW.has(w)) desc += weight(w);
      desc /= qSum;
      let prof = 0; if (!t.meta) for (const [x, v] of tw) prof += v * (t.prof.get(x) || 0);
      prof /= tNorm;
      let score = 0.6 * name + 0.2 * desc + 0.75 * prof;
      if (!score) continue;
      if (t.meta) score *= 0.45;
      score *= 0.8 + 0.2 * Math.min(1, Math.log10(1 + t.n) / 2.3);
      out.push({ tag: t, score, why: name >= prof && name > 0.2 ? 'tag name' : prof > 0.15 ? 'card wording' : 'tag description' });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  function analyze(text) {
    const p = parse(text, s => bySlug.has(s));
    const picked = p.concepts.map(c => ({ tag: bySlug.get(c.tag), score: 1.5, why: `“${c.phrase}”`, on: true }));
    const seen = new Set(picked.map(x => x.tag.s));
    const restWords = stems(p.rest);
    // Anything the phrase list didn't explain gets its own best guess.
    if (restWords.length > (picked.length ? 1 : 0)) {
      const best = rank(p.rest).filter(r => !seen.has(r.tag.s))[0];
      if (best && best.score > (picked.length ? 0.75 : 0.18)) { picked.push({ ...best, on: true }); seen.add(best.tag.s); }
    }
    const more = rank(p.concepts.map(c => c.phrase).join(' ') + ' ' + p.rest).filter(r => !seen.has(r.tag.s) && r.score > 0.12).slice(0, 14).map(r => ({ ...r, on: false }));
    return { filters: p.filters, tags: [...picked, ...more], rest: p.rest };
  }
  return { analyze, rank, bySlug };
}
