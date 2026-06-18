(() => {
'use strict';

const TAU = Math.PI * 2;
const COLORS = {
  bg: '#06060c',
  grid: 'rgba(0, 240, 255, 0.035)',
  player: '#00f0ff',
  bullet: '#00f0ff',
  drone: '#ff2d75',
  shooter: '#ffd23f',
  splitter: '#00ff88',
  mini: '#33ffaa',
  tank: '#ff6b1a',
  boss: '#ff0040',
  bossBullet: '#ff3366',
  xp: '#b794f6',
};

const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const angleTo = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);

const BIOME_RING = 1600;
const BIOMES = [
  { id:'void', name:'NEON VOID', bg:'#06060c', grid:'rgba(0,240,255,0.035)', gridSize:50, ambient:'#00f0ff', motif:'stars', ambientRate:0, enemies:['drone','shooter','splitter'], hazard:null },
  { id:'crystal', name:'CRYSTAL CAVERNS', bg:'#0c0612', grid:'rgba(255,45,200,0.05)', gridSize:60, ambient:'#ff2dc8', motif:'crystals', ambientRate:0.4, enemies:['shard','shardbrute','splitter','shooter'], hazard:'spike' },
  { id:'plasma', name:'PLASMA FIELD', bg:'#120a06', grid:'rgba(255,180,40,0.05)', gridSize:55, ambient:'#ffb428', motif:'arcs', ambientRate:0.6, enemies:['wisp','spark','shooter','tank'], hazard:'lightning' },
  { id:'frozen', name:'FROZEN EXPANSE', bg:'#06101a', grid:'rgba(180,230,255,0.06)', gridSize:48, ambient:'#b4e6ff', motif:'snow', ambientRate:0.3, enemies:['frost','iceshard','splitter','tank'], hazard:'ice' },
  { id:'infernal', name:'INFERNAL RIFT', bg:'#160606', grid:'rgba(255,90,40,0.06)', gridSize:52, ambient:'#ff5a28', motif:'embers', ambientRate:0.5, enemies:['ember','cinder','tank','shooter'], hazard:'lava' },
  { id:'singularity', name:'THE SINGULARITY', bg:'#080612', grid:'rgba(180,100,255,0.05)', gridSize:58, ambient:'#b464ff', motif:'rings', ambientRate:0.5, enemies:['leech','singular','splitter','tank'], hazard:'gravity' },
];

const ELEMENTS = ['physical', 'fire', 'cold', 'lightning', 'chaos', 'poison'];
const ELEMENT_COLORS = {
  physical:'#d8d8d8', fire:'#ff6b1a', cold:'#b4e6ff', lightning:'#ffe066', chaos:'#b464ff', poison:'#00ff88',
};
const ITEM_RARITIES = [
  { id:'common', name:'COMMON', color:'#b8b8c8', mult:1.0, stats:1, chance:0.48 },
  { id:'uncommon', name:'UNCOMMON', color:'#00ff88', mult:1.18, stats:2, chance:0.25 },
  { id:'magic', name:'MAGIC', color:'#00f0ff', mult:1.36, stats:2, chance:0.14 },
  { id:'rare', name:'RARE', color:'#ffd23f', mult:1.62, stats:3, chance:0.075 },
  { id:'epic', name:'EPIC', color:'#b794f6', mult:1.95, stats:4, chance:0.035 },
  { id:'legendary', name:'LEGENDARY', color:'#ff6b1a', mult:2.35, stats:5, chance:0.015 },
  { id:'unique', name:'UNIQUE', color:'#ff2d75', mult:2.8, stats:6, chance:0.005 },
];
const GEAR_SLOTS = ['weapon', 'armor', 'boots', 'core'];
const SLOT_NAMES = { weapon:'Weapon', armor:'Armor', boots:'Boots', core:'Core' };
const ACTIVE_SKILLS = {
  blink:{ id:'blink', name:'BLINK', key:'1', cooldown:6, desc:'Dash with brief immunity.', use(){ const p=Game.player; p.x += Math.cos(p.angle)*150; p.y += Math.sin(p.angle)*150; p.invuln = Math.max(p.invuln, 0.75); spawnParticles(p.x,p.y,22,COLORS.player,240,4,0.45); } },
  nova:{ id:'nova', name:'NOVA', key:'2', cooldown:12, desc:'Explode nearby enemies.', use(){ const p=Game.player; for (const e of Game.enemies) if (!e.dead && dist(p.x,p.y,e.x,e.y)<150) e.takeDamage(p.bulletDamage*8, null, p.weaponElement); if (Game.boss&&Game.boss.entered&&dist(p.x,p.y,Game.boss.x,Game.boss.y)<180) Game.boss.takeDamage(p.bulletDamage*4); spawnParticles(p.x,p.y,50,p.elementColor(),360,5,0.65); } },
  aegis:{ id:'aegis', name:'AEGIS', key:'3', cooldown:18, desc:'Limited immunity shield.', use(){ const p=Game.player; p.buffs.shield = Math.max(p.buffs.shield || 0, 3.5); p.energyShield = Math.min(p.maxEnergyShield, p.energyShield + 20); spawnParticles(p.x,p.y,36,'#00f0ff',260,5,0.65); } },
  focus:{ id:'focus', name:'FOCUS', key:'4', cooldown:22, desc:'Short burst of damage and regen.', use(){ const p=Game.player; p.buffs.focus = 7; p.buffs.frenzy = Math.max(p.buffs.frenzy || 0, 4); spawnFloatText(p.x,p.y-36,'FOCUS', '#ffd23f', 22); } },
};
const PASSIVE_NODES = [
  { id:'vital-root', name:'Vital Root', cost:1, desc:'+25 max HP', apply:p=>{ p.maxHealth+=25; p.health+=25; } },
  { id:'iron-skin', name:'Iron Skin', cost:1, req:'vital-root', desc:'+8 armor', apply:p=>{ p.armor+=8; } },
  { id:'juggernaut-plating', name:'Juggernaut Plating', cost:2, req:'iron-skin', desc:'+18 armor, +15 HP', apply:p=>{ p.armor+=18; p.maxHealth+=15; p.health+=15; } },
  { id:'reactive-guard', name:'Reactive Guard', cost:2, req:'juggernaut-plating', desc:'Armor and shield hybrid', apply:p=>{ p.armor+=12; p.maxEnergyShield+=18; p.energyShield+=18; } },
  { id:'ghost-step', name:'Ghost Step', cost:1, desc:'+7% evasion', apply:p=>{ p.evasion+=0.07; } },
  { id:'ward-core', name:'Ward Core', cost:1, req:'ghost-step', desc:'+30 energy shield', apply:p=>{ p.maxEnergyShield+=30; p.energyShield+=30; } },
  { id:'phase-dancer', name:'Phase Dancer', cost:2, req:'ghost-step', desc:'+9% evasion, faster shots', apply:p=>{ p.evasion+=0.09; p.fireRate*=0.93; } },
  { id:'overclocked-ward', name:'Overclocked Ward', cost:2, req:'ward-core', desc:'+45 ES, faster regen', apply:p=>{ p.maxEnergyShield+=45; p.energyShield+=45; } },
  { id:'pyromancy', name:'Pyromancy', cost:1, desc:'Fire bullets, +20% damage', apply:p=>{ p.weaponElement='fire'; p.elementDamage.fire+=0.2; } },
  { id:'storm-call', name:'Storm Call', cost:1, desc:'Lightning bullets, +1 pierce', apply:p=>{ p.weaponElement='lightning'; p.pierce+=1; } },
  { id:'venom-art', name:'Venom Art', cost:1, desc:'Poison bullets, +regen', apply:p=>{ p.weaponElement='poison'; p.regen+=0.7; } },
  { id:'cryoblast', name:'Cryoblast', cost:1, desc:'Cold bullets, +bullet speed', apply:p=>{ p.weaponElement='cold'; p.elementDamage.cold+=0.16; p.bulletSpeed+=70; } },
  { id:'chaos-brand', name:'Chaos Brand', cost:1, desc:'Chaos bullets, +crit bursts', apply:p=>{ p.weaponElement='chaos'; p.elementDamage.chaos+=0.18; p.bulletDamage+=2; } },
  { id:'ember-engine', name:'Ember Engine', cost:2, req:'pyromancy', desc:'Fire damage and burn armor', apply:p=>{ p.elementDamage.fire+=0.26; p.bulletDamage+=2; } },
  { id:'storm-lattice', name:'Storm Lattice', cost:2, req:'storm-call', desc:'Lightning damage and pierce', apply:p=>{ p.elementDamage.lightning+=0.24; p.pierce+=1; } },
  { id:'toxin-loop', name:'Toxin Loop', cost:2, req:'venom-art', desc:'Poison damage and regen', apply:p=>{ p.elementDamage.poison+=0.24; p.regen+=0.8; } },
  { id:'frost-prism', name:'Frost Prism', cost:2, req:'cryoblast', desc:'Cold damage and ward', apply:p=>{ p.elementDamage.cold+=0.24; p.maxEnergyShield+=20; p.energyShield+=20; } },
  { id:'rift-script', name:'Rift Script', cost:2, req:'chaos-brand', desc:'Chaos damage and HP', apply:p=>{ p.elementDamage.chaos+=0.26; p.maxHealth+=18; p.health+=18; } },
  { id:'resist-fire', name:'Ash Ward', cost:1, req:'iron-skin', desc:'+18% fire resist', apply:p=>{ p.resists.fire+=0.18; } },
  { id:'resist-cold', name:'Frost Ward', cost:1, req:'ward-core', desc:'+18% cold resist', apply:p=>{ p.resists.cold+=0.18; } },
  { id:'resist-lightning', name:'Volt Ward', cost:1, req:'phase-dancer', desc:'+18% lightning resist', apply:p=>{ p.resists.lightning+=0.18; } },
  { id:'resist-chaos', name:'Void Ward', cost:2, req:'rift-script', desc:'+20% chaos resist', apply:p=>{ p.resists.chaos+=0.2; } },
  { id:'resist-poison', name:'Venom Ward', cost:1, req:'toxin-loop', desc:'+18% poison resist', apply:p=>{ p.resists.poison+=0.18; } },
  { id:'void-nova', name:'Void Nova', cost:2, req:'pyromancy', desc:'Unlock Nova skill', apply:p=>{ Game.unlockSkill('nova'); } },
  { id:'aegis-tech', name:'Aegis Tech', cost:2, req:'ward-core', desc:'Unlock Aegis skill', apply:p=>{ Game.unlockSkill('aegis'); } },
  { id:'duelist-focus', name:'Duelist Focus', cost:2, req:'storm-call', desc:'Unlock Focus skill', apply:p=>{ Game.unlockSkill('focus'); } },
  { id:'ascendant-loop', name:'Ascendant Loop', cost:3, req:'duelist-focus', desc:'All skills recover faster', apply:p=>{ p.skillHaste = (p.skillHaste || 0) + 0.15; p.bulletDamage+=3; } },
];

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1;

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r:(n >> 16) & 255, g:(n >> 8) & 255, b:n & 255 };
}

function rgbToHex(c) {
  const h = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + h(c.r) + h(c.g) + h(c.b);
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  return rgbToHex({ r:lerp(ca.r, cb.r, t), g:lerp(ca.g, cb.g, t), b:lerp(ca.b, cb.b, t) });
}

function rollRarity(bonus) {
  const shift = bonus || 0;
  let roll = Math.random();
  for (let i = ITEM_RARITIES.length - 1; i >= 0; i--) {
    const r = ITEM_RARITIES[i];
    if (roll < r.chance + shift * (i + 1) * 0.002) return r;
    roll -= r.chance * 0.18;
  }
  return ITEM_RARITIES[0];
}

function randomGear(level, bonus) {
  const rarity = rollRarity(bonus);
  const slot = GEAR_SLOTS[randInt(0, GEAR_SLOTS.length - 1)];
  const element = ELEMENTS[randInt(0, ELEMENTS.length - 1)];
  const item = {
    id:'gear-' + Math.floor(Math.random() * 1e9),
    slot, rarity:rarity.id, rarityName:rarity.name, color:rarity.color,
    element,
    name: rarity.id === 'unique' ? uniqueName(slot, element) : rarity.name + ' ' + element.toUpperCase() + ' ' + SLOT_NAMES[slot],
    stats:{},
    value: Math.floor((8 + level * 3) * rarity.mult),
  };
  const statPool = [
    ['damage', Math.max(1, Math.floor((1 + level * 0.18) * rarity.mult))],
    ['fireRate', +(0.02 * rarity.mult).toFixed(3)],
    ['maxHealth', Math.floor((10 + level * 1.4) * rarity.mult)],
    ['armor', Math.floor((3 + level * 0.5) * rarity.mult)],
    ['evasion', +(0.015 * rarity.mult).toFixed(3)],
    ['energyShield', Math.floor((8 + level) * rarity.mult)],
    ['resist_' + element, +(0.05 * rarity.mult).toFixed(3)],
  ];
  if (slot === 'weapon') statPool.push(['elementDamage_' + element, +(0.08 * rarity.mult).toFixed(3)]);
  if (rarity.id === 'unique') {
    item.uniqueSkill = ['blink','nova','aegis','focus'][randInt(0,3)];
    item.stats['elementDamage_' + element] = 0.18;
  }
  for (let i = 0; i < rarity.stats; i++) {
    const [k, v] = statPool[randInt(0, statPool.length - 1)];
    item.stats[k] = (item.stats[k] || 0) + v;
  }
  return item;
}

function uniqueName(slot, element) {
  const names = {
    weapon:'SINGULAR EDGE', armor:'AURORA CARAPACE', boots:'STARFALL GREAVES', core:'HEART OF THE RIFT',
  };
  return names[slot] + ' OF ' + element.toUpperCase();
}

function formatGearStats(item) {
  const parts = [];
  for (const [k, v] of Object.entries(item.stats)) {
    const label = k.replace('elementDamage_', '+').replace('resist_', 'res ').replace('maxHealth', 'HP').replace('energyShield', 'ES').replace('fireRate', 'fire');
    parts.push(label + ' ' + (typeof v === 'number' && Math.abs(v) < 1 ? Math.round(v * 100) + '%' : '+' + v));
  }
  if (item.uniqueSkill) parts.push('skill ' + ACTIVE_SKILLS[item.uniqueSkill].name);
  return parts.join(' / ');
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const Audio = {
  ctx: null,
  last: {},
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  },
  tone(freq, type, dur, vol, freqEnd) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  },
  noise(dur, vol, filterFreq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  },
  shoot() { this.tone(800, 'square', 0.04, 0.025, 400); },
  hit() {
    if (!this.allow('hit', 0.045)) return;
    this.tone(260, 'triangle', 0.045, 0.018, 140);
  },
  explode() { this.noise(0.25, 0.06, 800); },
  bigExplode() { this.noise(0.6, 0.12, 400); },
  levelup() {
    this.tone(440, 'sine', 0.1, 0.06);
    setTimeout(() => this.tone(660, 'sine', 0.1, 0.06), 80);
    setTimeout(() => this.tone(880, 'sine', 0.15, 0.06), 160);
  },
  damage() { this.tone(150, 'sawtooth', 0.2, 0.08, 50); },
  bossWarn() { this.tone(100, 'sawtooth', 0.5, 0.04, 200); },
  pickup() {
    if (!this.allow('pickup', 0.08)) return;
    this.tone(760, 'sine', 0.032, 0.010, 980);
  },
  lastShotAt: 0,
  softShoot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShotAt < 0.085) return;
    this.lastShotAt = now;
    this.tone(620, 'triangle', 0.028, 0.010, 360);
  },
  allow(id, gap) {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last[id] || -99) < gap) return false;
    this.last[id] = now;
    return true;
  },
};

const Input = {
  keys: {},
  mouse: { x: 0, y: 0, active: false },
  touch: { active: false, sx: 0, sy: 0, dx: 0, dy: 0 },
  init() {
    window.addEventListener('keydown', e => {
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        if (Game.state === 'inventory' || Game.state === 'passives') {
          Game.state = 'playing';
          UI.show('hud');
        } else if (Game.state === 'merchant') {
          Game.activeMerchant = null;
          Game.merchantCooldown = 1.2;
          Game.state = 'playing';
          UI.show('hud');
        } else if (Game.state === 'playing') Game.pause();
        else if (Game.state === 'paused') Game.resume();
      }
      if (Game.player) {
        if (e.key >= '1' && e.key <= '4') {
          const skill = Game.player.activeSkills.find(id => ACTIVE_SKILLS[id].key === e.key);
          if (skill) Game.activateSkill(skill);
        }
        if (e.key.toLowerCase() === 'i') Game.toggleInventory();
        if (e.key.toLowerCase() === 'p') Game.togglePassives();
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    canvas.addEventListener('mousemove', e => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.active = true;
    });
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touch.sx = t.clientX - r.left;
      this.touch.sy = t.clientY - r.top;
      this.touch.active = true;
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touch.dx = (t.clientX - r.left) - this.touch.sx;
      this.touch.dy = (t.clientY - r.top) - this.touch.sy;
    }, { passive: false });
    canvas.addEventListener('touchend', e => {
      e.preventDefault();
      this.touch.active = false;
      this.touch.dx = 0;
      this.touch.dy = 0;
    }, { passive: false });
    window.addEventListener('blur', () => {
      this.keys = {};
      if (Game.state === 'playing') Game.pause();
    });
  },
  getMoveVector() {
    let x = 0, y = 0;
    if (this.keys['w'] || this.keys['arrowup']) y -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) y += 1;
    if (this.keys['a'] || this.keys['arrowleft']) x -= 1;
    if (this.keys['d'] || this.keys['arrowright']) x += 1;
    if (x === 0 && y === 0 && this.touch.active) {
      const mag = Math.hypot(this.touch.dx, this.touch.dy);
      if (mag > 10) { x = this.touch.dx / mag; y = this.touch.dy / mag; }
    }
    const mag = Math.hypot(x, y);
    if (mag > 0) { x /= mag; y /= mag; }
    return { x, y };
  },
};

const particles = [];
const MAX_PARTICLES = 400;

function spawnParticles(x, y, count, color, speed, size, life) {
  speed = speed || 200; size = size || 3; life = life || 0.5;
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) break;
    const a = rand(0, TAU);
    const s = rand(speed * 0.3, speed);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(life * 0.5, life), maxLife: life, color, size: rand(size * 0.5, size) });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.94; p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function renderParticles() {
  for (const p of particles) {
    const a = p.life / p.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const floatTexts = [];
function spawnFloatText(x, y, text, color, size) {
  floatTexts.push({ x, y, text, color: color || '#fff', size: size || 18, life: 1, vy: -50 });
}
function updateFloatTexts(dt) {
  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const f = floatTexts[i];
    f.y += f.vy * dt; f.vy *= 0.94; f.life -= dt;
    if (f.life <= 0) floatTexts.splice(i, 1);
  }
}
function renderFloatTexts() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of floatTexts) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = `bold ${f.size}px Rajdhani, sans-serif`;
    ctx.fillStyle = f.color;
    ctx.shadowBlur = 10; ctx.shadowColor = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}

const screenTexts = [];
function spawnScreenText(x, y, text, color, size, life) {
  screenTexts.push({ x, y, text, color: color || '#fff', size: size || 20, life: life || 1.4, maxLife: life || 1.4, vy: -30 });
}
function updateScreenTexts(dt) {
  for (let i = screenTexts.length - 1; i >= 0; i--) {
    const f = screenTexts[i];
    f.y += f.vy * dt; f.vy *= 0.96; f.life -= dt;
    if (f.life <= 0) screenTexts.splice(i, 1);
  }
}
function renderScreenTexts() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of screenTexts) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = `900 ${f.size}px Orbitron, sans-serif`;
    ctx.fillStyle = f.color;
    ctx.shadowBlur = 16; ctx.shadowColor = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}

class Player {
  constructor() {
    this.x = W / 2; this.y = H / 2;
    this.radius = 14; this.speed = 280;
    this.health = 100; this.maxHealth = 100;
    this.fireRate = 0.18; this.fireTimer = 0;
    this.bulletSpeed = 650; this.bulletDamage = 1;
    this.multishot = 1; this.pierce = 0;
    this.magnetRange = 80; this.regen = 0; this.regenTimer = 0;
    this.angle = 0; this.invuln = 0;
    this.trail = []; this.squash = 1;
    this.upgrades = { rapidfire:0, multishot:0, pierce:0, damage:0, speed:0, vitality:0, magnet:0, regen:0 };
    this.evolution = null; this.appliedEvolutions = new Set();
    this.ricochet = false; this.aoeExplosion = false; this.railgun = false;
    this.phantomTrail = false; this.scatterBurst = false; this.overclock = false;
    this.shotCount = 0; this.aoeRadius = 60;
    this.phantomTimer = 0;
    this.buffs = {};
    this.iceSlip = 0; this.iceVx = 0; this.iceVy = 0;
    this.slowTimer = 0; this.snareResist = 0;
    this.armor = 0; this.evasion = 0; this.energyShield = 0; this.maxEnergyShield = 0; this.energyShieldDelay = 0;
    this.resists = { fire:0, cold:0, lightning:0, chaos:0, poison:0 };
    this.elementDamage = { fire:0, cold:0, lightning:0, chaos:0, poison:0, physical:0 };
    this.weaponElement = 'physical';
    this.activeSkills = ['blink'];
    this.skillCooldowns = {};
    this.skillHaste = 0;
  }
  update(dt) {
    const move = Input.getMoveVector();
    const onIce = Game.isOnIce(this.x, this.y);
    if (this.slowTimer > 0) this.slowTimer -= dt;
    const slowMult = this.slowTimer > 0 ? clamp(0.48 + this.snareResist, 0.48, 1) : 1;
    const moveSpeed = this.speed * slowMult;
    if (onIce) {
      this.iceVx = lerp(this.iceVx, move.x * moveSpeed, 0.04);
      this.iceVy = lerp(this.iceVy, move.y * moveSpeed, 0.04);
      this.x += this.iceVx * dt; this.y += this.iceVy * dt;
    } else {
      this.iceVx *= 0.8; this.iceVy *= 0.8;
      this.x += move.x * moveSpeed * dt;
      this.y += move.y * moveSpeed * dt;
    }

    if (Input.mouse.active && !Input.touch.active) {
      const wx = Input.mouse.x + Game.cam.x - W / 2;
      const wy = Input.mouse.y + Game.cam.y - H / 2;
      this.angle = angleTo(this.x, this.y, wx, wy);
    } else {
      const target = Game.getNearestEnemy(this.x, this.y);
      if (target) this.angle = angleTo(this.x, this.y, target.x, target.y);
    }

    this.squash = lerp(this.squash, (move.x || move.y) ? 0.88 : 1, 0.12);

    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      const fr = this.fireRate * (this.buffs.frenzy ? 0.5 : 1);
      this.fire(); this.fireTimer = fr;
    }

    if (this.regen !== 0) {
      this.regenTimer += dt;
      if (this.regenTimer >= 1) {
        this.regenTimer = 0;
        this.health = clamp(this.health + this.regen, 1, this.maxHealth);
        if (this.regen < 0 && this.health <= 1) { this.health = 0; Game.gameOver(); }
      }
    }
    if (this.invuln > 0) this.invuln -= dt;
    if (this.energyShieldDelay > 0) this.energyShieldDelay -= dt;
    else if (this.energyShield < this.maxEnergyShield) this.energyShield = Math.min(this.maxEnergyShield, this.energyShield + (8 + this.maxEnergyShield * 0.04) * dt);
    for (const id of Object.keys(this.skillCooldowns)) this.skillCooldowns[id] = Math.max(0, this.skillCooldowns[id] - dt);
    if (this.buffs.shield) this.buffs.shield -= dt, this.invuln = Math.max(this.invuln, 0.1);
    for (const k of Object.keys(this.buffs)) if (this.buffs[k] <= 0) delete this.buffs[k];

    if (this.phantomTrail) {
      this.phantomTimer -= dt;
      if (this.phantomTimer <= 0) {
        this.phantomTimer = 0.12;
        Game.phantomTrails.push({ x:this.x, y:this.y, life:0.6, maxLife:0.6, dmg:this.bulletDamage });
      }
    }

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 8) this.trail.shift();
  }
  fire() {
    Audio.softShoot();
    this.shotCount++;
    const spread = this.multishot > 1 ? 0.15 : 0;
    const start = this.angle - spread * (this.multishot - 1) / 2;
    const elementBoost = 1 + (this.elementDamage[this.weaponElement] || 0);
    const dmg = this.bulletDamage * elementBoost * (Game.pactDamageMult || 1) * (this.buffs.berserk ? 3 : 1) * (this.buffs.focus ? 1.35 : 1);
    const pierce = this.pierce;
    const speed = this.bulletSpeed;
    const rail = this.railgun;
    const aoe = this.aoeExplosion;
    const rich = this.ricochet;
    const fireBullet = (a, sx, sy) => Game.bullets.push(new Bullet(
      sx != null ? sx : this.x + Math.cos(a) * this.radius,
      sy != null ? sy : this.y + Math.sin(a) * this.radius,
      Math.cos(a) * speed, Math.sin(a) * speed,
      dmg, pierce, rail, aoe, rich, this.weaponElement
    ));
    for (let i = 0; i < this.multishot; i++) fireBullet(start + spread * i);
    if (this.scatterBurst && this.shotCount % 5 === 0) {
      for (let i = 0; i < 12; i++) fireBullet((i / 12) * TAU);
    }
    if (this.overclock && this.shotCount % 10 === 0) {
      for (let i = 0; i < 8; i++) fireBullet(this.angle + (i - 3.5) * 0.08);
    }
  }
  takeDamage(amount) {
    if (this.invuln > 0 || this.buffs.shield) return;
    if (Math.random() < clamp(this.evasion, 0, 0.55)) {
      spawnFloatText(this.x, this.y - 20, 'EVADE', '#b4e6ff', 16);
      this.invuln = 0.18;
      return;
    }
    const incomingMult = Game.incomingDamageMult || 1;
    const armored = Math.max(1, amount - this.armor * 0.28);
    const maxChunk = Math.max(8, this.maxHealth * (Game.maxHitChunk || 0.24));
    let finalDamage = Math.min(armored * incomingMult, maxChunk);
    if (this.energyShield > 0) {
      const absorbed = Math.min(this.energyShield, finalDamage);
      this.energyShield -= absorbed;
      finalDamage -= absorbed;
    }
    this.energyShieldDelay = 2.4;
    this.health -= finalDamage;
    this.invuln = finalDamage >= this.maxHealth * 0.18 ? 1.0 : 0.8;
    Game.combo = 0;
    Game.shake = Math.max(Game.shake, 10);
    Game.hitPause = 0.08;
    Game.damageFlash = 1;
    Audio.damage();
    spawnParticles(this.x, this.y, 15, COLORS.player, 300, 4, 0.4);
    if (this.health <= 0) { this.health = 0; Game.gameOver(); }
  }
  elementColor() { return ELEMENT_COLORS[this.weaponElement] || COLORS.player; }
  render() {
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * 0.25;
      ctx.fillStyle = COLORS.player;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.radius * (i / this.trail.length), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const flash = this.invuln > 0 && Math.floor(this.invuln * 20) % 2 === 0;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.scale(this.squash, 2 - this.squash);
    ctx.shadowBlur = 20; ctx.shadowColor = COLORS.player;
    ctx.fillStyle = flash ? '#fff' : COLORS.player;
    ctx.beginPath();
    ctx.moveTo(this.radius, 0);
    ctx.lineTo(-this.radius * 0.7, -this.radius * 0.7);
    ctx.lineTo(-this.radius * 0.4, 0);
    ctx.lineTo(-this.radius * 0.7, this.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    ctx.shadowBlur = 0;
  }
}

class Bullet {
  constructor(x, y, vx, vy, damage, pierce, rail, aoe, rich, element) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.radius = rail ? 5 : 4; this.damage = damage; this.pierce = pierce;
    this.rail = !!rail; this.aoe = !!aoe; this.rich = !!rich;
    this.element = element || 'physical';
    this.hitSet = new Set(); this.dead = false; this.trail = [];
    this.life = 2.5;
  }
  update(dt) {
    this.trail.push({ x: this.x, y: this.y });
    const maxTrail = this.rail ? 14 : 5;
    if (this.trail.length > maxTrail) this.trail.shift();
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.life -= dt;
    const m = 80;
    if (this.x < Game.cam.x - W/2 - m || this.x > Game.cam.x + W/2 + m ||
        this.y < Game.cam.y - H/2 - m || this.y > Game.cam.y + H/2 + m || this.life <= 0) {
      if (this.aoe) this.explode();
      this.dead = true;
    }
  }
  explode() {
    spawnParticles(this.x, this.y, 14, '#ffd23f', 280, 5, 0.4);
    Game.shake = Math.max(Game.shake, 4);
    Audio.hit();
    for (const e of Game.enemies) {
      if (e.dead) continue;
      if (dist(this.x, this.y, e.x, e.y) < Game.player.aoeRadius + e.radius) {
        e.takeDamage(this.damage, null, this.element); spawnParticles(e.x, e.y, 4, e.color, 160, 2, 0.25);
      }
    }
    if (Game.boss && Game.boss.entered && !this.hitSet.has(Game.boss)) {
      if (dist(this.x, this.y, Game.boss.x, Game.boss.y) < Game.player.aoeRadius + Game.boss.radius) {
        Game.boss.takeDamage(this.damage);
      }
    }
  }
  tryRicochet() {
    if (!this.rich || this.pierce > 0) return false;
    const target = Game.getNearestEnemy(this.x, this.y, this.hitSet);
    if (!target) return false;
    const a = angleTo(this.x, this.y, target.x, target.y);
    const s = Math.hypot(this.vx, this.vy);
    this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s;
    this.life = Math.max(this.life, 1.2);
    spawnParticles(this.x, this.y, 4, COLORS.bullet, 180, 2, 0.2);
    return true;
  }
  render() {
    const col = this.rail ? '#b794f6' : (ELEMENT_COLORS[this.element] || COLORS.bullet);
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * (this.rail ? 0.6 : 0.35);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.radius * (i / this.trail.length), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = this.rail ? 18 : 12; ctx.shadowColor = col;
    ctx.fillStyle = col;
    if (this.rail) {
      const a = Math.atan2(this.vy, this.vx);
      ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(a);
      ctx.fillRect(-this.radius * 2.5, -this.radius * 0.5, this.radius * 5, this.radius);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, TAU); ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}

class Enemy {
  constructor(x, y, type, eliteCfg) {
    this.x = x; this.y = y; this.type = type;
    this.dead = false; this.hitFlash = 0; this.angle = 0;
    const cfg = {
      drone:     { r:16, s:90,  hp:1, xp:1, sc:10, c:COLORS.drone,    shape:'tri' },
      shooter:   { r:18, s:60,  hp:2, xp:2, sc:25, c:COLORS.shooter,  shape:'diamond' },
      splitter:  { r:20, s:70,  hp:3, xp:3, sc:30, c:COLORS.splitter, shape:'hex' },
      mini:      { r:12, s:130, hp:1, xp:1, sc:15, c:COLORS.mini,     shape:'hex' },
      tank:      { r:30, s:40,  hp:8, xp:5, sc:50, c:COLORS.tank,     shape:'square' },
      shard:     { r:11, s:150, hp:1, xp:2, sc:18, c:'#ff2dc8',       shape:'tri' },
      shardbrute:{ r:28, s:50,  hp:7, xp:5, sc:55, c:'#ff66d4',       shape:'diamond' },
      wisp:      { r:14, s:110, hp:2, xp:3, sc:30, c:'#ffb428',       shape:'diamond' },
      spark:     { r:9,  s:180, hp:1, xp:1, sc:14, c:'#ffe066',       shape:'tri' },
      frost:     { r:26, s:35,  hp:9, xp:6, sc:60, c:'#b4e6ff',       shape:'square' },
      iceshard:  { r:12, s:140, hp:2, xp:2, sc:22, c:'#dff2ff',       shape:'tri' },
      ember:     { r:13, s:120, hp:2, xp:2, sc:22, c:'#ff5a28',       shape:'tri' },
      cinder:    { r:24, s:45,  hp:8, xp:6, sc:55, c:'#ff8c42',       shape:'hex' },
      leech:     { r:15, s:80,  hp:3, xp:4, sc:40, c:'#b464ff',       shape:'diamond' },
      singular:  { r:18, s:100, hp:4, xp:5, sc:45, c:'#c98cff',       shape:'hex' },
      // --- Director counter-enemies ---
      phalanx:   { r:22, s:55,  hp:6, xp:4, sc:45, c:'#9fb8ff',       shape:'pentagon' }, // frontal shield, must be flanked
      snare:     { r:18, s:35,  hp:4, xp:3, sc:35, c:'#7dffd4',       shape:'diamond' },   // web field, slows player
      hollow:    { r:20, s:75,  hp:5, xp:5, sc:50, c:'#5a5a8a',       shape:'hex' },       // phases: only damaged when "missed"
    }[type];
    this.radius = cfg.r; this.speed = cfg.s;
    this.health = cfg.hp; this.maxHealth = cfg.hp;
    this.xp = cfg.xp; this.score = cfg.sc;
    this.color = cfg.c; this.shape = cfg.shape;
    this.resistElement = null;
    if (Game && Game.time > 35 && Math.random() < clamp(0.08 + Game.depth * 0.006, 0.08, 0.32)) {
      this.resistElement = ELEMENTS[randInt(1, ELEMENTS.length - 1)];
    }
    if (type === 'shooter') { this.fireTimer = rand(1, 2); this.keepDist = 250; }
    if (type === 'phalanx') { this.shieldAngle = 0; }       // frontal arc facing the player
    if (type === 'snare')   { this.webTimer = 0; }          // emits slowing web pulses
    if (type === 'hollow')  { this.phaseOn = true; this.phaseTimer = rand(1.5, 3); this.wasHit = false; }
    this.elite = null; this.shieldTimer = 0;
    if (eliteCfg) {
      this.elite = eliteCfg;
      this.radius *= 1.5; this.speed *= eliteCfg.affix === 'fast' ? 1.8 : 1.1;
      this.health = Math.ceil(this.health * 4 * Game.enemyHpMult);
      this.maxHealth = this.health;
      this.xp *= 4; this.score *= 4;
      this.color = eliteCfg.affix === 'fast' ? '#ffd23f' : eliteCfg.affix === 'shielded' ? '#00f0ff' :
        eliteCfg.affix === 'armored' ? '#9fb8ff' : eliteCfg.affix === 'reflector' ? '#ff8cff' :
        eliteCfg.affix === 'vampire' ? '#b464ff' : '#ff00ff';
    } else {
      this.health = Math.ceil(this.health * Game.enemyHpMult);
      this.maxHealth = Math.max(this.maxHealth, this.health);
    }
  }
  update(dt) {
    const px = Game.player.x, py = Game.player.y;
    const d = dist(this.x, this.y, px, py);
    this.angle = angleTo(this.x, this.y, px, py);
    const spd = this.speed * Game.surgeSpeedMod * (Game.player.buffs.chrono ? 0.4 : 1);

    if (this.type === 'shooter') {
      if (d < this.keepDist) { this.x -= Math.cos(this.angle) * spd * dt; this.y -= Math.sin(this.angle) * spd * dt; }
      else if (d > this.keepDist + 50) { this.x += Math.cos(this.angle) * spd * dt; this.y += Math.sin(this.angle) * spd * dt; }
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = rand(1.5, 2.5);
        const bs = 250;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(this.angle) * bs, Math.sin(this.angle) * bs));
      }
    } else if (this.type === 'wisp') {
      const wob = Math.sin(Game.time * 4 + this.x * 0.01) * 0.8;
      const a = this.angle + wob;
      this.x += Math.cos(a) * spd * dt; this.y += Math.sin(a) * spd * dt;
    } else if (this.type === 'singular') {
      const targetR = 180;
      if (Math.abs(d - targetR) > 30) {
        const dir = d < targetR ? -1 : 1;
        this.x += Math.cos(this.angle) * spd * dir * dt;
        this.y += Math.sin(this.angle) * spd * dir * dt;
      }
      const tang = this.angle + Math.PI / 2;
      this.x += Math.cos(tang) * spd * 0.7 * dt;
      this.y += Math.sin(tang) * spd * 0.7 * dt;
      this.fireTimer = (this.fireTimer || 1.5) - dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = 2;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(this.angle) * 220, Math.sin(this.angle) * 220));
      }
    } else if (this.type === 'phalanx') {
      // Advances slowly, always faces player with its shield arc.
      this.shieldAngle = this.angle;
      const targetD = 120;
      if (d > targetD) { this.x += Math.cos(this.angle) * spd * dt; this.y += Math.sin(this.angle) * spd * dt; }
      else if (d < targetD - 30) { this.x -= Math.cos(this.angle) * spd * 0.6 * dt; this.y -= Math.sin(this.angle) * spd * 0.6 * dt; }
    } else if (this.type === 'snare') {
      // Keeps mid-distance and emits a slowing web field at the player.
      const targetD = 170;
      if (Math.abs(d - targetD) > 25) {
        const dir = d < targetD ? -1 : 1;
        this.x += Math.cos(this.angle) * spd * dir * dt;
        this.y += Math.sin(this.angle) * spd * dir * dt;
      }
      this.webTimer -= dt;
      if (this.webTimer <= 0) {
        this.webTimer = 1.6;
        if (d < 260) {
          Game.player.slowTimer = Math.max(Game.player.slowTimer || 0, 1.2);
          spawnParticles(Game.player.x, Game.player.y, 6, this.color, 80, 2, 0.5);
        }
      }
    } else if (this.type === 'hollow') {
      // Phasing: invulnerable on a cycle, only hittable while its guard is down.
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) { this.phaseOn = !this.phaseOn; this.phaseTimer = this.phaseOn ? rand(1.8, 2.6) : rand(0.9, 1.4); }
      this.x += Math.cos(this.angle) * spd * dt; this.y += Math.sin(this.angle) * spd * dt;
    } else if (this.type === 'goblin') {
      this.angle = angleTo(px, py, this.x, this.y);
      this.x += Math.cos(this.angle) * spd * dt;
      this.y += Math.sin(this.angle) * spd * dt;
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; Game.goblin = null; }
    } else {
      this.x += Math.cos(this.angle) * spd * dt;
      this.y += Math.sin(this.angle) * spd * dt;
    }
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.elite && this.elite.affix === 'shielded') {
      this.shieldTimer += dt;
      if (this.shieldTimer >= 2 && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + this.maxHealth * 0.5 * dt);
      }
    }
  }
  takeDamage(amount, fromAngle, element) {
    if (this.resistElement && element === this.resistElement) {
      amount *= 0.38;
      if (Math.random() < 0.35) spawnFloatText(this.x, this.y - this.radius, 'RESIST', ELEMENT_COLORS[this.resistElement], 13);
    }
    if (this.elite && this.elite.affix === 'armored') amount *= 0.65;
    if (Game.enemyArmor) amount *= clamp(1 - Game.enemyArmor, 0.42, 1);
    if (this.elite && this.elite.affix === 'reflector' && fromAngle != null && Math.random() < 0.22) {
      const a = fromAngle + Math.PI + rand(-0.35, 0.35);
      Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * 260, Math.sin(a) * 260));
    }
    // Phalanx: frontal shield blocks damage coming from its facing arc.
    if (this.type === 'phalanx' && fromAngle != null) {
      let diff = Math.abs(((fromAngle - this.shieldAngle + Math.PI) % TAU) - Math.PI);
      if (diff < 0.9) { // within ~52° of its facing → blocked
        spawnParticles(this.x, this.y, 4, '#9fb8ff', 120, 2, 0.2);
        return;
      }
    }
    // Hollow: invulnerable while its phase guard is up.
    if (this.type === 'hollow' && this.phaseOn) {
      spawnParticles(this.x, this.y, 3, '#8a8acc', 90, 2, 0.2);
      return;
    }
    this.health -= amount; this.hitFlash = 0.1; this.shieldTimer = 0; Audio.hit();
    if (this.health <= 0) this.die();
  }
  die() {
    this.dead = true; Audio.explode();
    spawnParticles(this.x, this.y, this.elite ? 24 : 12, this.color, 250, 4, 0.5);
    Game.shake = Math.max(Game.shake, this.elite ? 6 : 3);
    Game.addScore(this.score); Game.kills++;
    Game.combo++; Game.comboTimer = 3;
    const xpDrop = this.xp + (this.elite ? 2 : 1);
    for (let i = 0; i < xpDrop; i++) Game.orbs.push(new XPOrb(this.x + rand(-15, 15), this.y + rand(-15, 15)));
    if (this.type === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const a = rand(0, TAU);
        Game.enemies.push(new Enemy(this.x + Math.cos(a) * 20, this.y + Math.sin(a) * 20, 'mini'));
      }
    }
    if (this.elite && this.elite.affix === 'splitting') {
      for (let i = 0; i < 2; i++) {
        const a = rand(0, TAU);
        Game.enemies.push(new Enemy(this.x + Math.cos(a) * 25, this.y + Math.sin(a) * 25, this.type));
      }
      spawnFloatText(this.x, this.y, 'SPLIT!', '#ff00ff', 16);
    }
    if (this.elite) spawnFloatText(this.x, this.y, 'ELITE +' + this.score, this.color, 18);
    else spawnFloatText(this.x, this.y, '+' + this.score, this.color, 16);
    const gearChance = (this.elite ? 0.18 : 0.035) + Game.depth * 0.0015 + (this.marked ? 0.12 : 0);
    if (Math.random() < gearChance) Game.loot.push(new GearDrop(this.x + rand(-12, 12), this.y + rand(-12, 12), randomGear(Game.level, this.elite ? 3 : 0)));
    if (Game.rival && !Game.rival.down && this.elite && this.elite.affix === 'vampire') {
      Game.rival.health = Math.min(Game.rival.maxHealth, Game.rival.health + this.maxHealth * 0.08);
    }
  }
  render() {
    if (this.marked) {
      ctx.globalAlpha = 0.65 + Math.sin(Game.time * 8) * 0.2;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.radius + 12, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.elite) {
      ctx.globalAlpha = 0.35 + Math.sin(Game.time * 6) * 0.15;
      ctx.strokeStyle = this.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.radius + 8, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    const color = this.hitFlash > 0 ? '#fff' : this.color;
    ctx.shadowBlur = this.elite ? 22 : 15; ctx.shadowColor = this.color;
    ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = this.elite ? 3 : 2;
    ctx.beginPath();
    const r = this.radius;
    switch (this.shape) {
      case 'tri':
        ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, -r * 0.7); ctx.lineTo(-r * 0.7, r * 0.7); ctx.closePath(); break;
      case 'diamond':
        ctx.moveTo(r, 0); ctx.lineTo(0, -r); ctx.lineTo(-r, 0); ctx.lineTo(0, r); ctx.closePath(); break;
      case 'hex':
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const px = Math.cos(a) * r, py = Math.sin(a) * r; i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.closePath(); break;
      case 'pentagon':
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; const px = Math.cos(a) * r, py = Math.sin(a) * r; i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.closePath(); break;
      case 'square':
        ctx.rect(-r, -r, r * 2, r * 2); break;
    }
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.shadowBlur = 0;

    if (this.type === 'phalanx') {
      ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.shieldAngle);
      ctx.globalAlpha = 0.75; ctx.strokeStyle = '#9fb8ff'; ctx.lineWidth = 4; ctx.shadowBlur = 12; ctx.shadowColor = '#9fb8ff';
      ctx.beginPath(); ctx.arc(0, 0, this.radius + 7, -0.9, 0.9); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }
    if (this.type === 'hollow' && this.phaseOn) {
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#8a8acc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.radius + 9, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (this.maxHealth > 1) {
      const w = this.radius * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(this.x - w / 2, this.y - this.radius - 8, w, 3);
      ctx.fillStyle = this.color;
      ctx.fillRect(this.x - w / 2, this.y - this.radius - 8, w * (this.health / this.maxHealth), 3);
    }
    if (this.resistElement) {
      ctx.globalAlpha = 0.8; ctx.fillStyle = ELEMENT_COLORS[this.resistElement] || '#fff';
      ctx.beginPath(); ctx.arc(this.x + this.radius * 0.55, this.y - this.radius * 0.55, 4, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

class EnemyBullet {
  constructor(x, y, vx, vy) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.radius = 5; this.dead = false;
  }
  update(dt) {
    if (Game.mirrorPulse && Math.floor(Game.time * 2) % 9 === 0) {
      const a = angleTo(this.x, this.y, Game.player.x, Game.player.y);
      const s = Math.hypot(this.vx, this.vy);
      this.vx = lerp(this.vx, Math.cos(a) * s, 0.015);
      this.vy = lerp(this.vy, Math.sin(a) * s, 0.015);
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    const m = 60;
    if (this.x < Game.cam.x - W/2 - m || this.x > Game.cam.x + W/2 + m ||
        this.y < Game.cam.y - H/2 - m || this.y > Game.cam.y + H/2 + m) this.dead = true;
  }
  render() {
    ctx.shadowBlur = 10; ctx.shadowColor = COLORS.bossBullet;
    ctx.fillStyle = COLORS.bossBullet;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

class XPOrb {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = rand(-100, 100); this.vy = rand(-100, 100);
    this.radius = 5; this.dead = false; this.life = Game && Game.unstableXp ? 7 : 15; this.pulse = 0;
  }
  update(dt) {
    this.vx *= 0.92; this.vy *= 0.92;
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.life -= dt; this.pulse += dt * 5;
    if (this.life <= 0) this.dead = true;
    const d = dist(this.x, this.y, Game.player.x, Game.player.y);
    if (d < Game.player.magnetRange) {
      const a = angleTo(this.x, this.y, Game.player.x, Game.player.y);
      const pull = lerp(300, 600, 1 - d / Game.player.magnetRange);
      this.x += Math.cos(a) * pull * dt;
      this.y += Math.sin(a) * pull * dt;
    }
    if (d < Game.player.radius + this.radius) {
      this.dead = true; Game.gainXP(1); Audio.pickup();
      if (Math.random() < 0.45) spawnParticles(this.x, this.y, 1, COLORS.xp, 80, 2, 0.24);
    }
  }
  render() {
    const s = this.radius + Math.sin(this.pulse) * 1.5;
    ctx.shadowBlur = 10; ctx.shadowColor = COLORS.xp;
    ctx.fillStyle = COLORS.xp;
    ctx.beginPath(); ctx.arc(this.x, this.y, s, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

class Goblin {
  constructor(x, y) {
    this.x = x; this.y = y; this.type = 'goblin';
    this.radius = 16; this.speed = 240; this.health = 6; this.maxHealth = 6;
    this.dead = false; this.hitFlash = 0; this.angle = 0; this.life = 12;
    this.color = '#ffd23f'; this.shape = 'star'; this.isGoblin = true;
  }
  update(dt) { Enemy.prototype.update.call(this, dt); }
  takeDamage(amount) { this.health -= amount; this.hitFlash = 0.1; Audio.hit(); if (this.health <= 0) this.die(); }
  die() {
    this.dead = true; Audio.bigExplode(); Game.goblin = null;
    spawnParticles(this.x, this.y, 40, this.color, 380, 5, 0.8);
    Game.shake = Math.max(Game.shake, 10);
    Game.addScore(1000);
    for (let i = 0; i < 18; i++) Game.orbs.push(new XPOrb(this.x + rand(-25,25), this.y + rand(-25,25)));
    spawnFloatText(this.x, this.y, 'TREASURE! +1000', this.color, 24);
  }
  render() {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Game.time * 2);
    const color = this.hitFlash > 0 ? '#fff' : this.color;
    ctx.shadowBlur = 24; ctx.shadowColor = this.color;
    ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath();
    const r = this.radius;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU; const rr = i % 2 === 0 ? r : r * 0.5;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore(); ctx.shadowBlur = 0;
    const w = this.radius * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(this.x - w/2, this.y - this.radius - 8, w, 3);
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - w/2, this.y - this.radius - 8, w * (this.health / this.maxHealth), 3);
  }
}

class RivalCache {
  constructor(x, y, rival) {
    this.x = x; this.y = y; this.radius = 18; this.dead = false;
    this.rival = rival;
    this.pulse = 0; this.life = 24;
    const pool = [
      { id:'overdrive', name:'RIVAL OVERDRIVE', color:'#ff2d75', desc:'+damage and fire rate', apply:p=>{ p.bulletDamage += 1; p.fireRate *= 0.92; } },
      { id:'phaseboots', name:'PHASE BOOTS', color:'#00f0ff', desc:'+speed and dodge room', apply:p=>{ p.speed *= 1.1; p.invuln = Math.max(p.invuln, 1.2); } },
      { id:'voidcore', name:'VOID CORE', color:'#b794f6', desc:'+pierce and magnet', apply:p=>{ p.pierce += 1; p.magnetRange *= 1.25; } },
      { id:'lifeforge', name:'LIFEFORGE', color:'#00ff88', desc:'+max health and regen', apply:p=>{ p.maxHealth += 18; p.health = Math.min(p.maxHealth, p.health + 36); p.regen += 0.5; } },
      { id:'duelist', name:'DUELIST CIRCUIT', color:'#ffd23f', desc:'+projectile and rival resistance', apply:p=>{ p.multishot += 1; Game.rivalDamageTakenMult *= 0.9; } },
    ];
    this.gear = pool[randInt(0, pool.length - 1)];
  }
  update(dt) {
    this.pulse += dt * 5; this.life -= dt;
    if (this.life <= 0) this.dead = true;
    if (dist(this.x, this.y, Game.player.x, Game.player.y) < this.radius + Game.player.radius) this.collect();
  }
  collect() {
    if (this.dead) return;
    this.dead = true;
    this.gear.apply(Game.player);
    Game.powerLevel += 2;
    Game.checkEvolution();
    Game.transmit('RIVAL CACHE', this.gear.name + ' installed.', this.gear.color);
    spawnFloatText(this.x, this.y - 24, this.gear.name, this.gear.color, 20);
    spawnParticles(this.x, this.y, 36, this.gear.color, 320, 5, 0.7);
    Audio.levelup();
  }
  render() {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Game.time * 1.4);
    const r = this.radius + Math.sin(this.pulse) * 3;
    ctx.shadowBlur = 24; ctx.shadowColor = this.gear.color;
    ctx.strokeStyle = this.gear.color; ctx.fillStyle = this.gear.color; ctx.lineWidth = 3;
    ctx.globalAlpha = clamp(this.life / 2, 0.35, 1);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const rr = i % 2 === 0 ? r : r * 0.55;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    ctx.globalAlpha = 0.25; ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Orbitron'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('R', 0, 1);
    ctx.restore(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
}

class GearDrop {
  constructor(x, y, item) {
    this.x = x; this.y = y; this.item = item;
    this.radius = item.rarity === 'unique' ? 16 : 12;
    this.dead = false; this.pulse = 0; this.life = 28;
  }
  update(dt) {
    this.pulse += dt * 5; this.life -= dt;
    if (this.life <= 0) this.dead = true;
    if (dist(this.x, this.y, Game.player.x, Game.player.y) < this.radius + Game.player.radius) this.collect();
  }
  collect() {
    if (this.dead) return;
    if (Game.inventory.length >= Game.inventoryLimit) {
      Game.transmit('GEAR', 'Inventory full. Sell or equip items.', '#ffd23f');
      return;
    }
    this.dead = true;
    Game.inventory.push(this.item);
    Game.transmit('GEAR', this.item.name + ' picked up.', this.item.color);
    spawnFloatText(this.x, this.y - 20, this.item.rarityName, this.item.color, 18);
    UI.updateStatus();
  }
  render() {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Game.time * 1.8);
    const r = this.radius + Math.sin(this.pulse) * 2;
    ctx.shadowBlur = 18; ctx.shadowColor = this.item.color;
    ctx.strokeStyle = this.item.color; ctx.fillStyle = this.item.color; ctx.lineWidth = 2;
    ctx.globalAlpha = clamp(this.life / 2, 0.35, 1);
    ctx.beginPath(); ctx.rect(-r, -r, r * 2, r * 2); ctx.stroke();
    ctx.globalAlpha = 0.22; ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Orbitron'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(this.item.rarityName[0], 0, 1);
    ctx.restore(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
}

class Merchant {
  constructor(x, y) {
    this.x = x; this.y = y; this.radius = 24; this.dead = false; this.pulse = 0;
    this.stock = [randomGear(Game.level + 1, 2), randomGear(Game.level + 2, 4), randomGear(Game.level + 3, 6)];
  }
  update(dt) {
    this.pulse += dt * 3;
    if (dist(this.x, this.y, Game.player.x, Game.player.y) < this.radius + Game.player.radius + 12) {
      Game.openMerchant(this);
    }
  }
  render() {
    ctx.save(); ctx.translate(this.x, this.y);
    const r = this.radius + Math.sin(this.pulse) * 3;
    ctx.shadowBlur = 22; ctx.shadowColor = '#ffd23f';
    ctx.strokeStyle = '#ffd23f'; ctx.fillStyle = 'rgba(255,210,63,0.16)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Orbitron'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
    ctx.restore(); ctx.shadowBlur = 0;
  }
}

class Shrine {
  constructor(x, y) {
    this.x = x; this.y = y; this.radius = 18; this.dead = false;
    this.pulse = 0; this.life = 18;
    const types = [
      { id:'berserk', name:'BERSERK', color:'#ff0040', icon:'⚔', desc:'3x damage' },
      { id:'shield', name:'SHIELD', color:'#00f0ff', icon:'🛡', desc:'Invulnerable' },
      { id:'chronos', name:'CHRONOS', color:'#b794f6', icon:'⏳', desc:'Slow enemies' },
      { id:'frenzy', name:'FRENZY', color:'#ffd23f', icon:'🔥', desc:'2x fire rate' },
    ];
    this.buff = types[randInt(0, types.length - 1)];
  }
  update(dt) {
    this.pulse += dt * 4; this.life -= dt;
    if (this.life <= 0) this.dead = true;
    if (dist(this.x, this.y, Game.player.x, Game.player.y) < this.radius + Game.player.radius) {
      this.activate();
    }
  }
  activate() {
    const p = Game.player;
    if (this.buff.id === 'berserk') p.buffs.berserk = 10;
    if (this.buff.id === 'shield') p.buffs.shield = 6;
    if (this.buff.id === 'chronos') p.buffs.chrono = 8;
    if (this.buff.id === 'frenzy') p.buffs.frenzy = 10;
    this.dead = true; Audio.levelup();
    spawnParticles(this.x, this.y, 30, this.buff.color, 320, 5, 0.7);
    spawnFloatText(this.x, this.y, this.buff.name + '!', this.buff.color, 22);
    Game.shake = Math.max(Game.shake, 8);
  }
  render() {
    const s = this.radius + Math.sin(this.pulse) * 3;
    ctx.save(); ctx.translate(this.x, this.y);
    ctx.globalAlpha = clamp(this.life / 3, 0.3, 1);
    ctx.shadowBlur = 24; ctx.shadowColor = this.buff.color;
    ctx.strokeStyle = this.buff.color; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Game.time;
      const px = Math.cos(a) * s, py = Math.sin(a) * s;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = this.buff.color; ctx.globalAlpha = 0.3;
    ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Rajdhani'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(this.buff.icon, 0, 1);
    ctx.restore(); ctx.shadowBlur = 0;
  }
}

class Hazard {
  constructor(type, x, y) {
    this.type = type; this.x = x; this.y = y; this.dead = false; this.age = 0;
    this.radius = type === 'gravity' ? 110 : type === 'lava' || type === 'ice' ? rand(40, 70) : 26;
    this.life = type === 'lightning' ? 2.5 : 30;
    this.warn = type === 'lightning' ? 1.0 : 0;
    this.pulse = 0;
  }
  update(dt) {
    this.age += dt; this.pulse += dt * 4; this.life -= dt;
    if (this.life <= 0) this.dead = true;
    if (this.type === 'lightning') {
      this.warn -= dt;
      if (this.warn <= 0 && !this.struck) {
        this.struck = true; this.strikeTimer = 0.3;
        Audio.explode(); Game.shake = Math.max(Game.shake, 8);
        spawnParticles(this.x, this.y, 18, '#ffe066', 380, 4, 0.4);
        if (dist(this.x, this.y, Game.player.x, Game.player.y) < this.radius + Game.player.radius) {
          Game.player.takeDamage(15 * Game.threat);
        }
      }
      if (this.struck) { this.strikeTimer -= dt; if (this.strikeTimer <= 0) this.dead = true; }
    } else if (this.type === 'gravity') {
      for (const e of Game.enemies) {
        if (e.dead) continue;
        const d = dist(this.x, this.y, e.x, e.y);
        if (d < this.radius && d > 5) {
          const a = angleTo(e.x, e.y, this.x, this.y);
          e.x += Math.cos(a) * 120 * dt; e.y += Math.sin(a) * 120 * dt;
        }
      }
      const pd = dist(this.x, this.y, Game.player.x, Game.player.y);
      if (pd < this.radius && pd > 5) {
        const a = angleTo(Game.player.x, Game.player.y, this.x, this.y);
        Game.player.x += Math.cos(a) * 80 * dt; Game.player.y += Math.sin(a) * 80 * dt;
      }
    } else if (this.type === 'spike' || this.type === 'lava') {
      if (dist(this.x, this.y, Game.player.x, Game.player.y) < this.radius + Game.player.radius) {
        Game.player.takeDamage((this.type === 'lava' ? 8 : 12) * Game.threat);
      }
    }
  }
  render() {
    ctx.save(); ctx.translate(this.x, this.y);
    const biome = Game.biome.id;
    const col = this.type === 'spike' ? '#ff66d4' : this.type === 'lightning' ? '#ffe066' :
                this.type === 'ice' ? '#b4e6ff' : this.type === 'lava' ? '#ff5a28' : '#c98cff';
    if (this.type === 'lightning' && !this.struck) {
      ctx.globalAlpha = 0.3 + Math.sin(this.pulse * 4) * 0.2;
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (this.type === 'lightning' && this.struck) {
      ctx.shadowBlur = 30; ctx.shadowColor = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -this.radius); ctx.lineTo(0, this.radius); ctx.stroke();
    } else if (this.type === 'ice') {
      ctx.globalAlpha = 0.25 + Math.sin(this.pulse) * 0.08;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.6; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    } else if (this.type === 'gravity') {
      ctx.globalAlpha = 0.25; ctx.strokeStyle = col; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const r = this.radius * (0.4 + i * 0.3) + Math.sin(this.pulse + i) * 8;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.shadowBlur = 14; ctx.shadowColor = col;
      ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      const r = this.radius;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU; const rr = i % 2 === 0 ? r : r * 0.6;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
}

class Boss {
  constructor(type, tier) {
    this.type = type || 'warden';
    this.tier = tier || 0;
    this.mods = Game.makeBossMods(this.type, this.tier);
    this.x = Game.cam.x; this.y = Game.cam.y - H/2 - 120;
    this.radius = 50 + this.tier * 4;
    const baseHP = 100;
    const modHp = this.mods.reduce((mult, mod) => mult * mod.hp, 1);
    const scale = (1 + this.tier * 0.58) * (1 + Game.time / 120) * (1 + Game.powerLevel * 0.14) * (1 + (Game.threat - 1) * 0.55) * modHp;
    this.health = Math.floor(baseHP * scale);
    this.maxHealth = this.health;
    const armorRate = clamp(0.052 - this.tier * 0.001 - Game.bossArmorBonus, 0.026, 0.052);
    this.damageCap = this.tier <= 0 ? Infinity : this.maxHealth * armorRate * (this.hasMod('armored') ? 0.72 : 1);
    this.dead = false; this.hitFlash = 0;
    this.phase = 1; this.phaseFlash = 0;
    this.attackTimer = 0; this.attackPattern = 0;
    this.patternTimer = 5; this.spiralAngle = 0;
    this.moveTimer = 0; this.targetX = this.x; this.targetY = this.y + 220;
    this.entered = false;
    this.summonTimer = 4;
    this.radialTimer = 4;
    this.color = COLORS.boss;
    this.bulletSpeed = (200 + this.tier * 20) * (this.hasMod('overcharged') ? 1.25 : 1);
    this.name = Game.makeBossName(this.type, this.mods);
    UI.updateBossLabel(this.name);
  }
  hasMod(id) { return this.mods.some(mod => mod.id === id); }
  update(dt) {
    if (!this.entered) {
      this.y = lerp(this.y, Game.cam.y - H/2 + 120, 0.05);
      if (Math.abs(this.y - (Game.cam.y - H/2 + 120)) < 2) this.entered = true;
      return;
    }
    this.checkPhase();
    this.moveTimer -= dt;
    if (this.moveTimer <= 0) {
      this.moveTimer = rand(2, 4);
      this.targetX = Game.cam.x + rand(-W/2 + 120, W/2 - 120);
      this.targetY = Game.cam.y - H/2 + rand(70, 220);
    }
    const moveLerp = 0.02 + this.phase * 0.012;
    this.x = lerp(this.x, this.targetX, moveLerp);
    this.y = lerp(this.y, this.targetY, moveLerp);

    this.patternTimer -= dt;
    if (this.patternTimer <= 0) {
      this.patternTimer = Math.max(3, 6 - this.phase);
      this.attackPattern = (this.attackPattern + 1) % 3;
      this.attackTimer = 0;
    }
    this.attackTimer -= dt;
    const pa = angleTo(this.x, this.y, Game.player.x, Game.player.y);
    const bs = this.bulletSpeed * (1 + this.phase * 0.15);

    if (this.hasMod('regenerating') && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + this.maxHealth * 0.0018 * dt * (1 + this.phase * 0.35));
    }
    if (this.hasMod('riftbound') && Math.random() < dt * 0.25) {
      const a = angleTo(this.x, this.y, Game.player.x, Game.player.y) + Math.PI / 2;
      this.x += Math.cos(a) * 90 * dt; this.y += Math.sin(a) * 90 * dt;
    }
    if (this.hasMod('summoning')) {
      this.summonTimer -= dt * 0.45;
      if (this.summonTimer <= 0) {
        this.summonTimer = Math.max(5, 8 - this.phase * 0.5);
        if (Game.enemies.length < Game.getEnemyCap() * 0.65) {
          Game.enemies.push(new Enemy(this.x + rand(-70, 70), this.y + rand(-30, 70), Game.director.chooseEnemyType(Game.biome.enemies)));
        }
      }
    }

    if (this.type === 'warden') this.wardenAttacks(pa, bs);
    else if (this.type === 'splitter') this.splitterAttacks(pa, bs, dt);
    else if (this.type === 'storm') this.stormAttacks(pa, bs, dt);

    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.phaseFlash > 0) this.phaseFlash -= dt;
  }
  checkPhase() {
    const ratio = this.health / this.maxHealth;
    let newPhase = 1;
    if (ratio < 0.66) newPhase = 2;
    if (ratio < 0.33) newPhase = 3;
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.phaseFlash = 0.5;
      Game.shake = Math.max(Game.shake, 18); Game.hitPause = 0.12;
      Audio.bossWarn();
      spawnParticles(this.x, this.y, 30, this.color, 350, 5, 0.7);
      spawnFloatText(this.x, this.y - this.radius - 20, 'PHASE ' + this.phase, this.color, 26);
      if (this.type === 'splitter' && this.phase === 2) {
        for (let i = 0; i < 4; i++) Game.enemies.push(new Enemy(this.x + rand(-60,60), this.y + rand(-40,40), 'tank'));
        spawnFloatText(this.x, this.y, 'SUMMONS!', this.color, 22);
      }
      if (this.type === 'splitter' && this.phase === 3) {
        for (let i = 0; i < 6; i++) Game.enemies.push(new Enemy(this.x + rand(-80,80), this.y + rand(-50,50), 'mini'));
      }
      if (this.hasMod('splintering')) {
        for (let i = 0; i < 3 + this.phase; i++) Game.enemies.push(new Enemy(this.x + rand(-90,90), this.y + rand(-60,70), 'mini'));
      }
    }
  }
  wardenAttacks(pa, bs) {
    if (this.attackPattern === 0 && this.attackTimer <= 0) {
      this.attackTimer = Math.max(1.0, 1.75 - this.phase * 0.18);
      const count = 5 + this.phase;
      for (let i = -Math.floor(count/2); i <= Math.floor(count/2); i++) {
        const a = pa + i * 0.14;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * bs, Math.sin(a) * bs));
      }
      Audio.shoot();
    } else if (this.attackPattern === 1 && this.attackTimer <= 0) {
      this.attackTimer = 0.14 - this.phase * 0.012;
      this.spiralAngle += 0.3;
      const arms = this.phase >= 3 ? 3 : 2;
      for (let i = 0; i < arms; i++) {
        const a = this.spiralAngle + (i / arms) * TAU;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * bs, Math.sin(a) * bs));
      }
    } else if (this.attackPattern === 2 && this.attackTimer <= 0) {
      this.attackTimer = 0.24 - this.phase * 0.025;
      const s = bs * 1.3;
      for (let i = -1; i <= 1; i++) {
        const a = pa + i * 0.1;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * s, Math.sin(a) * s));
      }
      if (this.phase >= 3) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + Game.time;
          Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * bs * 0.7, Math.sin(a) * bs * 0.7));
        }
      }
    }
  }
  splitterAttacks(pa, bs, dt) {
    this.summonTimer -= dt;
    const summonRate = [6, 5, 4][this.phase - 1];
    if (this.summonTimer <= 0) {
      this.summonTimer = summonRate;
      const count = 1 + this.phase;
      for (let i = 0; i < count; i++) {
        if (Game.enemies.length >= Game.getEnemyCap() * 0.7) break;
        const a = rand(0, TAU);
        Game.enemies.push(new Enemy(this.x + Math.cos(a) * 40, this.y + Math.sin(a) * 40, 'splitter'));
      }
      spawnFloatText(this.x, this.y, 'SUMMON', this.color, 18);
    }
    if (this.attackTimer <= 0) {
      this.attackTimer = Math.max(0.85, 1.45 - this.phase * 0.18);
      const count = 4 + this.phase;
      for (let i = 0; i < count; i++) {
        const a = pa + (i - count/2) * 0.12;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * bs, Math.sin(a) * bs));
      }
      Audio.shoot();
    }
  }
  stormAttacks(pa, bs, dt) {
    this.spiralAngle += dt * (0.9 + this.phase * 0.32);
    if (this.attackTimer <= 0) {
      this.attackTimer = 0.12;
      const arms = 2 + this.phase;
      for (let i = 0; i < arms; i++) {
        const a = this.spiralAngle + (i / arms) * TAU;
        Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * bs * 0.9, Math.sin(a) * bs * 0.9));
      }
    }
    if (this.phase >= 2) {
      this.radialTimer -= dt;
      if (this.radialTimer <= 0) {
        this.radialTimer = 5.5;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          Game.enemyBullets.push(new EnemyBullet(this.x, this.y, Math.cos(a) * bs, Math.sin(a) * bs));
        }
        Audio.shoot();
      }
    }
  }
  takeDamage(amount) {
    amount = Math.min(amount, this.damageCap);
    this.health -= amount; this.hitFlash = 0.05;
    Game.shake = Math.max(Game.shake, 2);
    if (this.health <= 0) this.die();
  }
  die() {
    this.dead = true; Audio.bigExplode();
    Game.shake = 25; Game.hitPause = 0.2;
    spawnParticles(this.x, this.y, 60, this.color, 400, 6, 1);
    spawnParticles(this.x, this.y, 30, '#fff', 300, 4, 0.8);
    const reward = 500 + this.tier * 250;
    Game.addScore(reward); Game.kills++;
    Game.finishBossKill(this);
    const orbCount = 18 + this.tier * 4;
    for (let i = 0; i < orbCount; i++) Game.orbs.push(new XPOrb(this.x + rand(-50,50), this.y + rand(-50,50)));
    spawnFloatText(this.x, this.y, this.name + ' DEFEATED!', this.color, 26);
    spawnFloatText(this.x, this.y + 30, '+' + reward, '#fff', 20);
    spawnScreenText(W/2, H/2 + 60, 'BOSS DOWN — +' + orbCount + ' XP', '#ffd23f', 22);
  }
  render() {
    ctx.save();
    ctx.translate(this.x, this.y);
    const pf = this.phaseFlash > 0 ? '#fff' : null;
    const color = pf || (this.hitFlash > 0 ? '#fff' : this.color);
    ctx.shadowBlur = 30 + this.phase * 6; ctx.shadowColor = this.color;
    ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath();
    const sides = this.type === 'warden' ? 8 : this.type === 'splitter' ? 6 : 5;
    const spin = this.type === 'storm' ? Game.time * 1.5 : Game.time * 0.5;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU + spin;
      const r = this.radius + Math.sin(Game.time * 3 + i) * 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pf || '#fff';
    ctx.beginPath(); ctx.arc(0, 0, this.radius * (0.3 + this.phase * 0.06), 0, TAU); ctx.fill();
    if (this.phase >= 3) {
      ctx.strokeStyle = this.color; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.arc(0, 0, this.radius * 1.3, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.damageCap !== Infinity) {
      ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
      const plates = this.hasMod('armored') ? 10 : 6;
      for (let i = 0; i < plates; i++) {
        const a = (i / plates) * TAU + Game.time * 0.25;
        ctx.beginPath(); ctx.arc(0, 0, this.radius + 13, a, a + 0.28); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.shadowBlur = 0;
  }
}

const EVOLUTIONS = [
  { id:'scatterstorm', name:'SCATTER STORM', req:{multishot:5}, apply:p=>{ p.evolution='SCATTER STORM'; p.scatterBurst = true; } },
  { id:'railgun', name:'RAILGUN', req:{pierce:5}, apply:p=>{ p.evolution='RAILGUN'; p.railgun = true; p.bulletSpeed *= 1.4; } },
  { id:'annihilator', name:'ANNIHILATOR', req:{damage:5}, apply:p=>{ p.evolution='ANNIHILATOR'; p.aoeExplosion = true; p.aoeRadius = 70; } },
  { id:'overclock', name:'OVERCLOCK', req:{rapidfire:5}, apply:p=>{ p.evolution='OVERCLOCK'; p.overclock = true; } },
  { id:'phantom', name:'PHANTOM', req:{speed:5}, apply:p=>{ p.evolution='PHANTOM'; p.phantomTrail = true; } },
];

const PACTS = [
  { id:'glass', name:'PACT OF GLASS', icon:'🗡️', desc:'+100% bullet damage. Max HP locked to 50.', apply:p=>{ p.bulletDamage *= 2; p.maxHealth = Math.min(p.maxHealth, 50); p.health = Math.min(p.health, 50); } },
  { id:'swarm', name:'PACT OF THE SWARM', icon:'🦗', desc:'+2 projectiles. Enemies spawn 60% faster.', apply:p=>{ p.multishot += 2; Game.pactSpawnMod *= 0.625; } },
  { id:'stillness', name:'PACT OF STILLNESS', icon:'🧊', desc:'+50% bullet speed, +3 pierce. -35% move speed.', apply:p=>{ p.bulletSpeed *= 1.5; p.pierce += 3; p.speed *= 0.65; } },
  { id:'blood', name:'PACT OF BLOOD', icon:'🩸', desc:'+40% damage, +30% fire rate. Lose 1 HP/sec.', apply:p=>{ p.bulletDamage *= 1.4; p.fireRate *= 0.7; p.regen -= 1; } },
  { id:'mirror', name:'PACT OF THE MIRROR', icon:'M', desc:'Bullets ricochet to nearest foe. Take +35% damage.', apply:p=>{ p.ricochet = true; Game.incomingDamageMult *= 1.35; } },
];

const BOSS_TYPES = ['warden', 'splitter', 'storm'];

const PROFILE_KEY = 'neonsurge_profile_v1';
const LEGACY_HIGH_SCORE_KEY = 'neonsurge_hs';

const LOADOUT_CHIPS = [
  { id:'none', name:'NO CHIP', cost:0, desc:'Pure run. No permanent edge.', apply:p=>p },
  { id:'magnet-core', name:'MAGNET CORE', cost:80, desc:'Start with a wider XP pull.', apply:p=>{ p.magnetRange *= 1.45; } },
  { id:'aegis-seed', name:'AEGIS SEED', cost:120, desc:'Start each run with a brief shield.', apply:p=>{ p.buffs.shield = 8; } },
  { id:'rift-spurs', name:'RIFT SPURS', cost:140, desc:'Start faster and recover from snares sooner.', apply:p=>{ p.speed *= 1.12; p.snareResist = 0.45; } },
  { id:'shard-lens', name:'SHARD LENS', cost:180, desc:'Earn more Void Shards from contracts.', apply:p=>{ Game.shardBonus = 1.25; } },
  { id:'duelist-mark', name:'DUELIST MARK', cost:220, desc:'Take less damage from rival survivors.', apply:p=>{ Game.rivalDamageTakenMult = 0.75; } },
  { id:'contract-clock', name:'CONTRACT CLOCK', cost:260, desc:'Rift Contracts last longer.', apply:p=>{ Game.objectiveTimeBonus = 1.18; } },
];

const RIVAL_ARCHETYPES = [
  { id:'storm', name:'VEX-9', title:'Storm Volume', color:'#ff2d75', speed:1.08, damage:0.9, fire:0.72, style:'STORM' },
  { id:'bulwark', name:'ORION NULL', title:'Bulwark Volume', color:'#ffd23f', speed:0.82, damage:1.18, fire:1.05, style:'BULWARK' },
  { id:'hunter', name:'SAI KESTREL', title:'Hunter Volume', color:'#00ff88', speed:1.16, damage:1.05, fire:0.9, style:'HUNTER' },
  { id:'leech', name:'MARA VEIN', title:'Leech Volume', color:'#b464ff', speed:0.96, damage:0.95, fire:0.85, style:'LEECH' },
  { id:'riftborn', name:'ECHO-13', title:'Riftborn Volume', color:'#9fb8ff', speed:1.02, damage:1.0, fire:0.8, style:'RIFTBORN' },
];

const CORRUPTION_POOL = [
  { id:'waveflood', name:'WAVEFLOOD', icon:'WF', desc:'Enemy waves arrive with a tighter rhythm.', apply:g=>{ g.corruptionSpawnMult *= 0.92; } },
  { id:'armoredhorde', name:'ARMORED HORDE', icon:'AR', desc:'A few enemies shave damage off each hit.', apply:g=>{ g.enemyArmor += 0.10; } },
  { id:'unstablexp', name:'UNSTABLE XP', icon:'UX', desc:'XP fades faster, but contracts pay more shards.', apply:g=>{ g.unstableXp = true; g.shardBonus *= 1.15; } },
  { id:'mirrorpulse', name:'MIRROR PULSE', icon:'MP', desc:'Some enemy shots bend back toward you.', apply:g=>{ g.mirrorPulse = true; } },
  { id:'collapsingvoid', name:'COLLAPSING VOID', icon:'CV', desc:'Stray too far from the run center and the void bites.', apply:g=>{ g.collapseTier++; } },
  { id:'rivalfury', name:'RIVAL FURY', icon:'RF', desc:'The rival contests objectives harder.', apply:g=>{ g.rivalAggro += 0.18; } },
  { id:'elitebloom', name:'ELITE BLOOM', icon:'EB', desc:'Elite enemies appear more often.', apply:g=>{ g.eliteBonus += 0.045; } },
  { id:'bossblood', name:'BOSS BLOOD', icon:'BB', desc:'Bosses gain a few extra armor plates.', apply:g=>{ g.bossArmorBonus += 0.003; } },
];

const BOSS_MODIFIERS = [
  { id:'armored', name:'ARMORED', hp:1.25 },
  { id:'overcharged', name:'OVERCHARGED', hp:1.0 },
  { id:'regenerating', name:'REGENERATING', hp:1.12 },
  { id:'summoning', name:'SUMMONING', hp:1.08 },
  { id:'splintering', name:'SPLINTERING', hp:1.05 },
  { id:'riftbound', name:'RIFTBOUND', hp:1.16 },
];

const CONTRACT_TYPES = [
  { id:'anchor', name:'SEAL THE ANCHOR', desc:'Hold the rift circle before the rival corrupts it.' },
  { id:'cache', name:'CACHE RACE', desc:'Reach the cache before the rival steals it.' },
  { id:'hunt', name:'MARKED HUNT', desc:'Destroy the marked elites.' },
  { id:'defend', name:'SURGE STAND', desc:'Survive inside the surge zone.' },
  { id:'extract', name:'CUT EXTRACTION', desc:'Interrupt the rival extraction ritual.' },
];

const Profile = {
  data: null,
  defaults() {
    return {
      version: 1,
      highScore: 0,
      voidShards: 0,
      unlocks: ['none'],
      selectedChip: 'none',
      stats: { bestDepth:0, totalBossKills:0, rivalDefeats:0, contracts:0, runs:0 },
    };
  },
  load() {
    try {
      this.data = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || this.defaults();
    } catch(e) {
      this.data = this.defaults();
    }
    const fresh = this.defaults();
    this.data = {
      ...fresh,
      ...this.data,
      unlocks: Array.isArray(this.data.unlocks) ? this.data.unlocks : fresh.unlocks,
      stats: { ...fresh.stats, ...(this.data.stats || {}) },
    };
    if (!this.data.unlocks.includes('none')) this.data.unlocks.unshift('none');
    if (!this.data.unlocks.includes(this.data.selectedChip)) this.data.selectedChip = 'none';
    const legacy = parseInt(localStorage.getItem(LEGACY_HIGH_SCORE_KEY) || '0');
    if (legacy > (this.data.highScore || 0)) this.data.highScore = legacy;
    this.save();
    return this.data;
  },
  save() {
    if (!this.data) this.data = this.defaults();
    localStorage.setItem(PROFILE_KEY, JSON.stringify(this.data));
    localStorage.setItem(LEGACY_HIGH_SCORE_KEY, String(this.data.highScore || 0));
  },
  addShards(amount) {
    const earned = Math.max(0, Math.floor(amount * (Game.shardBonus || 1)));
    if (!earned) return 0;
    this.data.voidShards += earned;
    Game.runShards += earned;
    this.save();
    UI.updateMeta();
    return earned;
  },
  unlockChip(id) {
    const chip = LOADOUT_CHIPS.find(c => c.id === id);
    if (!chip || this.data.unlocks.includes(id) || this.data.voidShards < chip.cost) return false;
    this.data.voidShards -= chip.cost;
    this.data.unlocks.push(id);
    this.data.selectedChip = id;
    this.save();
    return true;
  },
  selectChip(id) {
    if (!this.data.unlocks.includes(id)) return false;
    this.data.selectedChip = id;
    this.save();
    return true;
  },
  reset() {
    this.data = this.defaults();
    this.save();
  },
};

class Director {
  constructor() {
    this.profile = { firepower:0, firerate:0, mobility:0, bulk:0, control:0 };
    this.timer = 0;
  }
  update(dt) {
    this.timer -= dt;
    if (this.timer > 0 || !Game.player) return;
    this.timer = 2.5;
    const p = Game.player;
    this.profile.firepower = clamp((p.bulletDamage - 1) / 7 + (p.multishot - 1) / 10, 0, 1);
    this.profile.firerate = clamp((0.18 / Math.max(0.035, p.fireRate) - 1) / 3, 0, 1);
    this.profile.mobility = clamp((p.speed / 280 - 1) / 1.3 + (p.phantomTrail ? 0.25 : 0), 0, 1);
    this.profile.bulk = clamp((p.maxHealth - 100) / 180 + Math.max(0, p.regen) / 10, 0, 1);
    this.profile.control = clamp(p.pierce / 8 + (p.railgun ? 0.28 : 0) + (p.aoeExplosion ? 0.24 : 0) + (p.ricochet ? 0.18 : 0), 0, 1);
    Game.directorBias = { ...this.profile };
  }
  chooseEnemyType(roster) {
    const counterChance = clamp((Game.depth - 7) / 34, 0, 0.42);
    if (Math.random() < counterChance) {
      const p = this.profile;
      const weighted = [
        ['phalanx', p.firepower + p.firerate * 0.45],
        ['hollow', p.control + p.firepower * 0.35],
        ['snare', p.mobility + p.bulk * 0.25],
        ['leech', p.bulk + p.mobility * 0.2],
        ['singular', p.control * 0.55 + p.mobility * 0.35],
      ].filter(item => item[1] > 0.18);
      if (weighted.length) {
        const total = weighted.reduce((sum, item) => sum + item[1], 0);
        let roll = Math.random() * total;
        for (const [type, weight] of weighted) {
          roll -= weight;
          if (roll <= 0) return type;
        }
      }
    }
    return roster[randInt(0, roster.length - 1)];
  }
  eliteChance() {
    const pressure = Math.max(...Object.values(this.profile));
    return clamp((Game.time - 55) / 520 + Game.depth * 0.004 + pressure * 0.045 + Game.eliteBonus, 0, 0.28);
  }
  eliteAffix() {
    const affixes = ['fast', 'splitting', 'shielded'];
    if (Game.depth > 8) affixes.push('armored', 'reflector');
    if (Game.depth > 14) affixes.push('vampire');
    return affixes[randInt(0, affixes.length - 1)];
  }
}

class RivalBullet {
  constructor(x, y, vx, vy, damage, target) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.damage = damage; this.target = target || 'enemy';
    this.radius = this.target === 'player' ? 5 : 4;
    this.life = 1.9; this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt; this.life -= dt;
    const m = 90;
    if (this.life <= 0 || this.x < Game.cam.x - W/2 - m || this.x > Game.cam.x + W/2 + m ||
        this.y < Game.cam.y - H/2 - m || this.y > Game.cam.y + H/2 + m) this.dead = true;
  }
  render() {
    const col = this.target === 'player' ? '#ff8cff' : (Game.rival ? Game.rival.color : '#ff2d75');
    ctx.shadowBlur = 12; ctx.shadowColor = col; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

class RivalSurvivor {
  constructor() {
    const archetype = RIVAL_ARCHETYPES[randInt(0, RIVAL_ARCHETYPES.length - 1)];
    this.archetype = archetype;
    this.name = archetype.name;
    this.title = archetype.title;
    this.style = archetype.style;
    this.color = archetype.color;
    const a = rand(0, TAU), r = Math.max(W, H) * 0.5;
    this.x = Game.player.x + Math.cos(a) * r; this.y = Game.player.y + Math.sin(a) * r;
    this.nemesisRank = Game.rivalNemesisRank || 0;
    this.radius = 15; this.level = 1 + Math.floor(this.nemesisRank * 0.7); this.xp = 0; this.lifetimeXP = 0; this.xpNeeded = 7;
    this.maxHealth = (archetype.id === 'bulwark' ? 150 : 100) + this.nemesisRank * 28;
    this.health = this.maxHealth;
    this.speed = 230 * archetype.speed * (1 + this.nemesisRank * 0.035);
    this.fireRate = 0.72 * archetype.fire * Math.max(0.74, 1 - this.nemesisRank * 0.025);
    this.fireTimer = 0.8; this.dashTimer = 2;
    this.damage = (1.4 + this.nemesisRank * 0.18) * archetype.damage;
    this.multishot = 1 + Math.floor(this.nemesisRank / 3); this.pierce = Math.floor(this.nemesisRank / 4);
    this.down = false; this.respawnTimer = 0; this.attackPlayerTimer = 1.5;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeTimer = rand(1.2, 2.4);
    this.duelTimer = rand(4, 8); this.burstShots = 0; this.burstGap = 0;
    this.evolution = 'SEEKER';
    for (let i = 1; i < this.level; i++) this.upgrade(true);
    Game.transmit(this.name, this.nemesisRank ? 'I learned your pattern. Round ' + (this.nemesisRank + 1) + '.' : 'I found your volume. Try to keep up.', this.color);
  }
  update(dt) {
    if (this.down) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.revive();
      return;
    }
    this.fireTimer -= dt; this.dashTimer -= dt; this.attackPlayerTimer -= dt; this.strafeTimer -= dt; this.duelTimer -= dt; this.burstGap -= dt;
    if (this.strafeTimer <= 0) { this.strafeDir *= -1; this.strafeTimer = rand(1.0, 2.2); }
    this.collectOrbs();
    const target = this.chooseMoveTarget();
    let ax = 0, ay = 0;
    const playerD = dist(this.x, this.y, Game.player.x, Game.player.y);
    const duel = this.shouldDuelPlayer(playerD);
    if (target) {
      const d = dist(this.x, this.y, target.x, target.y);
      const ang = angleTo(this.x, this.y, target.x, target.y);
      let desired = this.health < this.maxHealth * 0.28 ? -1 : (d > 120 ? 1 : 0.25);
      if (target === Game.player) {
        const ideal = 260 - Math.min(70, this.nemesisRank * 8);
        desired = d < ideal - 35 ? -1 : d > ideal + 65 ? 1 : 0.08;
        const tang = ang + Math.PI / 2 * this.strafeDir;
        ax += Math.cos(tang) * (1.15 + this.nemesisRank * 0.05);
        ay += Math.sin(tang) * (1.15 + this.nemesisRank * 0.05);
      }
      ax += Math.cos(ang) * desired; ay += Math.sin(ang) * desired;
    }
    const avoid = this.avoidBullets();
    const playerBulletAvoid = this.avoidPlayerBullets();
    ax += avoid.x * 1.5 + playerBulletAvoid.x * 2.4; ay += avoid.y * 1.5 + playerBulletAvoid.y * 2.4;
    const mag = Math.hypot(ax, ay) || 1;
    const dash = this.dashTimer <= 0 && (avoid.hot || playerBulletAvoid.hot || (duel && Math.random() < 0.012));
    if (dash) this.dashTimer = 2.6 - Math.min(1, Game.depth * 0.02);
    const speed = this.speed * (dash ? 2.2 : 1) * (1 + Game.rivalAggro * 0.08);
    this.x += (ax / mag) * speed * dt; this.y += (ay / mag) * speed * dt;
    if (dash) spawnParticles(this.x, this.y, 12, this.color, 180, 3, 0.35);
    this.fireAtTargets();
    if (this.archetype.id === 'leech' && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + dt * (1 + this.level * 0.12));
  }
  chooseMoveTarget() {
    const obj = Game.objectives && Game.objectives.active;
    const playerD = dist(this.x, this.y, Game.player.x, Game.player.y);
    if (this.shouldDuelPlayer(playerD)) return Game.player;
    if (obj && obj.x != null && Math.random() < 0.55 + Game.rivalAggro * 0.06) return obj;
    let nearestOrb = null, orbD = Infinity;
    for (const o of Game.orbs) {
      const d = dist(this.x, this.y, o.x, o.y);
      if (d < orbD) { orbD = d; nearestOrb = o; }
    }
    if (nearestOrb && orbD < 520) return nearestOrb;
    return this.findTargetEnemy() || Game.player;
  }
  shouldDuelPlayer(playerD) {
    if (this.health < this.maxHealth * 0.22) return false;
    if (playerD < 330) return true;
    if (this.duelTimer <= 0 && playerD < 720) return true;
    if (Game.bossActive && playerD < 520 && Math.random() < 0.35) return true;
    return false;
  }
  avoidBullets() {
    let x = 0, y = 0, hot = false;
    for (const eb of Game.enemyBullets) {
      const d = dist(this.x, this.y, eb.x, eb.y);
      if (d < 95) {
        const a = angleTo(eb.x, eb.y, this.x, this.y);
        x += Math.cos(a) * (1 - d / 95); y += Math.sin(a) * (1 - d / 95); hot = true;
      }
    }
    return { x, y, hot };
  }
  avoidPlayerBullets() {
    let x = 0, y = 0, hot = false;
    for (const b of Game.bullets) {
      if (b.dead) continue;
      const d = dist(this.x, this.y, b.x, b.y);
      if (d > 130) continue;
      const toRival = angleTo(b.x, b.y, this.x, this.y);
      const bulletA = Math.atan2(b.vy, b.vx);
      const alignment = Math.cos(bulletA - toRival);
      if (alignment > 0.25 || d < 70) {
        const dodgeA = bulletA + Math.PI / 2 * this.strafeDir;
        const force = (1 - d / 130) * (alignment > 0.25 ? 1.4 : 0.8);
        x += Math.cos(dodgeA) * force;
        y += Math.sin(dodgeA) * force;
        hot = true;
      }
    }
    return { x, y, hot };
  }
  collectOrbs() {
    const range = 24 + this.level * 1.5;
    for (const o of Game.orbs) {
      if (!o.dead && dist(this.x, this.y, o.x, o.y) < range) {
        o.dead = true;
        this.gainXP(Game.hasCorruption('unstablexp') ? 2 : 1);
        spawnParticles(o.x, o.y, 3, this.color, 80, 2, 0.2);
      }
    }
  }
  findTargetEnemy() {
    let best = null, bestD = Infinity;
    for (const e of Game.enemies) {
      if (e.dead || e.type === 'goblin') continue;
      const d = dist(this.x, this.y, e.x, e.y);
      if (d < bestD) { best = e; bestD = d; }
    }
    if (Game.boss && Game.boss.entered) {
      const d = dist(this.x, this.y, Game.boss.x, Game.boss.y);
      if (d < bestD + 120) best = Game.boss;
    }
    return best;
  }
  fireAtTargets() {
    if (this.burstShots > 0 && this.burstGap <= 0) {
      this.fireSingle(Game.player, true);
      this.burstShots--;
      this.burstGap = 0.13;
      return;
    }
    if (this.fireTimer > 0) return;
    const pressure = Game.objectives && Game.objectives.active && Game.objectives.active.type === 'cache';
    const canDuel = this.attackPlayerTimer <= 0 || pressure || Game.hasCorruption('rivalfury');
    const playerD = dist(this.x, this.y, Game.player.x, Game.player.y);
    const target = canDuel && playerD < 650 && (this.shouldDuelPlayer(playerD) || Math.random() < 0.28 + Game.rivalAggro * 0.08)
      ? Game.player
      : this.findTargetEnemy();
    if (!target) return;
    this.fireTimer = Math.max(0.28, this.fireRate - this.level * 0.008);
    if (target === Game.player) {
      this.attackPlayerTimer = rand(1.6, 3.4);
      this.duelTimer = rand(3.5, 7);
      this.burstShots = this.level >= 5 ? 1 + Math.floor(this.nemesisRank / 3) : 0;
      this.burstGap = 0.13;
    }
    this.fireSingle(target, target === Game.player);
  }
  fireSingle(target, duelShot) {
    if (!target || (duelShot && !Game.player)) return;
    const a = angleTo(this.x, this.y, target.x, target.y);
    const count = Math.min(this.multishot, duelShot ? 2 : 3);
    const spread = count > 1 ? 0.16 : 0;
    const speed = (duelShot ? 560 : 500) + this.level * 8;
    for (let i = 0; i < count; i++) {
      const aa = a + (i - (count - 1) / 2) * spread;
      Game.rivalBullets.push(new RivalBullet(this.x + Math.cos(aa) * this.radius, this.y + Math.sin(aa) * this.radius,
        Math.cos(aa) * speed, Math.sin(aa) * speed, this.damage, duelShot ? 'player' : 'enemy'));
    }
  }
  gainXP(amount) {
    this.xp += amount;
    this.lifetimeXP += amount;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded; this.level++; this.xpNeeded = Math.floor(this.xpNeeded * 1.28 + 3);
      this.upgrade();
    }
  }
  upgrade(silent) {
    const id = this.archetype.id;
    if (id === 'storm') { this.fireRate *= 0.93; if (this.level % 4 === 0) this.multishot++; }
    else if (id === 'bulwark') { this.maxHealth += 32; this.health += 32; this.damage += 0.3; }
    else if (id === 'hunter') { this.speed *= 1.06; this.damage += 0.45; }
    else if (id === 'leech') { this.maxHealth += 18; this.fireRate *= 0.96; this.damage += 0.22; }
    else { this.multishot += this.level % 4 === 0 ? 1 : 0; this.pierce++; this.speed *= 1.03; }
    if (this.level === 4) this.evolution = this.style + ' I';
    if (this.level === 8) this.evolution = this.style + ' II';
    if (!silent) {
      spawnFloatText(this.x, this.y - 26, this.evolution, this.color, 18);
      UI.updateRival();
    }
  }
  takeDamage(amount) {
    if (this.down) return;
    this.health -= amount;
    spawnParticles(this.x, this.y, 4, this.color, 140, 2, 0.2);
    if (this.health <= 0) this.defeat();
  }
  defeat() {
    this.down = true; this.health = 0; this.respawnTimer = 999;
    Game.rivalDefeats++;
    Game.rivalNemesisRank++;
    Profile.data.stats.rivalDefeats++;
    const xpDrop = clamp(Math.floor(10 + this.level * 4 + this.lifetimeXP * 0.75), 14, 80);
    const shards = Profile.addShards(45 + this.level * 8 + Game.rivalNemesisRank * 10);
    Game.addScore(750 + this.level * 80);
    for (let i = 0; i < xpDrop; i++) Game.orbs.push(new XPOrb(this.x + rand(-45,45), this.y + rand(-45,45)));
    Game.loot.push(new RivalCache(this.x, this.y, this));
    Game.rivalSpawnTimer = Math.max(8, 18 - Game.rivalNemesisRank);
    Game.transmit('DIRECTOR', this.name + ' dropped a Rival Cache, ' + xpDrop + ' XP, +' + shards + ' shards. Next rival rank +' + Game.rivalNemesisRank + '.', '#ffd23f');
    spawnParticles(this.x, this.y, 42, this.color, 360, 5, 0.8);
    Audio.bigExplode();
  }
  revive() {
    const a = rand(0, TAU), r = Math.max(W, H) * 0.62;
    this.x = Game.player.x + Math.cos(a) * r; this.y = Game.player.y + Math.sin(a) * r;
    this.down = false; this.maxHealth += 25 + Game.bossTier * 12; this.health = this.maxHealth;
    this.damage += 0.35; this.level = Math.max(this.level, Game.level - 1);
    Game.transmit(this.name, 'Different angle. Same hunt.', this.color);
  }
  render() {
    if (this.down) return;
    ctx.save(); ctx.translate(this.x, this.y);
    ctx.shadowBlur = 24; ctx.shadowColor = this.color;
    ctx.fillStyle = this.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.radius, 0);
    ctx.lineTo(0, -this.radius * 0.85);
    ctx.lineTo(-this.radius, 0);
    ctx.lineTo(0, this.radius * 0.85);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = this.color; ctx.beginPath(); ctx.arc(0, 0, this.radius + 8 + Math.sin(Game.time * 5) * 2, 0, TAU); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    const w = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(this.x - w/2, this.y - this.radius - 14, w, 4);
    ctx.fillStyle = this.color; ctx.fillRect(this.x - w/2, this.y - this.radius - 14, w * clamp(this.health / this.maxHealth, 0, 1), 4);
  }
}

class ObjectiveManager {
  constructor() {
    this.active = null;
    this.cooldown = rand(32, 48);
  }
  update(dt) {
    if (!this.active) {
      if (Game.time < 25 || Game.bossActive || Game.bossCountdown > 0 || Game.state !== 'playing') return;
      this.cooldown -= dt;
      if (this.cooldown <= 0) this.startContract();
      return;
    }
    this.active.timer -= dt;
    this.updateActive(dt);
    if (this.active && this.active.timer <= 0) this.fail('TIME LOST');
  }
  startContract() {
    const type = CONTRACT_TYPES[randInt(0, CONTRACT_TYPES.length - 1)];
    const a = rand(0, TAU), r = rand(260, 460);
    const duration = Math.floor(rand(34, 48) * (Game.objectiveTimeBonus || 1));
    this.active = {
      id: type.id + '-' + Math.floor(Game.time),
      type: type.id,
      name: type.name,
      desc: type.desc,
      x: Game.player.x + Math.cos(a) * r,
      y: Game.player.y + Math.sin(a) * r,
      radius: type.id === 'hunt' ? 0 : 72,
      timer: duration,
      maxTimer: duration,
      progress: 0,
      goal: type.id === 'defend' ? 12 : type.id === 'anchor' ? 8 : type.id === 'extract' ? 6 : 1,
      marked: [],
    };
    if (type.id === 'hunt') this.spawnMarked();
    if (type.id === 'extract' && Game.rival) {
      this.active.x = Game.rival.x + rand(-160, 160);
      this.active.y = Game.rival.y + rand(-160, 160);
    }
    Game.transmit('DIRECTOR', type.name + ': ' + type.desc, '#00f0ff');
    UI.updateObjective();
  }
  spawnMarked() {
    const count = 2 + Math.floor(Game.depth / 12);
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), r = rand(220, 430);
      const e = new Enemy(Game.player.x + Math.cos(a) * r, Game.player.y + Math.sin(a) * r, Game.director.chooseEnemyType(Game.biome.enemies), { affix:'armored' });
      e.marked = true; e.color = '#ffffff';
      Game.enemies.push(e);
      this.active.marked.push(e);
    }
  }
  updateActive(dt) {
    const o = this.active;
    const playerD = o.x == null ? Infinity : dist(Game.player.x, Game.player.y, o.x, o.y);
    const rivalD = Game.rival && !Game.rival.down && o.x != null ? dist(Game.rival.x, Game.rival.y, o.x, o.y) : Infinity;
    if (o.type === 'anchor') {
      if (playerD < o.radius) o.progress += dt;
      if (rivalD < o.radius) o.progress -= dt * (0.65 + Game.rivalAggro * 0.25);
      o.progress = clamp(o.progress, 0, o.goal);
      if (o.progress >= o.goal) this.complete('ANCHOR SEALED');
    } else if (o.type === 'cache') {
      if (playerD < o.radius) this.complete('CACHE CLAIMED');
      else if (rivalD < o.radius) this.fail('CACHE STOLEN');
    } else if (o.type === 'hunt') {
      o.progress = o.marked.filter(e => e.dead).length;
      if (o.progress >= o.marked.length) this.complete('MARKS ERASED');
    } else if (o.type === 'defend') {
      if (playerD < o.radius) o.progress += dt;
      if (Math.random() < dt * 0.45 && Game.enemies.length < Game.getEnemyCap() * 0.75) Game.spawnEnemy();
      if (o.progress >= o.goal) this.complete('SURGE HELD');
    } else if (o.type === 'extract') {
      if (playerD < o.radius) o.progress += dt;
      if (rivalD < o.radius) o.progress -= dt * (0.8 + Game.rivalAggro * 0.3);
      o.progress = clamp(o.progress, 0, o.goal);
      if (o.progress >= o.goal || (Game.rival && Game.rival.down)) this.complete('EXTRACTION CUT');
    }
    UI.updateObjective();
  }
  complete(label) {
    if (!this.active) return;
    const base = 24 + Math.floor(Game.depth * 2) + Game.bossTier * 8;
    const shards = Profile.addShards(base);
    Game.gainXP(5 + Math.floor(Game.depth / 3));
    Game.player.buffs.frenzy = Math.max(Game.player.buffs.frenzy || 0, 4);
    Profile.data.stats.contracts++;
    Profile.save();
    Game.transmit('CONTRACT', label + ' +' + shards + ' shards', '#00ff88');
    spawnParticles(this.active.x || Game.player.x, this.active.y || Game.player.y, 36, '#00ff88', 260, 4, 0.7);
    this.active = null; this.cooldown = rand(45, 75);
    UI.updateObjective();
  }
  fail(label) {
    if (!this.active) return;
    if (Game.rival && !Game.rival.down) Game.rival.gainXP(5 + Game.bossTier * 2);
    Game.transmit('CONTRACT', label + '. Rival volume strengthened.', '#ff2d75');
    this.active = null; this.cooldown = rand(38, 60);
    UI.updateObjective();
  }
  render() {
    const o = this.active;
    if (!o || o.x == null || o.type === 'hunt') return;
    ctx.save(); ctx.translate(o.x, o.y);
    const pulse = 1 + Math.sin(Game.time * 5) * 0.05;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#00f0ff'; ctx.beginPath(); ctx.arc(0, 0, o.radius * pulse, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, o.radius, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Orbitron'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(o.type.toUpperCase(), 0, 0);
    ctx.restore(); ctx.globalAlpha = 1;
  }
}

const Game = {
  state: 'menu', player: null,
  bullets: [], enemies: [], enemyBullets: [], rivalBullets: [], orbs: [], loot: [], phantomTrails: [],
  hazards: [], shrines: [], merchants: [], goblin: null,
  rival: null, rivalSpawnTimer: 16, rivalDefeats: 0, rivalNemesisRank: 0,
  boss: null, bossActive: false, bossKillTime: -10, showBossBar: false, bossTier: 0, nextBossType: 0, bossCountdown: 0,
  score: 0, highScore: 0, combo: 0, comboTimer: 0,
  level: 1, xp: 0, xpNeeded: 8,
  time: 0, kills: 0,
  shake: 0, hitPause: 0, damageFlash: 0, levelUpFlash: 0,
  spawnTimer: 0, bossTimer: 45, gridOffset: 0,
  reducedMotion: false,
  pactsForged: 0, availablePacts: [], activePacts: [],
  pactSpawnMod: 1, pactDamageMult: 1, incomingDamageMult: 1, maxHitChunk: 0.24, xpMult: 1, enemyHpMult: 1, surgeSpeedMod: 1,
  surge: null, surgeTimer: 90, surgeActive: false,
  powerLevel: 0,
  depth: 0, threat: 1, biomeLoopTier: 0,
  surgeHpMult: 1,
  corruptions: [], directorBias: {}, directorTimer: 3,
  director: null, objectives: null, pendingCorruptions: [],
  runShards: 0, shardBonus: 1, objectiveTimeBonus: 1, rivalDamageTakenMult: 1,
  corruptionSpawnMult: 1, enemyArmor: 0, eliteBonus: 0, bossArmorBonus: 0, rivalAggro: 0, collapseTier: 0, unstableXp: false, mirrorPulse: false,
  transmissionTimer: 0,
  inventory: [], equipment: {}, inventoryLimit: 20, passivePoints: 0, passiveNodes: null, activeMerchant: null, merchantTimer: 38, merchantCooldown: 0,
  pendingChoices: [],
  cam: { x: 0, y: 0 },
  biome: BIOMES[0], biomeIndex: 0, biomePrevIndex: 0, biomeTween: 1, hazardTimer: 3, shrineTimer: 12, ambientTimer: 0,

  init() {
    Profile.load();
    this.highScore = Profile.data.highScore || 0;
    UI.updateHighScore();
    Input.init();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('start-btn').onclick = () => this.start();
    const archiveBtn = document.getElementById('archive-btn');
    if (archiveBtn) archiveBtn.onclick = () => UI.showArchive();
    const archiveClose = document.getElementById('archive-close-btn');
    if (archiveClose) archiveClose.onclick = () => this.toMenu();
    const resetProfile = document.getElementById('reset-profile-btn');
    if (resetProfile) resetProfile.onclick = () => {
      if (window.confirm('Reset all Neon Surge meta progression?')) {
        Profile.reset(); this.highScore = 0; UI.updateHighScore(); UI.showArchive();
      }
    };
    document.getElementById('restart-btn').onclick = () => this.start();
    document.getElementById('menu-btn').onclick = () => this.toMenu();
    document.getElementById('resume-btn').onclick = () => this.resume();
    document.getElementById('quit-btn').onclick = () => this.toMenu();
    const invBtn = document.getElementById('inventory-btn');
    if (invBtn) invBtn.onclick = () => this.toggleInventory();
    const passBtn = document.getElementById('passive-btn');
    if (passBtn) passBtn.onclick = () => this.togglePassives();
    const invClose = document.getElementById('inventory-close-btn');
    if (invClose) invClose.onclick = () => { this.state = 'playing'; UI.show('hud'); };
    const passClose = document.getElementById('passive-close-btn');
    if (passClose) passClose.onclick = () => { this.state = 'playing'; UI.show('hud'); };
    const merchantClose = document.getElementById('merchant-close-btn');
    if (merchantClose) merchantClose.onclick = () => { this.merchantCooldown = 2; this.state = 'playing'; UI.show('hud'); };
    const merchantSell = document.getElementById('merchant-sell-btn');
    if (merchantSell) merchantSell.onclick = () => this.sellAllInventory();
  },
  start() {
    Audio.init();
    this.state = 'playing';
    this.player = new Player();
    this.bullets = []; this.enemies = []; this.enemyBullets = []; this.rivalBullets = []; this.orbs = []; this.loot = []; this.phantomTrails = [];
    this.hazards = []; this.shrines = []; this.merchants = []; this.goblin = null;
    this.rival = null; this.rivalSpawnTimer = 12; this.rivalDefeats = 0; this.rivalNemesisRank = 0;
    this.boss = null; this.bossActive = false; this.showBossBar = false; this.bossTier = 0; this.nextBossType = 0; this.bossCountdown = 0;
    this.score = 0; this.combo = 0; this.comboTimer = 0;
    this.level = 1; this.xp = 0; this.xpNeeded = 8;
    this.time = 0; this.kills = 0;
    this.shake = 0; this.hitPause = 0; this.damageFlash = 0; this.levelUpFlash = 0;
    this.spawnTimer = 1; this.bossTimer = 45; this.bossKillTime = -10;
    this.pactsForged = 0; this.availablePacts = PACTS.map(p=>p.id); this.activePacts = [];
    this.pactSpawnMod = 1; this.pactDamageMult = 1; this.incomingDamageMult = 1; this.maxHitChunk = 0.24; this.xpMult = 1; this.enemyHpMult = 1; this.surgeSpeedMod = 1;
    this.surge = null; this.surgeTimer = 90; this.surgeActive = false;
    this.powerLevel = 0;
    this.depth = 0; this.threat = 1; this.biomeLoopTier = 0;
    this.surgeHpMult = 1;
    this.corruptions = []; this.directorBias = {}; this.directorTimer = 3;
    this.director = new Director(); this.objectives = new ObjectiveManager(); this.pendingCorruptions = [];
    this.runShards = 0; this.shardBonus = 1; this.objectiveTimeBonus = 1; this.rivalDamageTakenMult = 1;
    this.corruptionSpawnMult = 1; this.enemyArmor = 0; this.eliteBonus = 0; this.bossArmorBonus = 0; this.rivalAggro = 0; this.collapseTier = 0; this.unstableXp = false; this.mirrorPulse = false;
    this.transmissionTimer = 0;
    this.inventory = []; this.equipment = {}; this.inventoryLimit = 20; this.passivePoints = 0; this.passiveNodes = new Set(); this.activeMerchant = null; this.merchantTimer = 38; this.merchantCooldown = 0;
    this.pendingChoices = [];
    const chip = LOADOUT_CHIPS.find(c => c.id === (Profile.data.selectedChip || 'none')) || LOADOUT_CHIPS[0];
    chip.apply(this.player);
    Profile.data.stats.runs++;
    Profile.save();
    this.cam.x = this.player.x; this.cam.y = this.player.y;
    this.biomeIndex = 0; this.biomePrevIndex = 0; this.biome = BIOMES[0]; this.biomeTween = 1;
    this.hazardTimer = 3; this.shrineTimer = 12; this.ambientTimer = 0;
    particles.length = 0; floatTexts.length = 0; screenTexts.length = 0;
    UI.updatePactIcons(); UI.updateEvolution(); UI.updateBiome(); UI.updateMeta(); UI.updateObjective(); UI.updateRival(); UI.updateCorruption();
    UI.show('hud');
    this.transmit('DIRECTOR', chip.id === 'none' ? 'Clean entry. No archive chip loaded.' : chip.name + ' synced from the Archive.', '#00f0ff');
  },
  toMenu() { this.state = 'menu'; UI.show('menu'); UI.updateHighScore(); },
  pause() { this.state = 'paused'; UI.show('pause'); },
  resume() { this.state = 'playing'; UI.show('hud'); },
  gameOver() {
    this.state = 'gameover';
    if (this.score > this.highScore) {
      this.highScore = this.score;
      Profile.data.highScore = this.score;
    }
    Profile.data.stats.bestDepth = Math.max(Profile.data.stats.bestDepth || 0, this.depth);
    Profile.save();
    UI.showGameOver();
  },
  hasCorruption(id) {
    return this.corruptions.some(c => c.id === id);
  },
  transmit(speaker, text, color) {
    UI.showTransmission(speaker, text, color || '#00f0ff');
  },
  makeBossMods(type, tier) {
    const count = clamp(1 + Math.floor((tier + 1) / 3), 1, 3);
    const pool = [...BOSS_MODIFIERS].sort(() => Math.random() - 0.5);
    const mods = pool.slice(0, count);
    if (tier >= 1 && !mods.some(m => m.id === 'armored') && Math.random() < 0.55) mods[0] = BOSS_MODIFIERS.find(m => m.id === 'armored');
    return mods;
  },
  makeBossName(type, mods) {
    const base = { warden:'WARDEN', splitter:'SPLITTER KING', storm:'STORM' }[type] || 'VOID';
    const prefix = mods.map(m => m.name).slice(0, 2).join(' ');
    return 'THE ' + (prefix ? prefix + ' ' : '') + base;
  },
  finishBossKill(boss) {
    this.bossActive = false;
    this.bossCountdown = 0;
    this.bossKillTime = this.time;
    this.showBossBar = false;
    this.bossTier++;
    this.bossTimer = Math.max(42, 64 - this.bossTier * 1.6);
    this.spawnTimer = Math.max(this.spawnTimer, 1.6);
    Profile.data.stats.totalBossKills++;
    Profile.data.stats.bestDepth = Math.max(Profile.data.stats.bestDepth || 0, this.depth);
    const shards = Profile.addShards(45 + this.bossTier * 12);
    Profile.save();
    this.transmit('DIRECTOR', boss.name + ' ruptured the rules. +' + shards + ' shards.', '#ffd23f');
    if (this.state === 'playing') this.offerCorruption();
  },
  offerCorruption() {
    const calmFirstBoss = ['armoredhorde', 'unstablexp', 'collapsingvoid', 'bossblood'];
    const available = CORRUPTION_POOL.filter(c => !this.corruptions.some(active => active.id === c.id) && (this.bossTier > 1 || calmFirstBoss.includes(c.id)));
    const pool = available.length >= 3 ? available : CORRUPTION_POOL;
    this.pendingCorruptions = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    this.state = 'corruption';
    UI.showCorruptionChoice();
  },
  applyCorruption(id) {
    const corruption = CORRUPTION_POOL.find(c => c.id === id) || this.pendingCorruptions[0];
    if (corruption) {
      this.corruptions.push(corruption);
      corruption.apply(this);
      this.powerLevel += 2;
      spawnScreenText(W/2, H/2 - 40, corruption.name, '#ff0040', 32, 2.2);
      this.transmit('CORRUPTION', corruption.desc, '#ff0040');
    }
    this.pendingCorruptions = [];
    this.state = 'playing';
    UI.updateCorruption();
    UI.show('hud');
  },
  getNearestEnemy(x, y, exclude) {
    let nearest = null, minD = Infinity;
    for (const e of this.enemies) {
      if (e.dead || (exclude && exclude.has(e))) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < minD) { minD = d; nearest = e; }
    }
    if (this.boss && this.boss.entered && !(exclude && exclude.has(this.boss))) {
      const d = dist(x, y, this.boss.x, this.boss.y);
      if (d < minD) nearest = this.boss;
    }
    return nearest;
  },
  addScore(amount) {
    const mult = 1 + Math.floor(this.combo / 5) * 0.5;
    this.score += Math.floor(amount * mult);
  },
  gainXP(amount) {
    this.xp += amount * this.xpMult;
    if (this.state !== 'playing') return;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level++; this.xpNeeded = 4 + this.level * 2;
      this.passivePoints++;
      if (this.level % 5 === 0 && this.availablePacts.length > 0) this.pendingChoices.push('pact');
      else this.pendingChoices.push('upgrade');
    }
    this.processChoices();
  },
  processChoices() {
    if (this.pendingChoices.length === 0) {
      if (this.state === 'levelup') { this.state = 'playing'; UI.show('hud'); }
      return;
    }
    const next = this.pendingChoices.shift();
    if (next === 'pact') this.offerPact(); else this.levelUp();
  },
  levelUp() {
    this.state = 'levelup'; this.levelUpFlash = 1; Audio.levelup();
    UI.showLevelUp();
  },
  offerPact() {
    this.state = 'levelup'; this.levelUpFlash = 1; Audio.levelup();
    UI.showPactChoice();
  },
  applyPact(id) {
    const pact = PACTS.find(p => p.id === id);
    if (!pact) { this.state = 'playing'; UI.show('hud'); return; }
    pact.apply(this.player);
    this.availablePacts = this.availablePacts.filter(p => p !== id);
    this.activePacts.push(pact);
    this.pactsForged++;
    this.powerLevel += 3;
    spawnFloatText(this.player.x, this.player.y - 30, 'PACT FORGED', '#ff0040', 22);
    spawnParticles(this.player.x, this.player.y, 30, '#ff0040', 300, 5, 0.7);
    Game.shake = Math.max(Game.shake, 12);
    UI.updatePactIcons();
    this.processChoices();
  },
  unlockSkill(id) {
    if (!ACTIVE_SKILLS[id] || this.player.activeSkills.includes(id)) return;
    this.player.activeSkills.push(id);
    this.transmit('SKILL', ACTIVE_SKILLS[id].name + ' unlocked on key ' + ACTIVE_SKILLS[id].key + '.', '#00f0ff');
  },
  activateSkill(id) {
    if (this.state !== 'playing' || !this.player || !this.player.activeSkills.includes(id)) return;
    const skill = ACTIVE_SKILLS[id];
    if (!skill || (this.player.skillCooldowns[id] || 0) > 0) return;
    skill.use();
    this.player.skillCooldowns[id] = skill.cooldown * (1 - clamp(this.player.skillHaste || 0, 0, 0.45));
    UI.updateStatus();
  },
  toggleInventory() {
    if (this.state === 'inventory') { this.state = 'playing'; UI.show('hud'); return; }
    if (this.state !== 'playing' && this.state !== 'paused') return;
    this.state = 'inventory';
    UI.showInventory();
  },
  togglePassives() {
    if (this.state === 'passives') { this.state = 'playing'; UI.show('hud'); return; }
    if (this.state !== 'playing' && this.state !== 'paused') return;
    this.state = 'passives';
    UI.showPassives();
  },
  openMerchant(merchant) {
    if (this.state !== 'playing' || this.merchantCooldown > 0) return;
    this.activeMerchant = merchant;
    this.state = 'merchant';
    UI.showMerchant(merchant);
  },
  buyMerchantItem(idx) {
    const m = this.activeMerchant; if (!m || !m.stock[idx]) return;
    const item = m.stock[idx], cost = item.value * 2;
    if (Profile.data.voidShards < cost || this.inventory.length >= this.inventoryLimit) return;
    Profile.data.voidShards -= cost; Profile.save();
    this.inventory.push(item); m.stock.splice(idx, 1);
    UI.showMerchant(m); UI.updateStatus();
  },
  sellItem(id) {
    const idx = this.inventory.findIndex(i => i.id === id);
    if (idx < 0) return;
    const item = this.inventory.splice(idx, 1)[0];
    Profile.addShards(Math.max(1, Math.floor(item.value * 0.55)));
    this.gainXP(Math.max(1, Math.floor(item.value / 8)));
    UI.showInventory();
  },
  sellAllInventory() {
    let total = 0;
    while (this.inventory.length) {
      const item = this.inventory.pop();
      total += Math.max(1, Math.floor(item.value * 0.55));
      this.gainXP(Math.max(1, Math.floor(item.value / 10)));
    }
    if (total) Profile.addShards(total);
    if (this.state === 'merchant') UI.showMerchant(this.activeMerchant);
    else UI.showInventory();
  },
  equipItem(id) {
    const idx = this.inventory.findIndex(i => i.id === id);
    if (idx < 0) return;
    const item = this.inventory.splice(idx, 1)[0];
    const old = this.equipment[item.slot];
    if (old) {
      this.applyGearStats(old, -1);
      this.inventory.push(old);
    }
    this.equipment[item.slot] = item;
    this.applyGearStats(item, 1);
    this.transmit('GEAR', item.name + ' equipped.', item.color);
    UI.showInventory();
    UI.updateStatus();
  },
  unequipItem(slot) {
    const item = this.equipment[slot];
    if (!item || this.inventory.length >= this.inventoryLimit) return;
    this.applyGearStats(item, -1);
    delete this.equipment[slot];
    this.inventory.push(item);
    if (slot === 'weapon') this.player.weaponElement = 'physical';
    this.transmit('GEAR', item.name + ' unequipped.', item.color);
    UI.showInventory();
    UI.updateStatus();
  },
  applyGearStats(item, dir) {
    const p = this.player; if (!p) return;
    for (const [k, v] of Object.entries(item.stats)) {
      const n = v * dir;
      if (k === 'damage') p.bulletDamage += n;
      else if (k === 'fireRate') p.fireRate *= dir > 0 ? Math.max(0.65, 1 - v) : 1 / Math.max(0.65, 1 - v);
      else if (k === 'maxHealth') { p.maxHealth += n; p.health = clamp(p.health + n, 1, p.maxHealth); }
      else if (k === 'armor') p.armor += n;
      else if (k === 'evasion') p.evasion += n;
      else if (k === 'energyShield') { p.maxEnergyShield += n; p.energyShield = clamp(p.energyShield + n, 0, p.maxEnergyShield); }
      else if (k.startsWith('resist_')) p.resists[k.replace('resist_', '')] = (p.resists[k.replace('resist_', '')] || 0) + n;
      else if (k.startsWith('elementDamage_')) p.elementDamage[k.replace('elementDamage_', '')] = (p.elementDamage[k.replace('elementDamage_', '')] || 0) + n;
    }
    if (item.slot === 'weapon' && dir > 0) p.weaponElement = item.element;
    if (item.uniqueSkill && dir > 0) this.unlockSkill(item.uniqueSkill);
  },
  buyPassive(id) {
    const node = PASSIVE_NODES.find(n => n.id === id);
    if (!node || this.passiveNodes.has(id) || this.passivePoints < node.cost) return;
    if (node.req && !this.passiveNodes.has(node.req)) return;
    this.passivePoints -= node.cost;
    this.passiveNodes.add(id);
    node.apply(this.player);
    this.powerLevel++;
    UI.showPassives();
    UI.updateStatus();
  },
  checkEvolution() {
    const p = this.player; if (!p) return;
    for (const evo of EVOLUTIONS) {
      if (p.appliedEvolutions.has(evo.id)) continue;
      if (evo.req.multishot && p.upgrades.multishot >= evo.req.multishot ||
          evo.req.pierce && p.upgrades.pierce >= evo.req.pierce ||
          evo.req.damage && p.upgrades.damage >= evo.req.damage ||
          evo.req.rapidfire && p.upgrades.rapidfire >= evo.req.rapidfire ||
          evo.req.speed && p.upgrades.speed >= evo.req.speed) {
        evo.apply(p);
        p.appliedEvolutions.add(evo.id);
        p.evolution = evo.name;
        this.powerLevel += 4;
        spawnFloatText(p.x, p.y - 30, 'EVOLUTION!', evo.name === 'RAILGUN' ? '#b794f6' : '#00f0ff', 24);
        spawnParticles(p.x, p.y, 40, '#00f0ff', 350, 5, 0.8);
        Audio.levelup(); Game.shake = Math.max(Game.shake, 10);
        UI.updateEvolution();
      }
    }
  },
  triggerSurge() {
    const types = [
      { id:'frenzy', name:'SPEED FRENZY', desc:'Enemies surge with speed' },
      { id:'xprush', name:'XP RUSH', desc:'3x XP, but enemies tougher' },
      { id:'bulletrain', name:'BULLET RAIN', desc:'Bullets rain from the void' },
      { id:'darkness', name:'VOID DARKNESS', desc:'The void closes in' },
    ];
    this.surge = types[randInt(0, types.length - 1)];
    this.surge.timer = 15; this.surge.rainTimer = 0;
    this.surgeActive = true;
    if (this.surge.id === 'frenzy') this.surgeSpeedMod = 1.8;
    if (this.surge.id === 'xprush') { this.xpMult = 3; this.surgeHpMult = 1.5; }
    if (this.surge.id === 'darkness') this.surgeSpeedMod = 1.25;
    UI.showSurge(this.surge.name);
    Audio.bossWarn(); this.damageFlash = 0.4;
    this.shake = Math.max(this.shake, 14);
  },
  endSurge() {
    this.surgeSpeedMod = 1; this.xpMult = 1; this.surgeHpMult = 1;
    this.surge = null; this.surgeActive = false;
    UI.hideSurge();
    spawnFloatText(this.player.x, this.player.y - 40, 'SURGE FADES', '#00f0ff', 20);
  },
  updateSurge(dt) {
    if (this.surgeActive && this.surge) {
      this.surge.timer -= dt;
      if (this.surge.id === 'bulletrain') {
        this.surge.rainTimer -= dt;
        if (this.surge.rainTimer <= 0) {
          this.surge.rainTimer = 0.8;
          const bx = this.player.x + rand(-W/2 + 40, W/2 - 40);
          Game.enemyBullets.push(new EnemyBullet(bx, this.player.y - H/2 - 20, rand(-30, 30), 280));
        }
      }
      if (this.surge.timer <= 0) this.endSurge();
    } else if (this.time > 60) {
      this.surgeTimer -= dt;
      if (this.surgeTimer <= 0) {
        this.surgeTimer = rand(70, 95);
        this.triggerSurge();
      }
    }
  },
  updateBiome(dt) {
    const d = dist(this.player.x, this.player.y, 0, 0);
    const newIdx = Math.floor(d / BIOME_RING) % BIOMES.length;
    if (newIdx !== this.biomeIndex) {
      const prevLoopTier = this.biomeLoopTier;
      this.biomeLoopTier = Math.floor(d / (BIOME_RING * BIOMES.length));
      this.biomePrevIndex = this.biomeIndex;
      this.biomeIndex = newIdx;
      this.biome = BIOMES[newIdx];
      this.biomeTween = 0;
      this.hazards.length = 0;
      spawnScreenText(W/2, H/2 - 40, 'ENTERING', this.biome.ambient, 26, 2);
      spawnScreenText(W/2, H/2, this.biome.name, this.biome.ambient, 40, 2.2);
      if (this.biomeLoopTier > prevLoopTier) {
        spawnScreenText(W/2, H/2 + 48, 'VOID TIER ' + (this.biomeLoopTier + 1), '#ff0040', 24, 2.5);
        Audio.bossWarn();
      }
      Audio.levelup(); this.shake = Math.max(this.shake, 10);
      UI.updateBiome();
    }
    if (this.biomeTween < 1) this.biomeTween = Math.min(1, this.biomeTween + dt * 0.8);
    if (this.biome.hazard) {
      this.hazardTimer -= dt;
      // Hazards spawn faster each biome loop tier.
      const hFloor = Math.max(1.0, 2.5 - this.biomeLoopTier * 0.4);
      if (this.hazardTimer <= 0) {
        this.hazardTimer = rand(hFloor, 5);
        const maxH = 14 + this.biomeLoopTier * 4;
        if (this.hazards.length < maxH) this.spawnHazard();
      }
    }
    this.shrineTimer -= dt;
    if (this.shrineTimer <= 0 && this.shrines.length < 3) {
      this.shrineTimer = rand(14, 24);
      const a = rand(0, TAU); const r = rand(220, 420);
      this.shrines.push(new Shrine(this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r));
    }
    if (this.merchantCooldown > 0) this.merchantCooldown -= dt;
    this.merchantTimer -= dt;
    if (this.merchantTimer <= 0 && this.merchants.length < 1 && !this.bossActive) {
      this.merchantTimer = rand(95, 130);
      const a = rand(0, TAU); const r = rand(360, 560);
      this.merchants.push(new Merchant(this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r));
      this.transmit('MERCHANT', 'A rift trader opened nearby.', '#ffd23f');
    }
    if (this.biome.ambientRate > 0) {
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = 1 / this.biome.ambientRate;
        const a = rand(0, TAU); const r = Math.max(W, H) * 0.6;
        spawnParticles(this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r, 1, this.biome.ambient, 60, 2, 3);
      }
    }
  },
  spawnHazard() {
    const a = rand(0, TAU); const r = rand(180, 380);
    const x = this.player.x + Math.cos(a) * r, y = this.player.y + Math.sin(a) * r;
    this.hazards.push(new Hazard(this.biome.hazard, x, y));
  },
  isOnIce(x, y) {
    if (this.biome.hazard !== 'ice') return false;
    for (const h of this.hazards) if (h.type === 'ice' && dist(x, y, h.x, h.y) < h.radius) return true;
    return false;
  },
  startBossCountdown() {
    this.bossCountdown = 3.99;
    spawnScreenText(W/2, H/2 - 80, 'WARNING', COLORS.boss, 28, 2);
    Audio.bossWarn();
  },
  updateBossCountdown(dt) {
    if (this.bossCountdown > 0) {
      const prev = Math.ceil(this.bossCountdown);
      this.bossCountdown -= dt;
      const now = Math.ceil(this.bossCountdown);
      if (now !== prev && now > 0) {
        spawnScreenText(W/2, H/2, String(now), COLORS.boss, 80, 1);
        Audio.tone(220, 'square', 0.15, 0.05);
      }
      if (this.bossCountdown <= 0) {
        this.bossCountdown = 0;
        const type = BOSS_TYPES[this.nextBossType % BOSS_TYPES.length];
        this.nextBossType++;
        this.boss = new Boss(type, this.bossTier);
        this.bossActive = true; this.showBossBar = true;
        this.bossTimer = Math.max(40, 60 - this.bossTier * 3);
        this.damageFlash = 0.5;
        spawnScreenText(W/2, H/2, this.boss.name, COLORS.boss, 36, 1.8);
        spawnScreenText(W/2, H/2 + 40, 'INCOMING', '#fff', 20, 1.6);
        this.transmit('DIRECTOR', this.boss.name + ' crossed into this volume.', COLORS.boss);
      }
    }
  },
  applyUpgrade(id) {
    const p = this.player;
    p.upgrades[id]++;
    switch (id) {
      case 'rapidfire': p.fireRate *= 0.82; break;
      case 'multishot': p.multishot++; break;
      case 'pierce': p.pierce++; break;
      case 'damage': p.bulletDamage++; break;
      case 'speed': p.speed *= 1.15; break;
      case 'vitality': p.maxHealth += 25; p.health = Math.min(p.maxHealth, p.health + 25); break;
      case 'magnet': p.magnetRange *= 1.6; break;
      case 'regen': p.regen += 2; break;
    }
    this.powerLevel++;
    this.checkEvolution();
    this.processChoices();
  },
  applyVoidUpgrade(id) { this.applyUpgrade(id); },
  getEnemyCap() {
    return Math.floor(30 + this.depth * 2.2 + this.biomeLoopTier * 6 + this.corruptions.length * 2);
  },
  spawnEnemy() {
    const maxActive = this.getEnemyCap();
    if (this.enemies.length >= maxActive) return;
    const cl = Game.cam.x - W/2 - 40, cr = Game.cam.x + W/2 + 40;
    const ct = Game.cam.y - H/2 - 40, cb = Game.cam.y + H/2 + 40;
    const side = randInt(0, 3); let x, y;
    if (side === 0) { x = rand(cl, cr); y = ct; }
    else if (side === 1) { x = cr; y = rand(ct, cb); }
    else if (side === 2) { x = rand(cl, cr); y = cb; }
    else { x = cl; y = rand(ct, cb); }
    const roster = Game.biome.enemies;
    let type = this.director ? this.director.chooseEnemyType(roster) : roster[randInt(0, roster.length - 1)];
    const eliteChance = this.director ? this.director.eliteChance() : clamp((this.time - 40) / 400, 0, 0.18) + this.biomeLoopTier * 0.05;
    if (this.time > 40 && Math.random() < eliteChance) {
      const affix = this.director ? this.director.eliteAffix() : ['fast', 'splitting', 'shielded'][randInt(0, 2)];
      this.enemies.push(new Enemy(x, y, type, { affix }));
    } else {
      this.enemies.push(new Enemy(x, y, type));
    }
    if (this.time > 25 && Math.random() < 0.004) this.spawnGoblin();
  },
  spawnGoblin() {
    if (this.goblin) return;
    const a = rand(0, TAU); const r = Math.max(W, H) * 0.55;
    const gx = this.player.x + Math.cos(a) * r, gy = this.player.y + Math.sin(a) * r;
    this.goblin = new Goblin(gx, gy);
    this.enemies.push(this.goblin);
    spawnScreenText(W/2, H/2 + 90, 'TREASURE GOBLIN!', '#ffd23f', 22);
    Audio.bossWarn();
  },
  recalcScaling(dt) {
    // --- depth: unified measure of how far into the run we are ---
    this.depth = this.time / 75 + this.powerLevel * 0.38 + this.bossTier * 1.25 + this.biomeLoopTier * 1.2;

    // --- threat: damage multiplier the world deals. Grows with depth AND player power ---
    // The stronger the build, the faster threat rises — self-balancing.
    this.threat = 1 + this.depth * 0.03 + this.powerLevel * 0.018 + this.corruptions.length * 0.02;

    // --- Enemy HP scales against the player's REAL damage output ---
    // Compute expected DPS directly from stats: this is what makes "too many projectiles
    // and damage" stop melting everything. As multishot/damage/fire rate/evolutions stack,
    // baseline enemies stay a consistent time-to-kill instead of becoming one-shot trash.
    const p = this.player;
    if (p) {
      const evoMult = 1 + (p.overclock ? 0.8 : 0) + (p.scatterBurst ? 0.3 : 0) + (p.railgun ? 0.4 : 0) + (p.aoeExplosion ? 0.5 : 0) + (p.ricochet ? 0.3 : 0);
      const dmgPerHit = p.bulletDamage * evoMult * (Game.pactDamageMult || 1) * (p.buffs.berserk ? 3 : 1);
      const shotsPerSec = (1 / p.fireRate) * p.multishot;
      const expectedDPS = dmgPerHit * shotsPerSec;
      const killTime = clamp(0.34 + this.depth * 0.012 + this.corruptions.length * 0.018, 0.34, 1.25); // baseline enemy dies in ~this many seconds
      const baseHp = 2;                                  // a drone's base HP
      const mult = clamp((expectedDPS * killTime) / baseHp, 1, 38);
      this.enemyHpMult = mult * this.surgeHpMult;
    }
  },
  update(dt) {
    if (this.state !== 'playing') return;
    if (this.hitPause > 0) { this.hitPause -= dt; return; }
    this.time += dt; this.gridOffset += dt * 20;
    this.recalcScaling(dt);

    if (this.combo > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.combo = 0; }
    if (this.damageFlash > 0) this.damageFlash -= dt * 3;
    if (this.levelUpFlash > 0) this.levelUpFlash -= dt * 3;
    this.shake *= 0.85;

    this.updateSurge(dt);
    this.updateBiome(dt);
    this.updateBossCountdown(dt);
    if (this.director) this.director.update(dt);
    if (this.objectives) this.objectives.update(dt);
    if (this.collapseTier > 0) {
      const safeR = 1800 + this.biomeLoopTier * 500;
      const d0 = dist(this.player.x, this.player.y, 0, 0);
      if (d0 > safeR) this.player.takeDamage((2 + this.collapseTier * 1.2) * this.threat * dt);
    }

    for (let i = this.phantomTrails.length - 1; i >= 0; i--) {
      const pt = this.phantomTrails[i];
      pt.life -= dt;
      if (pt.life <= 0) this.phantomTrails.splice(i, 1);
    }

    this.cam.x = lerp(this.cam.x, this.player.x, 0.1);
    this.cam.y = lerp(this.cam.y, this.player.y, 0.1);

    if (this.rival && this.rival.down && this.rival.respawnTimer > 100) this.rival = null;
    if (!this.rival && this.time > 10) {
      this.rivalSpawnTimer -= dt;
      if (this.rivalSpawnTimer <= 0) this.rival = new RivalSurvivor();
    }

    if (!this.bossActive && this.bossCountdown <= 0 && this.time - this.bossKillTime > 3) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const burst = this.depth > 18 && this.enemies.length < this.getEnemyCap() * 0.55 ? 2 : 1;
        for (let i = 0; i < burst; i++) this.spawnEnemy();
        // Spawn rate scales with depth (uncapped floor), modulated by pacts.
        this.spawnTimer = Math.max(0.38, (2.15 - this.time * 0.006 - this.depth * 0.018) * this.pactSpawnMod * this.corruptionSpawnMult);
      }
      this.bossTimer -= dt;
      if (this.bossTimer <= 0) {
        this.bossTimer = 9999;
        this.startBossCountdown();
      }
    }

    this.player.update(dt);
    if (this.rival) this.rival.update(dt);
    for (const b of this.bullets) b.update(dt);
    this.bullets = this.bullets.filter(b => !b.dead);
    for (const rb of this.rivalBullets) rb.update(dt);
    this.rivalBullets = this.rivalBullets.filter(rb => !rb.dead);
    for (const e of this.enemies) e.update(dt);
    this.enemies = this.enemies.filter(e => !e.dead);
    for (const eb of this.enemyBullets) eb.update(dt);
    this.enemyBullets = this.enemyBullets.filter(eb => !eb.dead);
    for (const o of this.orbs) o.update(dt);
    this.orbs = this.orbs.filter(o => !o.dead);
    for (const item of this.loot) item.update(dt);
    this.loot = this.loot.filter(item => !item.dead);
    for (const h of this.hazards) h.update(dt);
    this.hazards = this.hazards.filter(h => !h.dead);
    for (const s of this.shrines) s.update(dt);
    this.shrines = this.shrines.filter(s => !s.dead);
    for (const m of this.merchants) m.update(dt);
    this.merchants = this.merchants.filter(m => !m.dead);
    if (this.boss) { this.boss.update(dt); if (this.boss.dead) this.boss = null; }
    updateParticles(dt); updateFloatTexts(dt); updateScreenTexts(dt);
    this.handleCollisions();
    UI.updateHUD();
  },
  handleCollisions() {
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || b.hitSet.has(e)) continue;
        if (dist(b.x, b.y, e.x, e.y) < b.radius + e.radius) {
          e.takeDamage(b.damage, Math.atan2(b.vy, b.vx), b.element); b.hitSet.add(e);
          spawnParticles(b.x, b.y, 3, e.color, 150, 2, 0.2);
          if (b.pierce <= 0) {
            if (b.aoe) b.explode();
            if (b.rich && !b.dead && b.tryRicochet()) { b.pierce = 0; }
            else b.dead = true;
            break;
          }
          b.pierce--;
        }
      }
      if (!b.dead && this.boss && this.boss.entered && !b.hitSet.has(this.boss)) {
          if (dist(b.x, b.y, this.boss.x, this.boss.y) < b.radius + this.boss.radius) {
            this.boss.takeDamage(b.damage); b.hitSet.add(this.boss);
            spawnParticles(b.x, b.y, 3, COLORS.boss, 150, 2, 0.2);
          if (b.pierce <= 0) {
            if (b.aoe) b.explode();
            if (b.rich && !b.dead && b.tryRicochet()) { b.pierce = 0; }
            else b.dead = true;
          } else b.pierce--;
        }
      }
      if (!b.dead && this.rival && !this.rival.down && !b.hitSet.has(this.rival)) {
        if (dist(b.x, b.y, this.rival.x, this.rival.y) < b.radius + this.rival.radius) {
          this.rival.takeDamage(b.damage * 1.35);
          b.hitSet.add(this.rival);
          spawnParticles(b.x, b.y, 4, this.rival.color, 170, 2, 0.22);
          if (b.pierce <= 0) b.dead = true;
          else b.pierce--;
        }
      }
    }
    for (const rb of this.rivalBullets) {
      if (rb.dead) continue;
      if (rb.target === 'player') {
        if (dist(rb.x, rb.y, this.player.x, this.player.y) < rb.radius + this.player.radius) {
          this.player.takeDamage(rb.damage * 4.5 * this.rivalDamageTakenMult * (1 + this.rivalAggro * 0.15));
          rb.dead = true;
        }
        continue;
      }
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (dist(rb.x, rb.y, e.x, e.y) < rb.radius + e.radius) {
          e.takeDamage(rb.damage, Math.atan2(rb.vy, rb.vx));
          if (this.rival && !this.rival.down) this.rival.gainXP(0.4);
          rb.dead = true;
          break;
        }
      }
      if (!rb.dead && this.boss && this.boss.entered && dist(rb.x, rb.y, this.boss.x, this.boss.y) < rb.radius + this.boss.radius) {
        this.boss.takeDamage(rb.damage * 0.7);
        if (this.rival && !this.rival.down) this.rival.gainXP(0.25);
        rb.dead = true;
      }
    }
    for (const e of this.enemies) {
      if (dist(e.x, e.y, this.player.x, this.player.y) < e.radius + this.player.radius) {
        if (e.type === 'goblin') continue;
        const baseDmg = e.type === 'leech' ? 9 : 7;
        this.player.takeDamage(baseDmg * this.threat);
        if (!e.elite && e.type !== 'tank' && e.type !== 'frost' && e.type !== 'cinder') e.takeDamage(99);
        else e.takeDamage(20);
      }
    }
    for (const eb of this.enemyBullets) {
      if (dist(eb.x, eb.y, this.player.x, this.player.y) < eb.radius + this.player.radius) {
        this.player.takeDamage(6 * this.threat); eb.dead = true;
      } else if (this.rival && !this.rival.down && dist(eb.x, eb.y, this.rival.x, this.rival.y) < eb.radius + this.rival.radius) {
        this.rival.takeDamage(8 * this.threat);
        eb.dead = true;
      }
    }
    if (this.boss && this.boss.entered) {
      if (dist(this.boss.x, this.boss.y, this.player.x, this.player.y) < this.boss.radius + this.player.radius) {
        this.player.takeDamage(10 * this.threat);
      }
    }
    for (let i = this.phantomTrails.length - 1; i >= 0; i--) {
      const pt = this.phantomTrails[i];
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (dist(pt.x, pt.y, e.x, e.y) < this.player.radius + e.radius) {
          e.takeDamage(pt.dmg * 0.5);
        }
      }
      if (this.boss && this.boss.entered && dist(pt.x, pt.y, this.boss.x, this.boss.y) < this.player.radius + this.boss.radius) {
        this.boss.takeDamage(pt.dmg * 0.5);
      }
    }
  },
  render() {
    ctx.fillStyle = this.getSkyColor();
    ctx.fillRect(0, 0, W, H);
    this.renderBiomeMotif();
    this.renderGrid();

    ctx.save();
    if (this.shake > 0.5 && !this.reducedMotion) {
      ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
    }
    ctx.translate(-this.cam.x + W / 2, -this.cam.y + H / 2);

    for (const h of this.hazards) h.render();
    if (this.objectives) this.objectives.render();
    for (const s of this.shrines) s.render();
    for (const m of this.merchants) m.render();
    for (const o of this.orbs) o.render();
    for (const item of this.loot) item.render();
    for (const b of this.bullets) b.render();
    for (const rb of this.rivalBullets) rb.render();
    for (const eb of this.enemyBullets) eb.render();
    for (const e of this.enemies) e.render();
    for (const pt of this.phantomTrails) {
      const a = pt.life / pt.maxLife;
      ctx.globalAlpha = a * 0.5;
      ctx.shadowBlur = 12; ctx.shadowColor = COLORS.player;
      ctx.fillStyle = COLORS.player;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, this.player.radius * a, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    if (this.boss) this.boss.render();
    if (this.rival) this.rival.render();
    if (this.player) this.player.render();
    renderParticles();
    renderFloatTexts();
    ctx.restore();

    if (this.surgeActive && this.surge && this.surge.id === 'darkness') {
      const grad = ctx.createRadialGradient(W/2, H/2, 120, W/2, H/2, Math.max(W, H) * 0.6);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 0, 50, ${this.damageFlash * 0.3})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.levelUpFlash > 0) {
      ctx.fillStyle = `rgba(0, 240, 255, ${this.levelUpFlash * 0.2})`;
      ctx.fillRect(0, 0, W, H);
    }
    const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    renderScreenTexts();
  },
  renderGrid() {
    const size = this.biome.gridSize;
    const ox = this.cam.x - W / 2, oy = this.cam.y - H / 2;
    const offset = (this.gridOffset) % size;
    ctx.strokeStyle = this.biome.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -offset; x < W; x += size) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = -offset; y < H; y += size) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  },
  getSkyColor() {
    if (this.biomeTween >= 1) return this.biome.bg;
    const prev = BIOMES[this.biomePrevIndex] || this.biome;
    return mixHex(prev.bg, this.biome.bg, this.biomeTween);
  },
  renderBiomeMotif() {
    const biome = this.biome;
    const t = this.time;
    const ox = this.cam.x * 0.03;
    const oy = this.cam.y * 0.03;
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = biome.ambient;
    ctx.fillStyle = biome.ambient;
    ctx.lineWidth = 1;
    if (biome.motif === 'stars') {
      for (let i = 0; i < 34; i++) {
        const x = (i * 173 + ox) % (W + 80) - 40;
        const y = (i * 97 + oy) % (H + 80) - 40;
        const r = 1 + ((i * 7) % 3);
        ctx.globalAlpha = 0.08 + Math.sin(t + i) * 0.04;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    } else if (biome.motif === 'crystals') {
      for (let i = 0; i < 10; i++) {
        const x = (i * 211 - ox * 2) % (W + 140) - 70;
        const y = (i * 137 + oy) % (H + 120) - 60;
        const h = 34 + (i % 4) * 16;
        ctx.globalAlpha = 0.14;
        ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + 16, y); ctx.lineTo(x, y + h * 0.35); ctx.lineTo(x - 16, y); ctx.closePath(); ctx.stroke();
      }
    } else if (biome.motif === 'arcs') {
      for (let i = 0; i < 8; i++) {
        const x = (i * 240 + ox * 3) % (W + 180) - 90;
        const y = (i * 91 + oy) % (H + 160) - 80;
        ctx.globalAlpha = 0.1;
        ctx.beginPath(); ctx.arc(x, y, 34 + Math.sin(t * 1.5 + i) * 10, 0.2, 2.8); ctx.stroke();
      }
    } else if (biome.motif === 'snow') {
      for (let i = 0; i < 28; i++) {
        const x = (i * 151 + ox) % (W + 70) - 35;
        const y = (i * 83 + oy + t * (10 + i % 5)) % (H + 70) - 35;
        ctx.globalAlpha = 0.10;
        ctx.fillRect(x, y, 2, 10);
      }
    } else if (biome.motif === 'embers') {
      for (let i = 0; i < 22; i++) {
        const x = (i * 181 - ox) % (W + 90) - 45;
        const y = (i * 127 + oy - t * (18 + i % 7)) % (H + 90) - 45;
        ctx.globalAlpha = 0.10 + (i % 3) * 0.025;
        ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, TAU); ctx.fill();
      }
    } else if (biome.motif === 'rings') {
      ctx.translate(W / 2 - (this.cam.x % 60) * 0.2, H / 2 - (this.cam.y % 60) * 0.2);
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 0.08;
        ctx.beginPath(); ctx.arc(0, 0, 90 + i * 70 + Math.sin(t + i) * 12, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },
};

const UI = {
  show(id) {
    ['menu', 'pause', 'gameover', 'levelup', 'voidpact', 'corruption', 'archive', 'inventory', 'passives', 'merchant'].forEach(name => {
      const el = document.getElementById(name);
      if (el) el.classList.add('hidden');
    });
    const hud = document.getElementById('hud');
    if (id === 'menu' || id === 'gameover' || id === 'archive' || id === 'inventory' || id === 'passives' || id === 'merchant') hud.classList.add('hidden');
    else hud.classList.remove('hidden');
    if (id !== 'hud') {
      const el = document.getElementById(id);
      if (el) el.classList.remove('hidden');
    }
  },
  updateHighScore() {
    const hs = Profile.data ? Profile.data.highScore : Game.highScore;
    document.getElementById('menu-high-score').textContent = hs.toLocaleString();
    document.getElementById('gameover-high-score').textContent = hs.toLocaleString();
  },
  updateHUD() {
    const p = Game.player; if (!p) return;
    document.getElementById('health-fill').style.width = (p.health / p.maxHealth * 100) + '%';
    document.getElementById('health-text').textContent = Math.ceil(p.health);
    document.getElementById('score').textContent = Game.score.toLocaleString();
    document.getElementById('level').textContent = Game.level;
    document.getElementById('xp-fill').style.width = (Game.xp / Game.xpNeeded * 100) + '%';
    this.updateCompass();
    this.updateBuffs();
    this.updateMeta();
    this.updateStatus();
    this.updateObjective();
    this.updateRival();
    this.updateCorruption();
    const comboEl = document.getElementById('combo');
    if (Game.combo >= 5) {
      const mult = 1 + Math.floor(Game.combo / 5) * 0.5;
      comboEl.textContent = `${Game.combo}x COMBO ×${mult.toFixed(1)}`;
      comboEl.classList.add('active');
    } else { comboEl.textContent = ''; comboEl.classList.remove('active'); }
    const bossC = document.getElementById('boss-bar-container');
    if (Game.showBossBar && Game.boss) {
      bossC.classList.remove('hidden');
      document.getElementById('boss-fill').style.width = (Game.boss.health / Game.boss.maxHealth * 100) + '%';
    } else { bossC.classList.add('hidden'); }
  },
  showGameOver() {
    document.getElementById('final-score').textContent = Game.score.toLocaleString();
    document.getElementById('final-level').textContent = Game.level;
    document.getElementById('final-kills').textContent = Game.kills;
    document.getElementById('final-pacts').textContent = Game.pactsForged;
    const finalShards = document.getElementById('final-shards');
    if (finalShards) finalShards.textContent = Game.runShards;
    const m = Math.floor(Game.time / 60), s = Math.floor(Game.time % 60);
    document.getElementById('final-time').textContent = `${m}:${s.toString().padStart(2, '0')}`;
    this.updateHighScore();
    this.hideSurge();
    this.show('gameover');
  },
  updateBiome() {
    const el = document.getElementById('biome-name');
    if (el) el.textContent = Game.biome.name;
  },
  updateCompass() {
    const el = document.getElementById('compass-dist');
    if (!el || !Game.player) return;
    const d = Math.floor(dist(Game.player.x, Game.player.y, 0, 0));
    el.textContent = d + 'm';
    const depthEl = document.getElementById('depth-readout');
    if (depthEl) depthEl.textContent = 'D' + Game.depth.toFixed(1);
  },
  updateMeta() {
    const shards = document.getElementById('meta-shards');
    if (shards && Profile.data) shards.textContent = Profile.data.voidShards.toLocaleString();
    const run = document.getElementById('run-shards');
    if (run) run.textContent = Game.runShards.toLocaleString();
    const chip = document.getElementById('active-chip');
    if (chip && Profile.data) {
      const c = LOADOUT_CHIPS.find(item => item.id === Profile.data.selectedChip) || LOADOUT_CHIPS[0];
      chip.textContent = c.name;
    }
  },
  updateStatus() {
    const p = Game.player; if (!p) return;
    const skillCount = document.getElementById('skill-count');
    if (skillCount) {
      const ready = p.activeSkills.filter(id => (p.skillCooldowns[id] || 0) <= 0).length;
      const next = p.activeSkills.map(id => p.skillCooldowns[id] || 0).filter(v => v > 0).sort((a,b)=>a-b)[0] || 0;
      skillCount.textContent = `${ready}/${p.activeSkills.length} SKILLS${next ? ' CD ' + next.toFixed(0) + 's' : ''}`;
    }
    const def = document.getElementById('defense-readout');
    if (def) def.textContent = `A${Math.round(p.armor)} E${Math.round(p.evasion*100)} ES${Math.round(p.energyShield)}/${Math.round(p.maxEnergyShield)} P${Game.passiveNodes ? Game.passiveNodes.size : 0}/${PASSIVE_NODES.length}`;
  },
  updateObjective() {
    const panel = document.getElementById('objective-hud');
    if (!panel) return;
    const o = Game.objectives && Game.objectives.active;
    if (!o) {
      panel.classList.add('hidden-panel');
      panel.innerHTML = '<div class="panel-label">CONTRACT</div><div class="panel-main">STANDBY</div>';
      return;
    }
    panel.classList.remove('hidden-panel');
    const pct = clamp(o.progress / Math.max(1, o.goal), 0, 1) * 100;
    panel.innerHTML = `<div class="panel-label">RIFT CONTRACT</div><div class="panel-main">${o.name}</div><div class="panel-sub">${Math.ceil(o.timer)}s</div><div class="mini-bar"><span style="width:${pct}%"></span></div>`;
  },
  updateRival() {
    const panel = document.getElementById('rival-hud');
    if (!panel) return;
    const r = Game.rival;
    if (!r) {
      panel.classList.add('hidden-panel');
      panel.innerHTML = '<div class="panel-label">RIVAL</div><div class="panel-main">SIGNAL SEARCH</div>';
      return;
    }
    panel.classList.remove('hidden-panel');
    const hp = r.down ? 0 : clamp(r.health / r.maxHealth, 0, 1) * 100;
    const status = r.down ? `REBOOT ${Math.ceil(r.respawnTimer)}s` : r.evolution;
    panel.style.setProperty('--panel-accent', r.color);
    panel.innerHTML = `<div class="panel-label">RIVAL ${r.level} / N${r.nemesisRank}</div><div class="panel-main">${r.name}</div><div class="panel-sub">${status}</div><div class="mini-bar rival"><span style="width:${hp}%"></span></div>`;
  },
  updateCorruption() {
    const panel = document.getElementById('corruption-hud');
    if (!panel) return;
    const count = Game.corruptions.length;
    panel.innerHTML = `<div class="panel-label">CORRUPTION</div><div class="panel-main">${count}</div><div class="panel-sub">${count ? Game.corruptions.slice(-2).map(c => c.icon).join(' ') : 'CLEAN'}</div>`;
  },
  updateBuffs() {
    const c = document.getElementById('buff-icons');
    if (!c) return;
    const p = Game.player; if (!p) return;
    const labels = { berserk:'BERSERK', shield:'SHIELD', chronos:'CHRONOS', frenzy:'FRENZY', focus:'FOCUS' };
    const colors = { berserk:'#ff0040', shield:'#00f0ff', chronos:'#b794f6', frenzy:'#ffd23f', focus:'#ffd23f' };
    let html = '';
    for (const k of Object.keys(p.buffs)) {
      if (p.buffs[k] <= 0) continue;
      html += `<span class="buff-icon" style="color:${colors[k]};border-color:${colors[k]};text-shadow:0 0 8px ${colors[k]}">${labels[k]} ${Math.ceil(p.buffs[k])}s</span>`;
    }
    if (c.innerHTML !== html) c.innerHTML = html;
  },
  updatePactIcons() {
    const c = document.getElementById('pact-icons');
    if (!c) return;
    c.innerHTML = '';
    for (const pact of Game.activePacts) {
      const span = document.createElement('span');
      span.className = 'pact-icon';
      span.textContent = pact.icon;
      span.title = pact.name;
      c.appendChild(span);
    }
  },
  updateEvolution() {
    const el = document.getElementById('evolution-name');
    if (el) el.textContent = Game.player && Game.player.evolution ? Game.player.evolution : '';
  },
  updateBossLabel(name) {
    const el = document.getElementById('boss-label');
    if (el) el.textContent = name;
  },
  showCorruptionChoice() {
    const container = document.getElementById('corruption-cards');
    if (!container) return;
    container.innerHTML = '';
    for (const c of Game.pendingCorruptions) {
      const card = document.createElement('div');
      card.className = 'corruption-card';
      card.innerHTML = `<div class="corruption-icon">${c.icon}</div><div class="corruption-name">${c.name}</div><div class="corruption-desc">${c.desc}</div>`;
      card.onclick = () => Game.applyCorruption(c.id);
      container.appendChild(card);
    }
    this.show('corruption');
  },
  showArchive() {
    this.renderArchive();
    this.show('archive');
  },
  showInventory() {
    this.renderInventory();
    this.show('inventory');
  },
  renderInventory() {
    const grid = document.getElementById('inventory-grid');
    const summary = document.getElementById('equipment-summary');
    if (!grid || !summary) return;
    const equipped = GEAR_SLOTS.map(slot => Game.equipment[slot] ? `${SLOT_NAMES[slot]}: ${Game.equipment[slot].name}` : `${SLOT_NAMES[slot]}: empty`).join(' | ');
    summary.textContent = equipped;
    grid.innerHTML = '';
    const equippedItems = Object.values(Game.equipment);
    for (const item of [...equippedItems, ...Game.inventory]) {
      const equippedNow = equippedItems.includes(item);
      const card = document.createElement('div');
      card.className = 'gear-card';
      card.style.borderColor = item.color;
      card.innerHTML = `<div class="gear-rarity" style="color:${item.color}">${item.rarityName} ${SLOT_NAMES[item.slot]}</div><div class="gear-name">${item.name}${equippedNow ? ' (EQUIPPED)' : ''}</div><div class="gear-stats">${formatGearStats(item)}</div><div class="gear-actions"></div>`;
      const actions = card.querySelector ? card.querySelector('.gear-actions') : null;
      const equip = document.createElement('button');
      equip.className = 'mini-btn'; equip.textContent = equippedNow ? 'UNEQUIP' : 'EQUIP';
      equip.onclick = () => equippedNow ? Game.unequipItem(item.slot) : Game.equipItem(item.id);
      const sell = document.createElement('button');
      sell.className = 'mini-btn'; sell.textContent = 'SELL';
      sell.disabled = equippedNow;
      sell.onclick = () => Game.sellItem(item.id);
      if (actions) { actions.appendChild(equip); actions.appendChild(sell); }
      else { card.appendChild(equip); card.appendChild(sell); }
      grid.appendChild(card);
    }
    if (!grid.children.length) grid.innerHTML = '<div class="empty-note">No gear yet. Elites, rivals, and merchants are your best source.</div>';
  },
  showPassives() {
    this.renderPassives();
    this.show('passives');
  },
  renderPassives() {
    const grid = document.getElementById('passive-grid');
    const points = document.getElementById('passive-points');
    if (!grid || !points) return;
    points.textContent = Game.passivePoints;
    grid.innerHTML = '';
    for (const node of PASSIVE_NODES) {
      const owned = Game.passiveNodes && Game.passiveNodes.has(node.id);
      const locked = node.req && (!Game.passiveNodes || !Game.passiveNodes.has(node.req));
      const card = document.createElement('button');
      card.className = 'passive-node' + (owned ? ' owned' : '') + (locked ? ' locked' : '');
      card.innerHTML = `<span>${node.name}</span><small>${node.desc}</small><b>${owned ? 'OWNED' : locked ? 'LOCKED' : node.cost + ' PT'}</b>`;
      card.onclick = () => Game.buyPassive(node.id);
      grid.appendChild(card);
    }
  },
  showMerchant(merchant) {
    this.renderMerchant(merchant);
    this.show('merchant');
  },
  renderMerchant(merchant) {
    const grid = document.getElementById('merchant-grid');
    if (!grid || !merchant) return;
    grid.innerHTML = '';
    for (let i = 0; i < merchant.stock.length; i++) {
      const item = merchant.stock[i];
      const cost = item.value * 2;
      const card = document.createElement('button');
      card.className = 'gear-card merchant-card';
      card.style.borderColor = item.color;
      card.innerHTML = `<span class="gear-rarity" style="color:${item.color}">${item.rarityName} ${SLOT_NAMES[item.slot]}</span><span class="gear-name">${item.name}</span><span class="gear-stats">${formatGearStats(item)}</span><b>${cost} SHARDS</b>`;
      card.onclick = () => Game.buyMerchantItem(i);
      grid.appendChild(card);
    }
    if (!merchant.stock.length) grid.innerHTML = '<div class="empty-note">Sold out. The trader fades soon.</div>';
  },
  renderArchive() {
    const shards = document.getElementById('archive-shards');
    const stats = document.getElementById('archive-stats');
    const chips = document.getElementById('chip-grid');
    if (!Profile.data || !chips) return;
    if (shards) shards.textContent = Profile.data.voidShards.toLocaleString();
    if (stats) {
      const s = Profile.data.stats;
      stats.innerHTML = `<span>Best Depth ${s.bestDepth.toFixed(1)}</span><span>Boss Kills ${s.totalBossKills}</span><span>Rival Downs ${s.rivalDefeats}</span><span>Contracts ${s.contracts}</span>`;
    }
    chips.innerHTML = '';
    for (const chip of LOADOUT_CHIPS) {
      const unlocked = Profile.data.unlocks.includes(chip.id);
      const selected = Profile.data.selectedChip === chip.id;
      const card = document.createElement('button');
      card.className = 'chip-card' + (selected ? ' selected' : '') + (!unlocked ? ' locked' : '');
      card.innerHTML = `<span class="chip-name">${chip.name}</span><span class="chip-desc">${chip.desc}</span><span class="chip-cost">${unlocked ? (selected ? 'ACTIVE' : 'SELECT') : chip.cost + ' SHARDS'}</span>`;
      card.onclick = () => {
        if (unlocked) Profile.selectChip(chip.id);
        else Profile.unlockChip(chip.id);
        this.renderArchive();
        this.updateHighScore();
      };
      chips.appendChild(card);
    }
  },
  showTransmission(speaker, text, color) {
    const el = document.getElementById('transmission');
    if (!el) return;
    el.style.setProperty('--tx-color', color || '#00f0ff');
    el.innerHTML = `<span>${speaker}</span>${text}`;
    el.classList.remove('hidden');
    clearTimeout(this.txTimer);
    this.txTimer = setTimeout(() => el.classList.add('hidden'), 3600);
  },
  showPactChoice() {
    document.getElementById('pact-level').textContent = Game.level;
    const container = document.getElementById('pact-cards');
    container.innerHTML = '';
    const available = PACTS.filter(p => Game.availablePacts.includes(p.id));
    const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
    for (const pact of shuffled) {
      const card = document.createElement('div');
      card.className = 'pact-card';
      card.innerHTML = `<div class="pact-icon-large">${pact.icon}</div><div class="pact-name">${pact.name}</div><div class="pact-desc">${pact.desc}</div>`;
      card.onclick = () => Game.applyPact(pact.id);
      container.appendChild(card);
    }
    this.show('voidpact');
  },
  showSurge(name) {
    spawnScreenText(W/2, H/2 - 60, 'VOID SURGE', '#ff0040', 34, 2.5);
    spawnScreenText(W/2, H/2 - 20, name, '#ff0040', 26, 2.5);
  },
  hideSurge() {
    spawnScreenText(W/2, H/2 - 40, 'SURGE FADES', '#00f0ff', 24, 1.8);
  },
  showLevelUp() {
    document.getElementById('levelup-level').textContent = Game.level;
    const upgrades = [
      { id: 'rapidfire', name: 'Rapid Fire', desc: 'Fire 18% faster', icon: '⚡' },
      { id: 'multishot', name: 'Multi-Shot', desc: '+1 projectile', icon: '🔫' },
      { id: 'pierce', name: 'Pierce', desc: 'Bullets pierce +1', icon: '🎯' },
      { id: 'damage', name: 'Damage Up', desc: '+1 bullet damage', icon: '💥' },
      { id: 'speed', name: 'Speed Boost', desc: 'Move 15% faster', icon: '👟' },
      { id: 'vitality', name: 'Vitality', desc: '+25 max health', icon: '❤️' },
      { id: 'magnet', name: 'Magnet', desc: 'XP range +60%', icon: '🧲' },
      { id: 'regen', name: 'Regen', desc: 'Heal 2 HP/sec', icon: '🔄' },
    ];
    const shuffled = [...upgrades].sort(() => Math.random() - 0.5).slice(0, 3);
    const container = document.getElementById('upgrade-cards');
    container.innerHTML = '';
    for (const u of shuffled) {
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `<div class="upgrade-icon">${u.icon}</div><div class="upgrade-name">${u.name}</div><div class="upgrade-desc">${u.desc}</div>`;
      card.onclick = () => Game.applyUpgrade(u.id);
      container.appendChild(card);
    }
    this.show('levelup');
  },
};

let lastTime = 0;
function loop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;
  Game.update(dt);
  Game.render();
  requestAnimationFrame(loop);
}

window.addEventListener('load', () => {
  Game.init();
  requestAnimationFrame(loop);
});

})();
