// ─── Live Tuning ────────────────────────────────────────────────────────────
// Every balance number in the game lives here in ONE place, so the Helm Tuning
// admin panel (ftyc-admin.js) can move them without a code change.
//
// How the old constant names keep working: each field declares a `legacy` name
// (e.g. PU_MAX). We install that name as a *getter* on window. The modules that
// used to declare `const PU_MAX = 2` have had that line deleted, so a bare
// `PU_MAX` in their code now falls through to the global getter and reads the
// live tuned value. Nothing else in those modules had to change.
//
// Values are stored per-browser in localStorage. They do NOT travel to other
// players — this is a playtesting bench, not a server config. Once a number
// feels right, Export it from the panel and bake it in as the `def` below so
// everyone gets it.

(function () {
  const KEY = 'ftyc_tune';

  // scale/unit are DISPLAY ONLY — the stored value is always the raw one the
  // game code uses. (World units are 5 m each; see M_PER_UNIT in ftyc-world.js.)
  const GROUPS = [
    {
      id: 'pu', name: '💧 Ocean Drops', icon: '💧',
      note: 'Flotsam bobbing in open water. Spacing and the two wall-clock gates are what keep them rare.',
      fields: [
        { k:'puMax',        legacy:'PU_MAX',            label:'Drops afloat at once',   def:2,      min:0,   max:8,     step:1 },
        { k:'puSpawnGapMs', legacy:'PU_SPAWN_GAP_MS',   label:'Quiet before one appears',def:90000, min:0,   max:600000,step:5000, scale:0.001, unit:'s' },
        { k:'puPickupGapMs',legacy:'PU_PICKUP_GAP_MS',  label:'Quiet after ye take one', def:150000,min:0,   max:900000,step:5000, scale:0.001, unit:'s' },
        { k:'puSpacing',    legacy:'PU_SPACING',        label:'Min gap between drops',  def:300,    min:20,  max:800,   step:10,   scale:5, unit:'m' },
        { k:'puMinD',       legacy:'PU_MIN_D',          label:'Spawn no closer than',   def:110,    min:20,  max:400,   step:5,    scale:5, unit:'m' },
        { k:'puMaxD',       legacy:'PU_MAX_D',          label:'Spawn no further than',  def:260,    min:40,  max:600,   step:5,    scale:5, unit:'m' },
        { k:'puDespawnD',   legacy:'PU_DESPAWN_D',      label:'Cull once past',         def:430,    min:80,  max:1200,  step:10,   scale:5, unit:'m' },
        { k:'puPickupD',    legacy:'PU_PICKUP_D',       label:'Pickup radius',          def:5,      min:2,   max:30,    step:1,    scale:5, unit:'m' },
        { k:'puGustMs',     legacy:'PU_GUST_MS',        label:'Gust bottle lasts',      def:45000,  min:5000,max:180000,step:5000, scale:0.001, unit:'s' },
        { k:'puGustMult',   legacy:'PU_GUST_MULT',      label:'Gust speed multiplier',  def:1.45,   min:1,   max:3,     step:0.05, unit:'×' },
        { k:'puSpuds',      legacy:'PU_SPUDS_PER_CRATE',label:'Spuds per crate',        def:1,      min:1,   max:10,    step:1 },
        { k:'puMaxSpuds',   legacy:'PU_MAX_SPUDS',      label:'Loaded spuds ye can stow',def:1,     min:1,   max:10,    step:1 },
      ],
    },
    {
      id: 'enc', name: '🚩 Hails & encounters', icon: '🚩',
      note: 'How close ye must sail to raise a hail, and how far off before it can fire again.',
      fields: [
        { k:'encTriggerM', legacy:'ENC_TRIGGER_M', label:'Hail range',        def:60,   min:10, max:200,  step:5,    unit:'m' },
        { k:'encRearmM',   legacy:'ENC_REARM_M',   label:'Re-arm distance',   def:130,  min:20, max:400,  step:10,   unit:'m' },
        { k:'encCooldown', legacy:'ENC_COOLDOWN',  label:'Lockout after one', def:8000, min:0,  max:60000,step:1000, scale:0.001, unit:'s' },
      ],
    },
    {
      id: 'ca', name: '🥔 Cannon duel (far battle)', icon: '🥔',
      note: 'The ballistics solver derives reach from these, so the foe stays hittable no matter what ye set. Bigger sway + bigger wind swing = harder to lead.',
      fields: [
        { k:'caHullHP',      label:'Hull pips each side',       def:3,     min:1,    max:8,    step:1 },
        { k:'caHitR',        label:'Hit radius',                def:26,    min:8,    max:70,   step:1,    unit:'px', hint:'Bigger = ye hit more easily, and so does she' },
        { k:'caFoeErr',      label:'Foe aim error',             def:7,     min:0,    max:30,   step:0.5,  unit:'px', hint:'Bigger = the foe shoots worse' },
        { k:'caSkillFoe',    label:'Error ×, pirate foe',       def:1.15,  min:0.2,  max:4,    step:0.05, unit:'×' },
        { k:'caSkillYacht',  label:'Error ×, yacht snob',       def:0.9,   min:0.2,  max:4,    step:0.05, unit:'×' },
        { k:'caFoeSway',     label:'Foe sway',                  def:0.055, min:0,    max:0.20, step:0.005,unit:'of screen' },
        { k:'caPlayerSway',  label:'Yer own sway',              def:0.030, min:0,    max:0.20, step:0.005,unit:'of screen' },
        { k:'caWindAmpMin',  label:'Wind swing, calmest',       def:5,     min:0,    max:25,   step:1,    unit:'kn' },
        { k:'caWindAmpSpan', label:'Wind swing, extra random',  def:7,     min:0,    max:25,   step:1,    unit:'kn' },
        { k:'caReachMargin', label:'Full-power reach margin',   def:0.18,  min:0.02, max:0.60, step:0.02, hint:'How far past the foe a 45°/100 shot lands. Lower = tighter, harder' },
        { k:'caDodgeAcc',    label:'Dodge thrust',              def:0.55,  min:0,    max:2,    step:0.05, unit:'scr/s²', hint:'How hard a swipe or ←/→ shoves yer boat. Scaled by wind + point of sail' },
        { k:'caDodgeTop',    label:'Dodge top speed',           def:0.16,  min:0.02, max:0.6,  step:0.01, unit:'scr/s', hint:'Best-case (beam reach, fresh breeze) sideways speed' },
        { k:'caDodgeRange',  label:'Dodge room',                def:0.07,  min:0,    max:0.2,  step:0.005,unit:'of screen', hint:'How far either side of yer station ye can slip' },
        { k:'caFoeDodge',    label:'Foe dodge chance',          def:0.45,  min:0,    max:1,    step:0.05, hint:'Odds the foe tries to slip a shot that looks like a hit (yacht snobs ×0.6)' },
      ],
    },
    {
      id: 'mb', name: '⚔️ Deck brawl (near battle)', icon: '⚔️',
      note: 'The sword fight. Reach and the tell duration are the two that decide whether it feels fair.',
      fields: [
        { k:'mbReach',      label:'Blade reach',            def:84,   min:30,  max:220, step:2,  unit:'px' },
        { k:'mbHalf',       label:'Deck half-width',        def:330,  min:120, max:700, step:10, unit:'px' },
        { k:'mbHP',         label:'Hit points each side',   def:100,  min:20,  max:300, step:10 },
        { k:'mbSpeed',      label:'Yer footwork',           def:310,  min:80,  max:700, step:10, unit:'px/s' },
        { k:'mbFSpeed',     label:'His footwork',           def:215,  min:60,  max:700, step:5,  unit:'px/s' },
        { k:'mbJumpV',      label:'Jump strength',          def:730,  min:300, max:1400,step:10 },
        { k:'mbGrav',       label:'Gravity',                def:2400, min:800, max:5000,step:100 },
        { k:'mbTellMs',     label:'His tell, pirate',       def:520,  min:120, max:1600,step:20, unit:'ms', hint:'How long ye get to read the attack. Longer = easier' },
        { k:'mbTellYachtMs',label:'His tell, yacht snob',   def:660,  min:120, max:1600,step:20, unit:'ms' },
        { k:'mbBlock',      label:'He blocks yer swing',    def:0.26, min:0,   max:1,   step:0.02, scale:100, unit:'%' },
        { k:'mbBlockEasy',  label:'…yacht snob blocks',     def:0.12, min:0,   max:1,   step:0.02, scale:100, unit:'%' },
        { k:'mbAtkWind',    label:'Yer swing wind-up',      def:95,   min:20,  max:400, step:5,  unit:'ms' },
        { k:'mbAtkActive',  label:'Yer swing active',       def:120,  min:20,  max:400, step:5,  unit:'ms' },
        { k:'mbAtkRec',     label:'Yer swing recovery',     def:200,  min:20,  max:800, step:10, unit:'ms' },
        { k:'mbParryActive',label:'Parry window',           def:300,  min:60,  max:900, step:10, unit:'ms', hint:'Longer = parrying is more forgiving' },
        { k:'mbParryRec',   label:'Parry recovery',         def:270,  min:20,  max:900, step:10, unit:'ms' },
        { k:'mbDmgHit',     label:'Damage, clean hit',      def:14,   min:1,   max:60,  step:1 },
        { k:'mbDmgRiposte', label:'Damage, riposte',        def:26,   min:1,   max:80,  step:1 },
        { k:'mbDmgFoe',     label:'His damage, pirate',     def:18,   min:1,   max:60,  step:1 },
        { k:'mbDmgFoeEasy', label:'His damage, yacht snob', def:14,   min:1,   max:60,  step:1 },
        { k:'mbGapMs',      label:'Gap between his swings', def:420,  min:100, max:2000,step:20, unit:'ms' },
        { k:'mbGapRndMs',   label:'…plus up to',            def:520,  min:0,   max:2000,step:20, unit:'ms' },
      ],
    },
    {
      id: 'lurk', name: '🦑 Lurkers', icon: '🦑',
      note: 'The roaming stranger boats that drift in and out of yer waters. A 4 kn hull covers 60 m/s here, so the \u201cslips away past\u201d ring goes by fast \u2014 the grace window and the pursuit hold are what stop one vanishing mid-turn. \u201cAfloat at once\u201d and \u201cbetween lurkers\u201d together decide how busy the sea feels.',
      fields: [
        { k:'lurkMax',      legacy:'MAX_LURKERS',    label:'Lurkers afloat at once',def:3,      min:0,     max:8,       step:1,     hint:'Each one is a hull in the scene — the only setting here with a real frame-rate cost' },
        { k:'lurkInterval', legacy:'LURK_INTERVAL',  label:'Between lurkers',      def:25000,  min:5000,  max:1200000, step:5000,  scale:0.001, unit:'s' },
        { k:'lurkFirstMs',  legacy:'FIRST_SPAWN_MS', label:'First one after',      def:15000,  min:0,     max:600000,  step:5000,  scale:0.001, unit:'s' },
        { k:'lurkIgnoreMs', legacy:'IGNORE_MS',      label:'Wanders off if ignored',def:180000,min:20000, max:900000,  step:10000, scale:0.001, unit:'s' },
        { k:'lurkMinU',     legacy:'SPAWN_MIN_U',    label:'Spawns no closer than',def:60,     min:10,    max:300,     step:5,     scale:5, unit:'m' },
        { k:'lurkMaxU',     legacy:'SPAWN_MAX_U',    label:'Spawns no further than',def:100,   min:20,    max:400,     step:5,     scale:5, unit:'m' },
        { k:'lurkDespawnU', legacy:'DESPAWN_U',      label:'Slips away past',      def:240,    min:40,    max:1200,    step:10,    scale:5, unit:'m' },
        { k:'lurkGraceMs',  legacy:'LURK_GRACE_MS',  label:'Fair look before she can slip',def:45000, min:0, max:300000, step:5000, scale:0.001, unit:'s' },
        { k:'lurkRetryMs',  legacy:'LURK_RETRY_MS',  label:'Wait after one slips away unmet',def:45000, min:5000, max:600000, step:5000, scale:0.001, unit:'s' },
        { k:'lurkWanderU',  legacy:'WANDER_U',       label:'Wander scatter',       def:40,     min:5,     max:200,     step:5,     scale:5, unit:'m' },
        { k:'lurkYacht',    legacy:'YACHT_CHANCE',   label:'Chance it\'s a yacht',  def:0.45,  min:0,     max:1,       step:0.05,  scale:100, unit:'%' },
      ],
    },
    {
      id: 'fleet', name: '⛵ AI fleet leash', icon: '⛵',
      note: 'Legacy: tuned the two fixed escort boats, which are retired (Dec 2026). No effect now.',
      fields: [
        { k:'aiRoamU',      legacy:'AI_ROAM_U',      label:'How far they roam',      def:240,   min:60,   max:800,    step:20,   scale:5, unit:'m' },
        { k:'aiReanchorU',  legacy:'AI_REANCHOR_U',  label:'Ye sail this far, they follow', def:200, min:60, max:800, step:20, scale:5, unit:'m' },
        { k:'aiReanchorMs', legacy:'AI_REANCHOR_MS', label:'Least time between re-rolls', def:20000, min:5000, max:180000, step:5000, scale:0.001, unit:'s' },
        { k:'aiCatchUp',    legacy:'AI_CATCHUP_MAX', label:'Hardest they will press on', def:3.6, min:1, max:8, step:0.1, unit:'×', hint:'Speed multiplier once a roam radius astern. Below ~2.7 they can never keep up with an 8 kn hull' },
        { k:'aiLeashNm',    legacy:'AI_LEASH_NM',    label:'Hard leash',             def:10,    min:1,    max:60,     step:1,    unit:'nm', hint:'Past this they cannot sail back — re-berthed off yer bow. Only bites after a Sail Anywhere jump' },
      ],
    },
    {
      id: 'loop', name: '🪨 Grounding & unsticking', icon: '🪨',
      note: 'How patient the game is before it kedges a beached AI boat back into open water.',
      fields: [
        { k:'stuckFrames', legacy:'STUCK_FRAMES', label:'Frames embedded in land', def:90,  min:20, max:600,  step:10, scale:0.0167, unit:'s' },
        { k:'blockFrames', legacy:'BLOCK_FRAMES', label:'Frames walled in ashore', def:300, min:60, max:1800, step:20, scale:0.0167, unit:'s' },
      ],
    },
  ];

  const TUNE = {};
  const FIELDS = {};
  GROUPS.forEach(g => g.fields.forEach(f => { f.group = g.id; FIELDS[f.k] = f; TUNE[f.k] = f.def; }));

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      for (const k in raw) if (FIELDS[k] && typeof raw[k] === 'number' && isFinite(raw[k])) TUNE[k] = raw[k];
    } catch (e) { /* corrupt store — defaults stand */ }
  }
  // Only the deltas are persisted, so re-baked defaults reach ye instead of
  // being pinned forever by a stale copy in localStorage.
  function save() {
    const out = {};
    for (const k in TUNE) if (TUNE[k] !== FIELDS[k].def) out[k] = TUNE[k];
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {}
  }
  function set(k, v) {
    const f = FIELDS[k]; if (!f) return;
    v = Math.max(f.min, Math.min(f.max, +v));
    if (!isFinite(v)) return;
    TUNE[k] = v; save();
  }
  function resetGroup(gid) {
    GROUPS.forEach(g => { if (g.id === gid) g.fields.forEach(f => { TUNE[f.k] = f.def; }); });
    save();
  }
  function resetAll() { for (const k in TUNE) TUNE[k] = FIELDS[k].def; save(); }
  function dirtyCount(gid) {
    let n = 0;
    GROUPS.forEach(g => { if (!gid || g.id === gid) g.fields.forEach(f => { if (TUNE[f.k] !== f.def) n++; }); });
    return n;
  }
  // What ye hand back to Sparky to bake in as the new defaults for everyone.
  function exportJSON() {
    const out = {};
    for (const k in TUNE) if (TUNE[k] !== FIELDS[k].def) out[k] = TUNE[k];
    return JSON.stringify(out, null, 2);
  }
  function importJSON(txt) {
    let obj;
    try { obj = JSON.parse(txt); } catch (e) { return 'That is not valid JSON.'; }
    if (!obj || typeof obj !== 'object') return 'That is not a settings object.';
    let n = 0;
    for (const k in obj) {
      if (!FIELDS[k]) continue;
      const v = +obj[k];
      if (!isFinite(v)) continue;
      TUNE[k] = Math.max(FIELDS[k].min, Math.min(FIELDS[k].max, v)); n++;
    }
    save();
    return n ? '' : 'No known settings in that JSON.';
  }
  // Display string for a value — raw units are what the game uses, but metres
  // and seconds are what a human can reason about.
  function fmt(f, v) {
    if (f.scale) {
      const s = v * f.scale;
      const dp = s >= 100 ? 0 : s >= 10 ? 1 : 2;
      return (+s.toFixed(dp)) + (f.unit || '');
    }
    return (+(+v).toFixed(3)) + (f.unit ? ' ' + f.unit : '');
  }

  load();

  // ── Legacy constant names → live globals ─────────────────────────────────
  // The modules no longer declare these; the bare identifier resolves here.
  GROUPS.forEach(g => g.fields.forEach(f => {
    if (!f.legacy) return;
    Object.defineProperty(window, f.legacy, {
      configurable: true, enumerable: false,
      get() { return TUNE[f.k]; },
    });
  }));

  window.TUNE = TUNE;
  window.FTYC_TUNE = { GROUPS, FIELDS, TUNE, set, save, resetGroup, resetAll, dirtyCount, exportJSON, importJSON, fmt, KEY };
})();
