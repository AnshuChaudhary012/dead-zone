// DEAD ZONE — Top-down zombie survival shooter
// Pure HTML5 Canvas 2D engine with desktop + mobile touch controls.
(function () {
  "use strict";

  const AudioFX = window.DeadZoneAudio;

  // ---------- Constants ----------
  const WORLD_W = 1920;
  const WORLD_H = 1440;
  const PLAYER_RADIUS = 17;
  const WALL_PAD = 42;
  const STORAGE_KEY = "deadzone_save_v1";

  const WEAPONS_BASE = [
    {
      id: "pistol",
      name: "M9 TAC",
      magSize: 15,
      reserveStart: Infinity,
      maxReserve: Infinity,
      fireRate: 0.22,
      reloadTime: 1.05,
      damage: 28,
      pellets: 1,
      spread: 0.035,
      speed: 980,
      range: 640,
      knockback: 110,
      shake: 3.2,
      auto: true,
      explosive: false,
      color: "#ffe49e",
      barrelLen: 26,
      ammoDrop: 0,
    },
    {
      id: "shotgun",
      name: "M870",
      magSize: 6,
      reserveStart: 24,
      maxReserve: 48,
      fireRate: 0.68,
      reloadTime: 1.55,
      damage: 20,
      pellets: 6,
      spread: 0.28,
      speed: 880,
      range: 360,
      knockback: 260,
      shake: 9.5,
      auto: true,
      explosive: false,
      color: "#ffd166",
      barrelLen: 31,
      ammoDrop: 8,
    },
    {
      id: "rifle",
      name: "MK-18",
      magSize: 30,
      reserveStart: 90,
      maxReserve: 180,
      fireRate: 0.1,
      reloadTime: 1.4,
      damage: 24,
      pellets: 1,
      spread: 0.065,
      speed: 1080,
      range: 720,
      knockback: 90,
      shake: 3.8,
      auto: true,
      explosive: false,
      color: "#b7ff9e",
      barrelLen: 32,
      ammoDrop: 30,
    },
    {
      id: "launcher",
      name: "M79",
      magSize: 3,
      reserveStart: 6,
      maxReserve: 15,
      fireRate: 0.85,
      reloadTime: 1.85,
      damage: 175,
      pellets: 1,
      spread: 0.03,
      speed: 620,
      range: 640,
      knockback: 420,
      shake: 11,
      auto: false,
      explosive: true,
      blastRadius: 128,
      color: "#ff8c42",
      barrelLen: 29,
      ammoDrop: 3,
    },
  ];

  const ZOMBIE_TYPES = {
    shambler: {
      radius: 17,
      hp: 60,
      speed: 96,
      damage: 12,
      score: 100,
      skin: "#6e8f64",
      shirt: "#3d4849",
      eye: "#d4ff7a",
    },
    runner: {
      radius: 14,
      hp: 40,
      speed: 182,
      damage: 10,
      score: 160,
      skin: "#7a8b68",
      shirt: "#6e2a2a",
      eye: "#ff9f43",
    },
    brute: {
      radius: 26,
      hp: 220,
      speed: 74,
      damage: 26,
      score: 320,
      skin: "#4f6853",
      shirt: "#2c343d",
      eye: "#ff4e3b",
    },
    spitter: {
      radius: 16,
      hp: 75,
      speed: 105,
      damage: 11,
      score: 220,
      skin: "#7ab04a",
      shirt: "#3d4d26",
      eye: "#b8ff29",
    },
    exploder: {
      radius: 18,
      hp: 52,
      speed: 132,
      damage: 16,
      score: 240,
      skin: "#9c5f4c",
      shirt: "#c44522",
      eye: "#ffe066",
      blastRadius: 112,
      blastDamage: 32,
    },
    boss: {
      radius: 38,
      hp: 1150,
      speed: 92,
      damage: 34,
      score: 1500,
      skin: "#445a47",
      shirt: "#261c1d",
      eye: "#ff2e2e",
      name: "ALPHA JUGGERNAUT",
    },
  };

  const UPGRADE_POOL = [
    {
      id: "damage",
      tag: "FIREPOWER",
      title: "+25% Weapon Damage",
      desc: "All guns hit harder, making waves fall faster.",
      apply() {
        player.damageMult *= 1.25;
      },
    },
    {
      id: "firerate",
      tag: "MOD",
      title: "+20% Fire Rate",
      desc: "Tighter cycling lets every gun shred hordes faster.",
      apply() {
        player.fireRateMult *= 0.83;
      },
    },
    {
      id: "reload",
      tag: "HANDLING",
      title: "Rapid Reload + Extended Mag",
      desc: "Reload 28% faster and add +25% magazine capacity.",
      apply() {
        player.reloadMult *= 0.72;
        for (const w of weapons) {
          w.magSize = Math.max(w.magSize + 1, Math.round(w.magSize * 1.25));
          w.mag = w.magSize;
        }
      },
    },
    {
      id: "vitality",
      tag: "ARMOR",
      title: "+35 Max HP & Full Heal",
      desc: "Reinforce your vest and restore all lost health.",
      apply() {
        player.maxHp += 35;
        player.hp = player.maxHp;
      },
    },
    {
      id: "mobility",
      tag: "AGILITY",
      title: "Sprint Boots & Dash CDR",
      desc: "Move 14% faster and recharge Dash 25% quicker.",
      apply() {
        player.speed *= 1.14;
        player.dashCooldown *= 0.75;
      },
    },
    {
      id: "ammo",
      tag: "RESUPPLY",
      title: "Heavy Ammo Crate + Medkit",
      desc: "Top off all guns, expand max reserve, and heal +45 HP.",
      apply() {
        for (const w of weapons) {
          if (Number.isFinite(w.maxReserve)) {
            w.maxReserve = Math.round(w.maxReserve * 1.3);
            w.reserve = w.maxReserve;
          }
          w.mag = w.magSize;
        }
        player.hp = Math.min(player.maxHp, player.hp + 45);
      },
    },
    {
      id: "vampiric",
      tag: "PERK",
      title: "Combat Medic",
      desc: "Recover 3 HP on every zombie kill.",
      apply() {
        player.lifeSteal += 3;
      },
    },
  ];

  // ---------- Obstacles (Quarantine Intersection Layout) ----------
  const OBSTACLES = [
    // Concrete barricades / abandoned vehicles / crates (symmetrical tactical cover)
    { x: 430, y: 310, w: 150, h: 68, kind: "car", color: "#3d4e59" },
    { x: 1340, y: 310, w: 150, h: 68, kind: "car", color: "#5e3c3c" },
    { x: 430, y: 1062, w: 150, h: 68, kind: "car", color: "#4e4d3a" },
    { x: 1340, y: 1062, w: 150, h: 68, kind: "car", color: "#3b424d" },

    { x: 870, y: 420, w: 180, h: 36, kind: "barrier" },
    { x: 870, y: 984, w: 180, h: 36, kind: "barrier" },
    { x: 560, y: 650, w: 36, h: 140, kind: "barrier" },
    { x: 1324, y: 650, w: 36, h: 140, kind: "barrier" },

    { x: 250, y: 670, w: 86, h: 86, kind: "crate" },
    { x: 1584, y: 670, w: 86, h: 86, kind: "crate" },
    { x: 920, y: 170, w: 80, h: 62, kind: "crate" },
    { x: 920, y: 1208, w: 80, h: 62, kind: "crate" },
  ];

  const STREET_LAMPS = [
    { x: 340, y: 260, color: "rgba(255, 194, 96, 0.22)" },
    { x: 1580, y: 260, color: "rgba(255, 194, 96, 0.22)" },
    { x: 340, y: 1180, color: "rgba(255, 194, 96, 0.22)" },
    { x: 1580, y: 1180, color: "rgba(255, 194, 96, 0.22)" },
    { x: 960, y: 720, color: "rgba(255, 224, 155, 0.12)" },
    { x: 140, y: 120, color: "rgba(239, 77, 60, 0.24)", blink: true },
    { x: 1780, y: 1320, color: "rgba(239, 77, 60, 0.24)", blink: true },
  ];

  const BARREL_SPAWNS = [
    { x: 745, y: 550 },
    { x: 1175, y: 550 },
    { x: 745, y: 890 },
    { x: 1175, y: 890 },
    { x: 370, y: 510 },
    { x: 1550, y: 930 },
  ];

  // ---------- DOM Refs ----------
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const elHud = document.getElementById("hud");
  const elWeaponBar = document.getElementById("weapon-bar");
  const elTouchControls = document.getElementById("touch-controls");
  const elDamageVignette = document.getElementById("damage-vignette");

  const elHpText = document.getElementById("hud-hp-text");
  const elHpBar = document.getElementById("hud-hp-bar");
  const elHpBarWrap = document.getElementById("hud-hp-bar-wrap");
  const elDashBar = document.getElementById("hud-dash-bar");
  const elWave = document.getElementById("hud-wave");
  const elRemaining = document.getElementById("hud-remaining");
  const elScore = document.getElementById("hud-score");
  const elCombo = document.getElementById("hud-combo");
  const elBossHud = document.getElementById("boss-hud");
  const elBossName = document.getElementById("boss-name");
  const elBossHpBar = document.getElementById("boss-hp-bar");

  const elWeaponName = document.getElementById("hud-weapon-name");
  const elMag = document.getElementById("hud-mag");
  const elReserve = document.getElementById("hud-reserve");
  const elReloadWrap = document.getElementById("hud-reload-wrap");
  const elReloadBar = document.getElementById("hud-reload-bar");

  const elBanner = document.getElementById("banner");
  const elBannerSub = document.getElementById("banner-sub");
  const elBannerTitle = document.getElementById("banner-title");

  const ovTitle = document.getElementById("overlay-title");
  const ovUpgrade = document.getElementById("overlay-upgrade");
  const ovPause = document.getElementById("overlay-pause");
  const ovGameOver = document.getElementById("overlay-gameover");
  const elUpgradeChoices = document.getElementById("upgrade-choices");

  const elTitleBestScore = document.getElementById("title-best-score");
  const elTitleBestWave = document.getElementById("title-best-wave");
  const elNewRecordBadge = document.getElementById("new-record-badge");
  const elGameOverEyebrow = document.getElementById("gameover-eyebrow");

  const elBtnMute = document.getElementById("btn-mute");
  const elIconSoundOn = document.getElementById("icon-sound-on");
  const elIconSoundOff = document.getElementById("icon-sound-off");

  const weaponSlots = Array.from(document.querySelectorAll(".weapon-slot"));
  const slotAmmoEls = [0, 1, 2, 3].map((i) => document.getElementById(`slot-ammo-${i}`));

  // ---------- Offscreen Ground & Decal Layers ----------
  const groundCanvas = document.createElement("canvas");
  groundCanvas.width = WORLD_W;
  groundCanvas.height = WORLD_H;
  const gctx = groundCanvas.getContext("2d");

  const decalCanvas = document.createElement("canvas");
  decalCanvas.width = WORLD_W;
  decalCanvas.height = WORLD_H;
  const dctx = decalCanvas.getContext("2d");

  function buildGroundTexture() {
    // Base weathered asphalt
    gctx.fillStyle = "#191f20";
    gctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle aggregate grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * WORLD_W;
      const y = Math.random() * WORLD_H;
      const shade = 20 + Math.floor(Math.random() * 18);
      gctx.fillStyle = `rgba(${shade + 5}, ${shade + 8}, ${shade + 8}, 0.55)`;
      gctx.fillRect(x, y, 2, 2);
    }

    // Sidewalks framing the four corners
    gctx.fillStyle = "#2b3233";
    const blockW = 620;
    const blockH = 440;
    const corners = [
      [0, 0],
      [WORLD_W - blockW, 0],
      [0, WORLD_H - blockH],
      [WORLD_W - blockW, WORLD_H - blockH],
    ];
    for (const [cx, cy] of corners) {
      gctx.fillRect(cx, cy, blockW, blockH);
      gctx.strokeStyle = "rgba(0,0,0,0.28)";
      gctx.lineWidth = 2;
      for (let x = cx; x <= cx + blockW; x += 62) {
        gctx.beginPath();
        gctx.moveTo(x, cy);
        gctx.lineTo(x, cy + blockH);
        gctx.stroke();
      }
      for (let y = cy; y <= cy + blockH; y += 62) {
        gctx.beginPath();
        gctx.moveTo(cx, y);
        gctx.lineTo(cx + blockW, y);
        gctx.stroke();
      }
    }

    // Concrete curbs
    gctx.strokeStyle = "#485152";
    gctx.lineWidth = 8;
    for (const [cx, cy] of corners) {
      gctx.strokeRect(cx, cy, blockW, blockH);
    }

    // Faded yellow center lane markings
    gctx.fillStyle = "rgba(218, 174, 62, 0.35)";
    for (let x = 60; x < WORLD_W - 60; x += 84) {
      if (x > blockW - 30 && x < WORLD_W - blockW + 30) continue;
      gctx.fillRect(x, WORLD_H / 2 - 4, 46, 8);
    }
    for (let y = 60; y < WORLD_H - 60; y += 84) {
      if (y > blockH - 30 && y < WORLD_H - blockH + 30) continue;
      gctx.fillRect(WORLD_W / 2 - 4, y, 8, 46);
    }

    // Crosswalks
    gctx.fillStyle = "rgba(220, 224, 214, 0.2)";
    for (let i = 0; i < 9; i++) {
      const y = blockH + 28 + i * 58;
      gctx.fillRect(blockW + 18, y, 76, 30);
      gctx.fillRect(WORLD_W - blockW - 94, y, 76, 30);
    }
    for (let i = 0; i < 10; i++) {
      const x = blockW + 34 + i * 62;
      gctx.fillRect(x, blockH + 18, 34, 72);
      gctx.fillRect(x, WORLD_H - blockH - 90, 34, 72);
    }

    // Subtle quarantine perimeter hazard stripe border
    gctx.save();
    gctx.fillStyle = "#121718";
    gctx.fillRect(0, 0, WORLD_W, WALL_PAD);
    gctx.fillRect(0, WORLD_H - WALL_PAD, WORLD_W, WALL_PAD);
    gctx.fillRect(0, 0, WALL_PAD, WORLD_H);
    gctx.fillRect(WORLD_W - WALL_PAD, 0, WALL_PAD, WORLD_H);

    // Hazard stripe inner edge
    gctx.strokeStyle = "rgba(247, 183, 49, 0.45)";
    gctx.lineWidth = 4;
    gctx.setLineDash([22, 18]);
    gctx.strokeRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);
    gctx.restore();

    // Oil stains / cracks
    for (let i = 0; i < 36; i++) {
      const x = 100 + Math.random() * (WORLD_W - 200);
      const y = 100 + Math.random() * (WORLD_H - 200);
      const r = 18 + Math.random() * 44;
      const grad = gctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, "rgba(8, 10, 10, 0.36)");
      grad.addColorStop(1, "rgba(8, 10, 10, 0)");
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(x, y, r, 0, Math.PI * 2);
      gctx.fill();
    }
  }

  function clearDecals() {
    dctx.clearRect(0, 0, WORLD_W, WORLD_H);
  }

  function addBloodDecal(x, y, angle, size = 1) {
    dctx.save();
    dctx.translate(x, y);
    dctx.rotate(angle);
    const blobs = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < blobs; i++) {
      const dist = Math.random() * 16 * size;
      const r = (3 + Math.random() * 7) * size;
      dctx.fillStyle = Math.random() < 0.5 ? "rgba(74, 18, 18, 0.52)" : "rgba(104, 24, 22, 0.42)";
      dctx.beginPath();
      dctx.ellipse(dist, (Math.random() - 0.5) * 10 * size, r * 1.25, r * 0.8, 0, 0, Math.PI * 2);
      dctx.fill();
    }
    dctx.restore();
  }

  function addScorchDecal(x, y, radius) {
    const grad = dctx.createRadialGradient(x, y, radius * 0.1, x, y, radius * 0.85);
    grad.addColorStop(0, "rgba(8, 8, 8, 0.72)");
    grad.addColorStop(0.5, "rgba(22, 16, 12, 0.45)");
    grad.addColorStop(1, "rgba(22, 16, 12, 0)");
    dctx.fillStyle = grad;
    dctx.beginPath();
    dctx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
    dctx.fill();
  }

  function addShellDecal(x, y, angle, color) {
    dctx.save();
    dctx.translate(x, y);
    dctx.rotate(angle);
    dctx.fillStyle = color;
    dctx.fillRect(-3, -1.3, 6, 2.6);
    dctx.restore();
  }

  // ---------- Save Data ----------
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { bestScore: 0, bestWave: 0 };
      const parsed = JSON.parse(raw);
      return {
        bestScore: Number(parsed.bestScore) || 0,
        bestWave: Number(parsed.bestWave) || 0,
      };
    } catch {
      return { bestScore: 0, bestWave: 0 };
    }
  }

  function persistSave(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  let saveData = loadSave();

  // ---------- State ----------
  let mode = "title"; // "title" | "playing" | "upgrade" | "paused" | "gameover"
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let elapsedTime = 0;
  let lastTs = 0;
  let bannerTimer = 0;

  let score = 0;
  let kills = 0;
  let shotsFired = 0;
  let shotsHit = 0;
  let combo = 0;
  let maxCombo = 1;
  let comboTimer = 0;
  let wave = 1;
  let spawnQueue = [];
  let spawnTimer = 0;
  let waveClearDelay = 0;

  let camera = { x: WORLD_W / 2, y: WORLD_H / 2, shake: 0 };
  let player = null;
  let weapons = [];
  let currentWeaponIdx = 0;

  let zombies = [];
  let bullets = [];
  let enemyProjectiles = [];
  let particles = [];
  let rings = [];
  let floatingTexts = [];
  let pickups = [];
  let barrels = [];
  let dashGhosts = [];

  // Input state
  const keys = new Set();
  const mouse = { x: vw / 2, y: vh / 2, down: false, active: false };
  let isTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

  const joyMove = { id: null, startX: 0, startY: 0, dx: 0, dy: 0 };
  const joyAim = { id: null, startX: 0, startY: 0, dx: 0, dy: 0, active: false };

  // ---------- Helpers ----------
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const distSq = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
  const rand = (min, max) => min + Math.random() * (max - min);

  function distPointToSegmentSq(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    if (len2 < 0.0001) return distSq(px, py, ax, ay);
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / len2, 0, 1);
    const cx = ax + t * abx;
    const cy = ay + t * aby;
    return distSq(px, py, cx, cy);
  }

  function updateTouchClass() {
    document.body.classList.toggle("is-touch", isTouch);
    elTouchControls.hidden = !(isTouch && mode === "playing");
  }

  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function circleVsRectPush(entity, r) {
    const minX = WALL_PAD + r;
    const maxX = WORLD_W - WALL_PAD - r;
    const minY = WALL_PAD + r;
    const maxY = WORLD_H - WALL_PAD - r;
    entity.x = clamp(entity.x, minX, maxX);
    entity.y = clamp(entity.y, minY, maxY);

    for (const o of OBSTACLES) {
      const closestX = clamp(entity.x, o.x, o.x + o.w);
      const closestY = clamp(entity.y, o.y, o.y + o.h);
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const overlap = r - d;
          entity.x += (dx / d) * overlap;
          entity.y += (dy / d) * overlap;
        } else {
          // Inside rect center fallback: push along nearest edge
          const left = entity.x - o.x;
          const right = o.x + o.w - entity.x;
          const top = entity.y - o.y;
          const bottom = o.y + o.h - entity.y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) entity.x = o.x - r;
          else if (m === right) entity.x = o.x + o.w + r;
          else if (m === top) entity.y = o.y - r;
          else entity.y = o.y + o.h + r;
        }
      }
    }
  }

  function pointInObstacle(x, y, pad = 0) {
    if (x < WALL_PAD + pad || x > WORLD_W - WALL_PAD - pad || y < WALL_PAD + pad || y > WORLD_H - WALL_PAD - pad) {
      return true;
    }
    for (const o of OBSTACLES) {
      if (x >= o.x - pad && x <= o.x + o.w + pad && y >= o.y - pad && y <= o.y + o.h + pad) {
        return true;
      }
    }
    return false;
  }

  function showBanner(sub, title, duration = 2.0) {
    elBannerSub.textContent = sub;
    elBannerTitle.textContent = title;
    elBanner.hidden = false;
    elBanner.style.animation = "none";
    void elBanner.offsetWidth;
    elBanner.style.animation = "";
    bannerTimer = duration;
  }

  // ---------- Game Initialization ----------
  function createWeapons() {
    return WEAPONS_BASE.map((w) => ({
      ...w,
      mag: w.magSize,
      reserve: w.reserveStart,
    }));
  }

  function spawnBarrels(fullReset = false) {
    if (fullReset) barrels = [];
    for (const sp of BARREL_SPAWNS) {
      if (barrels.length >= 6) break;
      const occupied = barrels.some((b) => distSq(b.x, b.y, sp.x, sp.y) < 400);
      if (!occupied && (fullReset || Math.random() < 0.45)) {
        barrels.push({ x: sp.x, y: sp.y, r: 17, hp: 38, maxHp: 38 });
      }
    }
  }

  function resetAmbientTitle() {
    clearDecals();
    zombies = [];
    bullets = [];
    enemyProjectiles = [];
    particles = [];
    rings = [];
    floatingTexts = [];
    pickups = [];
    dashGhosts = [];
    spawnBarrels(true);
    for (let i = 0; i < 14; i++) {
      const types = ["shambler", "shambler", "runner", "brute", "spitter"];
      const t = types[i % types.length];
      let x = rand(140, WORLD_W - 140);
      let y = rand(140, WORLD_H - 140);
      if (pointInObstacle(x, y, 36)) {
        x = WORLD_W / 2 + rand(-220, 220);
        y = WORLD_H / 2 + rand(-180, 180);
      }
      zombies.push(makeZombie(t, x, y, 1));
    }
    camera.x = WORLD_W / 2;
    camera.y = WORLD_H / 2;
  }

  function startNewGame() {
    AudioFX.unlock();
    clearDecals();
    score = 0;
    kills = 0;
    shotsFired = 0;
    shotsHit = 0;
    combo = 0;
    maxCombo = 1;
    comboTimer = 0;
    wave = 1;
    waveClearDelay = 0;

    player = {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      angle: 0,
      hp: 100,
      maxHp: 100,
      speed: 250,
      fireCooldown: 0,
      reloading: false,
      reloadTimer: 0,
      reloadDuration: 1,
      recoil: 0,
      muzzleTimer: 0,
      hurtFlash: 0,
      invuln: 0,
      dashTimer: 0,
      dashCooldown: 1.85,
      dashCdTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      damageMult: 1,
      fireRateMult: 1,
      reloadMult: 1,
      lifeSteal: 0,
      overdriveTimer: 0,
      walkCycle: 0,
    };

    weapons = createWeapons();
    currentWeaponIdx = 0;
    zombies = [];
    bullets = [];
    enemyProjectiles = [];
    particles = [];
    rings = [];
    floatingTexts = [];
    pickups = [];
    dashGhosts = [];
    spawnBarrels(true);

    camera.x = player.x;
    camera.y = player.y;
    camera.shake = 0;

    mode = "playing";
    ovTitle.hidden = true;
    ovUpgrade.hidden = true;
    ovPause.hidden = true;
    ovGameOver.hidden = true;
    elHud.hidden = false;
    elWeaponBar.hidden = false;
    updateTouchClass();
    updateWeaponBarUI();

    startWave(1);
    updateHUD();
  }

  function makeZombie(type, x, y, waveNum) {
    const base = ZOMBIE_TYPES[type];
    const hpScale = 1 + (waveNum - 1) * 0.14;
    const spdScale = 1 + Math.min(0.45, (waveNum - 1) * 0.035);
    return {
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: Math.random() * Math.PI * 2,
      radius: base.radius,
      hp: Math.round(base.hp * hpScale),
      maxHp: Math.round(base.hp * hpScale),
      speed: base.speed * spdScale * rand(0.92, 1.08),
      damage: Math.round(base.damage * (1 + (waveNum - 1) * 0.06)),
      score: base.score,
      hitFlash: 0,
      attackCd: 0,
      spitCd: rand(1.4, 2.8),
      wobble: Math.random() * Math.PI * 2,
      wanderAngle: Math.random() * Math.PI * 2,
    };
  }

  function startWave(waveNum) {
    wave = waveNum;
    spawnQueue = [];
    const total = Math.round(7 + waveNum * 4.5);

    for (let i = 0; i < total; i++) {
      const r = Math.random();
      if (waveNum >= 5 && r < 0.13) spawnQueue.push("exploder");
      else if (waveNum >= 4 && r < 0.28) spawnQueue.push("spitter");
      else if (waveNum >= 3 && r < 0.46) spawnQueue.push("brute");
      else if (waveNum >= 2 && r < 0.72) spawnQueue.push("runner");
      else spawnQueue.push("shambler");
    }

    if (waveNum % 5 === 0) {
      spawnQueue.push("boss");
    }

    spawnTimer = 0.4;
    if (waveNum > 1) spawnBarrels(false);
    AudioFX.waveStart();
    if (waveNum % 5 === 0) {
      showBanner("BOSS WAVE", `WAVE ${waveNum}`, 2.5);
    } else {
      showBanner("HOSTILES INBOUND", `WAVE ${waveNum}`, 1.9);
    }
  }

  function spawnFromEdge(type) {
    // Pick an edge spawn away from the player
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 10; attempt++) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { x = rand(WALL_PAD + 30, WORLD_W - WALL_PAD - 30); y = WALL_PAD + 24; }
      else if (side === 1) { x = WORLD_W - WALL_PAD - 24; y = rand(WALL_PAD + 30, WORLD_H - WALL_PAD - 30); }
      else if (side === 2) { x = rand(WALL_PAD + 30, WORLD_W - WALL_PAD - 30); y = WORLD_H - WALL_PAD - 24; }
      else { x = WALL_PAD + 24; y = rand(WALL_PAD + 30, WORLD_H - WALL_PAD - 30); }

      if (!player || distSq(x, y, player.x, player.y) > 360 * 360) break;
    }
    zombies.push(makeZombie(type, x, y, wave));
  }

  // ---------- Weapons & Combat ----------
  function selectWeapon(idx) {
    if (idx < 0 || idx >= weapons.length || idx === currentWeaponIdx) return;
    currentWeaponIdx = idx;
    player.reloading = false;
    player.reloadTimer = 0;
    player.fireCooldown = Math.max(player.fireCooldown, 0.08);
    updateWeaponBarUI();
    updateHUD();
  }

  function startReload() {
    if (mode !== "playing" || player.reloading) return;
    const w = weapons[currentWeaponIdx];
    if (w.mag >= w.magSize) return;
    if (Number.isFinite(w.reserve) && w.reserve <= 0) {
      AudioFX.emptyClick();
      return;
    }
    player.reloading = true;
    player.reloadDuration = w.reloadTime * player.reloadMult;
    player.reloadTimer = player.reloadDuration;
    AudioFX.reloadStart();
  }

  function triggerDash() {
    if (mode !== "playing" || player.dashTimer > 0 || player.dashCdTimer > 0) return;
    let dx = 0;
    let dy = 0;
    if (isTouch && (Math.abs(joyMove.dx) > 0.1 || Math.abs(joyMove.dy) > 0.1)) {
      dx = joyMove.dx;
      dy = joyMove.dy;
    } else {
      if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      player.dashDirX = dx / len;
      player.dashDirY = dy / len;
    } else {
      player.dashDirX = Math.cos(player.angle);
      player.dashDirY = Math.sin(player.angle);
    }
    player.dashTimer = 0.18;
    player.invuln = Math.max(player.invuln, 0.25);
    player.dashCdTimer = player.dashCooldown;
    camera.shake = Math.max(camera.shake, 3);
    AudioFX.dash();
  }

  function fireWeapon() {
    if (player.reloading || player.fireCooldown > 0) return;
    const w = weapons[currentWeaponIdx];
    if (w.mag <= 0) {
      if (!Number.isFinite(w.reserve) || w.reserve > 0) startReload();
      else AudioFX.emptyClick();
      player.fireCooldown = 0.22;
      return;
    }

    w.mag -= 1;
    player.fireCooldown = w.fireRate * player.fireRateMult;
    player.recoil = Math.min(10, player.recoil + (w.id === "shotgun" ? 7 : 4));
    player.muzzleTimer = 0.065;
    camera.shake = Math.max(camera.shake, w.shake);

    const dmgBoost = player.damageMult * (player.overdriveTimer > 0 ? 1.8 : 1);
    const muzzleX = player.x + Math.cos(player.angle) * w.barrelLen;
    const muzzleY = player.y + Math.sin(player.angle) * w.barrelLen;

    for (let i = 0; i < w.pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread;
      const a = player.angle + spread;
      bullets.push({
        x: muzzleX,
        y: muzzleY,
        prevX: muzzleX,
        prevY: muzzleY,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        damage: w.damage * dmgBoost,
        life: w.range / w.speed,
        knockback: w.knockback,
        color: w.color,
        explosive: w.explosive,
        blastRadius: w.blastRadius || 0,
        radius: w.explosive ? 6 : 3,
      });
    }
    shotsFired += 1;

    // Eject brass casing
    const ejectAngle = player.angle + Math.PI / 2 + rand(-0.35, 0.35);
    const shellColor = w.id === "shotgun" ? "#d64538" : w.id === "launcher" ? "#6d7d52" : "#e3bc5b";
    addShellDecal(
      player.x + Math.cos(ejectAngle) * rand(14, 24),
      player.y + Math.sin(ejectAngle) * rand(14, 24),
      Math.random() * Math.PI,
      shellColor
    );

    // Muzzle spark particles
    for (let i = 0; i < (w.id === "shotgun" ? 7 : 3); i++) {
      const a = player.angle + rand(-0.55, 0.55);
      const spd = rand(110, 290);
      particles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: rand(0.08, 0.16),
        maxLife: 0.16,
        size: rand(2, 4.5),
        color: "#ffea99",
      });
    }

    AudioFX.shoot(w.id);

    if (w.mag === 0 && (!Number.isFinite(w.reserve) || w.reserve > 0)) {
      startReload();
    }
    updateWeaponBarUI();
  }

  function spawnExplosion(x, y, radius, damage, hurtPlayerToo = false) {
    AudioFX.explosion();
    camera.shake = Math.max(camera.shake, 16);
    addScorchDecal(x, y, radius);
    rings.push({ x, y, r: 12, maxR: radius, life: 0.36, maxLife: 0.36, color: "#ff9234" });

    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = rand(60, radius * 3.1);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: rand(0.22, 0.62),
        maxLife: 0.62,
        size: rand(3, 11),
        color: i % 3 === 0 ? "#ffe066" : i % 3 === 1 ? "#ff6b2b" : "#383230",
      });
    }

    const r2 = radius * radius;
    // Damage zombies over a snapshot so recursive exploder chain-kills can't corrupt indices
    const zombieSnapshot = [...zombies];
    for (const z of zombieSnapshot) {
      if (z.hp <= 0) continue;
      const d2 = distSq(x, y, z.x, z.y);
      if (d2 <= r2) {
        const d = Math.sqrt(d2);
        const falloff = 1 - (d / radius) * 0.55;
        const nx = d > 1 ? (z.x - x) / d : 1;
        const ny = d > 1 ? (z.y - y) / d : 0;
        z.x += nx * 36 * falloff;
        z.y += ny * 36 * falloff;
        damageZombie(z, damage * falloff, Math.atan2(ny, nx));
      }
    }

    // Chain-trigger nearby barrels safely via snapshot
    const barrelSnapshot = [...barrels];
    for (const b of barrelSnapshot) {
      const bi = barrels.indexOf(b);
      if (bi === -1) continue;
      if (distSq(x, y, b.x, b.y) <= r2) {
        barrels.splice(bi, 1);
        spawnExplosion(b.x, b.y, 148, 260, true);
      }
    }

    if (hurtPlayerToo && player && player.invuln <= 0) {
      const d = Math.hypot(player.x - x, player.y - y);
      if (d < radius * 0.9) {
        damagePlayer(Math.round((1 - d / radius) * 32));
      }
    }
  }

  function damageZombie(z, amount, hitAngle) {
    if (z.hp <= 0) return;
    z.hp -= amount;
    z.hitFlash = 0.09;

    // Blood particles
    for (let i = 0; i < 4; i++) {
      const a = hitAngle + rand(-0.65, 0.65);
      const spd = rand(80, 220);
      particles.push({
        x: z.x,
        y: z.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: rand(0.14, 0.34),
        maxLife: 0.34,
        size: rand(2, 4.2),
        color: z.type === "spitter" ? "#9ef03c" : "#a32929",
      });
    }

    if (z.hp <= 0) {
      const idx = zombies.indexOf(z);
      if (idx !== -1) zombies.splice(idx, 1);
      addBloodDecal(z.x, z.y, hitAngle, z.type === "boss" ? 2.1 : z.type === "brute" ? 1.5 : 1.0);
      AudioFX.killZombie();

      kills += 1;
      combo += 1;
      comboTimer = 3.2;
      const mult = Math.min(8, 1 + Math.floor(combo / 4));
      maxCombo = Math.max(maxCombo, mult);
      const pts = z.score * mult;
      score += pts;

      if (player.lifeSteal > 0) {
        player.hp = Math.min(player.maxHp, player.hp + player.lifeSteal);
      }

      floatingTexts.push({
        x: z.x,
        y: z.y - z.radius,
        text: `+${pts}`,
        life: 0.72,
        maxLife: 0.72,
        color: mult >= 3 ? "#8ef052" : "#f7d36f",
      });

      if (z.type === "exploder") {
        spawnExplosion(z.x, z.y, ZOMBIE_TYPES.exploder.blastRadius, 145, true);
      } else if (z.type === "boss") {
        spawnExplosion(z.x, z.y, 160, 200, false);
        showBanner("TARGET ELIMINATED", "BOSS DOWN!", 2.0);
        pickups.push({ x: z.x - 24, y: z.y, kind: "heal", life: 22 });
        pickups.push({ x: z.x + 24, y: z.y, kind: "ammo", life: 22 });
        pickups.push({ x: z.x, y: z.y + 26, kind: "overdrive", life: 22 });
      } else {
        const dropRoll = Math.random();
        if (dropRoll < 0.09 && player.hp < player.maxHp * 0.92) {
          pickups.push({ x: z.x, y: z.y, kind: "heal", life: 16 });
        } else if (dropRoll < 0.24) {
          pickups.push({ x: z.x, y: z.y, kind: "ammo", life: 16 });
        } else if (dropRoll < 0.275) {
          pickups.push({ x: z.x, y: z.y, kind: "overdrive", life: 14 });
        }
      }
    } else {
      AudioFX.hitZombie();
    }
  }

  function damagePlayer(amount) {
    if (!player || player.invuln > 0 || amount <= 0) return;
    player.hp = Math.max(0, player.hp - amount);
    player.hurtFlash = 0.28;
    player.invuln = 0.42;
    camera.shake = Math.max(camera.shake, 10);
    AudioFX.playerHurt();

    floatingTexts.push({
      x: player.x,
      y: player.y - 26,
      text: `-${amount}`,
      life: 0.65,
      maxLife: 0.65,
      color: "#ff5e4d",
    });

    if (player.hp <= 0) {
      triggerGameOver();
    }
  }

  function triggerGameOver() {
    mode = "gameover";
    mouse.down = false;
    joyAim.active = false;
    elHud.hidden = true;
    elWeaponBar.hidden = true;
    elBanner.hidden = true;
    updateTouchClass();

    const isNewRecord = score > saveData.bestScore;
    if (isNewRecord) saveData.bestScore = score;
    if (wave > saveData.bestWave) saveData.bestWave = wave;
    persistSave(saveData);

    elNewRecordBadge.hidden = !isNewRecord;
    elGameOverEyebrow.hidden = isNewRecord;
    document.getElementById("go-score").textContent = score.toLocaleString();
    document.getElementById("go-wave").textContent = wave;
    document.getElementById("go-kills").textContent = kills;
    const acc = shotsFired > 0 ? Math.min(100, Math.round((shotsHit / shotsFired) * 100)) : 0;
    document.getElementById("go-acc").textContent = `${acc}%`;
    document.getElementById("go-combo").textContent = `x${maxCombo}`;
    document.getElementById("go-best").textContent = saveData.bestScore.toLocaleString();
    ovGameOver.hidden = false;
  }

  function openUpgradeMenu() {
    mode = "upgrade";
    mouse.down = false;
    joyAim.active = false;
    updateTouchClass();
    AudioFX.waveClear();

    // Pick 3 unique upgrades
    const pool = [...UPGRADE_POOL];
    const picked = [];
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }

    elUpgradeChoices.innerHTML = "";
    for (const u of picked) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "upgrade-btn";
      btn.innerHTML = `<span class="upg-tag">${u.tag}</span><span class="upg-title">${u.title}</span><span class="upg-desc">${u.desc}</span>`;
      btn.addEventListener("click", () => {
        u.apply();
        AudioFX.pickup("overdrive");
        ovUpgrade.hidden = true;
        mode = "playing";
        updateTouchClass();
        updateWeaponBarUI();
        startWave(wave + 1);
      });
      elUpgradeChoices.appendChild(btn);
    }

    ovUpgrade.hidden = false;
  }

  function togglePause() {
    if (mode === "playing") {
      mode = "paused";
      mouse.down = false;
      joyAim.active = false;
      ovPause.hidden = false;
      updateTouchClass();
    } else if (mode === "paused") {
      mode = "playing";
      ovPause.hidden = true;
      updateTouchClass();
      lastTs = performance.now();
    }
  }

  // ---------- Main Update ----------
  function update(dt) {
    elapsedTime += dt;

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) elBanner.hidden = true;
    }

    if (mode === "title") {
      updateTitleDemo(dt);
      return;
    }
    if (mode !== "playing") return;

    // Combo decay
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    // Player timers
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.recoil = Math.max(0, player.recoil - dt * 36);
    player.muzzleTimer = Math.max(0, player.muzzleTimer - dt);
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.dashCdTimer = Math.max(0, player.dashCdTimer - dt);
    player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);

    if (player.reloading) {
      player.reloadTimer -= dt;
      if (player.reloadTimer <= 0) {
        const w = weapons[currentWeaponIdx];
        const needed = w.magSize - w.mag;
        if (!Number.isFinite(w.reserve)) {
          w.mag = w.magSize;
        } else {
          const take = Math.min(needed, w.reserve);
          w.mag += take;
          w.reserve -= take;
        }
        player.reloading = false;
        AudioFX.reloadDone();
        updateWeaponBarUI();
      }
    }

    // Movement
    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashDirX * 720 * dt;
      player.y += player.dashDirY * 720 * dt;
      dashGhosts.push({ x: player.x, y: player.y, angle: player.angle, life: 0.22 });
    } else {
      let mx = 0;
      let my = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
      if (isTouch && (Math.abs(joyMove.dx) > 0.05 || Math.abs(joyMove.dy) > 0.05)) {
        mx += joyMove.dx;
        my += joyMove.dy;
      }
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      const speedMult = player.overdriveTimer > 0 ? 1.18 : 1;
      player.x += mx * player.speed * speedMult * dt;
      player.y += my * player.speed * speedMult * dt;
      if (len > 0.1) player.walkCycle += dt * 11;
    }

    circleVsRectPush(player, PLAYER_RADIUS);

    // Aim & fire
    let wantsFire = false;
    if (isTouch && joyAim.active) {
      player.angle = Math.atan2(joyAim.dy, joyAim.dx);
      if (Math.hypot(joyAim.dx, joyAim.dy) > 0.24) {
        wantsFire = true;
      }
    } else if (mouse.active) {
      const worldMouseX = mouse.x + camera.x - vw / 2;
      const worldMouseY = mouse.y + camera.y - vh / 2;
      player.angle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
      wantsFire = mouse.down;
    }

    if (wantsFire) fireWeapon();

    // Camera follow with subtle aim look-ahead
    const lookAhead = isTouch ? 34 : 68;
    const targetCamX = clamp(
      player.x + Math.cos(player.angle) * lookAhead,
      vw / 2 < WORLD_W / 2 ? vw / 2 : WORLD_W / 2,
      vw / 2 < WORLD_W / 2 ? WORLD_W - vw / 2 : WORLD_W / 2
    );
    const targetCamY = clamp(
      player.y + Math.sin(player.angle) * lookAhead,
      vh / 2 < WORLD_H / 2 ? vh / 2 : WORLD_H / 2,
      vh / 2 < WORLD_H / 2 ? WORLD_H - vh / 2 : WORLD_H / 2
    );
    camera.x += (targetCamX - camera.x) * Math.min(1, dt * 8.5);
    camera.y += (targetCamY - camera.y) * Math.min(1, dt * 8.5);
    camera.shake = Math.max(0, camera.shake - dt * 38);

    // Wave spawning
    if (spawnQueue.length > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0 && zombies.length < 34) {
        spawnFromEdge(spawnQueue.shift());
        spawnTimer = Math.max(0.24, 0.92 - wave * 0.055);
      }
    } else if (zombies.length === 0) {
      waveClearDelay += dt;
      if (waveClearDelay >= 1.1) {
        waveClearDelay = 0;
        openUpgradeMenu();
        return;
      }
    }

    // Update bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      let remove = b.life <= 0;

      // Obstacle hit
      if (!remove && pointInObstacle(b.x, b.y, 0)) {
        remove = true;
        if (b.explosive) {
          spawnExplosion(b.x, b.y, b.blastRadius, b.damage, true);
        } else {
          for (let k = 0; k < 4; k++) {
            const a = Math.atan2(-b.vy, -b.vx) + rand(-0.9, 0.9);
            particles.push({
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * rand(70, 190),
              vy: Math.sin(a) * rand(70, 190),
              life: rand(0.12, 0.24),
              maxLife: 0.24,
              size: rand(1.6, 3),
              color: "#ffd98f",
            });
          }
        }
      }

      // Barrel hit
      if (!remove) {
        for (let bi = barrels.length - 1; bi >= 0; bi--) {
          const bar = barrels[bi];
          const hr = bar.r + b.radius;
          if (distPointToSegmentSq(bar.x, bar.y, b.prevX, b.prevY, b.x, b.y) <= hr * hr) {
            shotsHit += 1;
            remove = true;
            if (b.explosive) {
              barrels.splice(bi, 1);
              spawnExplosion(bar.x, bar.y, 168, 290, true);
            } else {
              bar.hp -= b.damage;
              if (bar.hp <= 0) {
                const bx = bar.x;
                const by = bar.y;
                barrels.splice(bi, 1);
                spawnExplosion(bx, by, 152, 270, true);
              }
            }
            break;
          }
        }
      }

      // Zombie hit
      if (!remove) {
        for (let zi = zombies.length - 1; zi >= 0; zi--) {
          const z = zombies[zi];
          const hr = z.radius + b.radius;
          if (distPointToSegmentSq(z.x, z.y, b.prevX, b.prevY, b.x, b.y) <= hr * hr) {
            shotsHit += 1;
            remove = true;
            if (b.explosive) {
              spawnExplosion(b.x, b.y, b.blastRadius, b.damage, true);
            } else {
              const ang = Math.atan2(b.vy, b.vx);
              z.x += Math.cos(ang) * (b.knockback * (z.type === "boss" ? 0.015 : z.type === "brute" ? 0.04 : 0.08));
              z.y += Math.sin(ang) * (b.knockback * (z.type === "boss" ? 0.015 : z.type === "brute" ? 0.04 : 0.08));
              damageZombie(z, b.damage, ang);
            }
            break;
          }
        }
      }

      if (remove) bullets.splice(i, 1);
    }

    // Update enemy projectiles (spitter acid)
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const p = enemyProjectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      let hit = p.life <= 0 || pointInObstacle(p.x, p.y, 0);
      if (!hit && distSq(p.x, p.y, player.x, player.y) < (PLAYER_RADIUS + 7) ** 2) {
        damagePlayer(p.damage);
        hit = true;
      }
      if (hit) {
        for (let k = 0; k < 6; k++) {
          const a = Math.random() * Math.PI * 2;
          particles.push({
            x: p.x,
            y: p.y,
            vx: Math.cos(a) * rand(30, 120),
            vy: Math.sin(a) * rand(30, 120),
            life: rand(0.16, 0.35),
            maxLife: 0.35,
            size: rand(2.5, 4.8),
            color: "#9ff536",
          });
        }
        enemyProjectiles.splice(i, 1);
      }
    }

    // Update zombies (queue exploder detonations to keep iteration safe)
    const pendingExploders = [];
    for (let i = 0; i < zombies.length; i++) {
      const z = zombies[i];
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.attackCd = Math.max(0, z.attackCd - dt);
      z.wobble += dt * (z.type === "runner" ? 13 : 6.5);

      const dx = player.x - z.x;
      const dy = player.y - z.y;
      const d = Math.hypot(dx, dy) || 1;
      z.angle = Math.atan2(dy, dx);

      let move = true;
      if (z.type === "spitter" && d < 320 && d > 170) {
        move = false;
        z.spitCd -= dt;
        if (z.spitCd <= 0) {
          z.spitCd = rand(2.1, 3.0);
          AudioFX.acidSpit();
          enemyProjectiles.push({
            x: z.x + (dx / d) * 18,
            y: z.y + (dy / d) * 18,
            vx: (dx / d) * 330,
            vy: (dy / d) * 330,
            damage: z.damage,
            life: 1.6,
          });
        }
      }

      if (move) {
        z.x += (dx / d) * z.speed * dt;
        z.y += (dy / d) * z.speed * dt;
      }

      // Soft separation between zombies
      for (let j = i + 1; j < zombies.length; j++) {
        const o = zombies[j];
        const sx = z.x - o.x;
        const sy = z.y - o.y;
        const minDist = z.radius + o.radius;
        const sd2 = sx * sx + sy * sy;
        if (sd2 > 0.001 && sd2 < minDist * minDist) {
          const sd = Math.sqrt(sd2);
          const push = (minDist - sd) * 0.48;
          const nx = sx / sd;
          const ny = sy / sd;
          z.x += nx * push;
          z.y += ny * push;
          o.x -= nx * push;
          o.y -= ny * push;
        }
      }

      circleVsRectPush(z, z.radius);

      // Melee hit on player
      const touchDist = z.radius + PLAYER_RADIUS;
      if (distSq(z.x, z.y, player.x, player.y) < touchDist * touchDist) {
        if (z.attackCd <= 0) {
          damagePlayer(z.damage);
          z.attackCd = z.type === "runner" ? 0.58 : 0.85;
          if (z.type === "exploder") {
            pendingExploders.push(z);
            continue;
          }
        }
        // Slight pushback to avoid sticking
        const px = (z.x - player.x) / d;
        const py = (z.y - player.y) / d;
        z.x += px * 4;
        z.y += py * 4;
      }
    }

    for (const ex of pendingExploders) {
      if (ex.hp > 0) damageZombie(ex, 9999, 0);
    }

    // Update pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      if (p.life <= 0) {
        pickups.splice(i, 1);
        continue;
      }
      if (distSq(player.x, player.y, p.x, p.y) < (PLAYER_RADIUS + 20) ** 2) {
        AudioFX.pickup(p.kind);
        if (p.kind === "heal") {
          const heal = Math.round(player.maxHp * 0.32);
          player.hp = Math.min(player.maxHp, player.hp + heal);
          floatingTexts.push({ x: p.x, y: p.y - 12, text: `+${heal} HP`, life: 0.9, maxLife: 0.9, color: "#8ef052" });
        } else if (p.kind === "ammo") {
          for (const w of weapons) {
            if (Number.isFinite(w.maxReserve)) {
              w.reserve = Math.min(w.maxReserve, w.reserve + w.ammoDrop);
            }
          }
          floatingTexts.push({ x: p.x, y: p.y - 12, text: "+AMMO", life: 0.9, maxLife: 0.9, color: "#ffd166" });
          updateWeaponBarUI();
        } else if (p.kind === "overdrive") {
          player.overdriveTimer = 7.5;
          showBanner("DAMAGE & SPEED BOOST", "OVERDRIVE", 1.2);
        }
        pickups.splice(i, 1);
      }
    }

    updateEffects(dt);
    updateHUD();
  }

  function updateTitleDemo(dt) {
    // Gentle camera drift + ambient shambling horde behind title screen
    camera.x = WORLD_W / 2 + Math.sin(elapsedTime * 0.22) * 140;
    camera.y = WORLD_H / 2 + Math.cos(elapsedTime * 0.17) * 90;
    for (const z of zombies) {
      z.wobble += dt * 4.5;
      z.wanderAngle += (Math.random() - 0.5) * dt * 1.4;
      z.x += Math.cos(z.wanderAngle) * z.speed * 0.35 * dt;
      z.y += Math.sin(z.wanderAngle) * z.speed * 0.35 * dt;
      z.angle = z.wanderAngle;
      if (z.x < WALL_PAD + 50 || z.x > WORLD_W - WALL_PAD - 50) z.wanderAngle = Math.PI - z.wanderAngle;
      if (z.y < WALL_PAD + 50 || z.y > WORLD_H - WALL_PAD - 50) z.wanderAngle = -z.wanderAngle;
      circleVsRectPush(z, z.radius);
    }
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.93;
      p.vy *= 0.93;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      r.r = r.maxR * (1 - r.life / r.maxLife);
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const t = floatingTexts[i];
      t.y -= 36 * dt;
      t.life -= dt;
      if (t.life <= 0) floatingTexts.splice(i, 1);
    }
    for (let i = dashGhosts.length - 1; i >= 0; i--) {
      dashGhosts[i].life -= dt;
      if (dashGhosts[i].life <= 0) dashGhosts.splice(i, 1);
    }
  }

  // ---------- HUD Updates ----------
  function updateWeaponBarUI() {
    for (let i = 0; i < weapons.length; i++) {
      const w = weapons[i];
      const slot = weaponSlots[i];
      slot.classList.toggle("active", i === currentWeaponIdx);
      const total = Number.isFinite(w.reserve) ? w.mag + w.reserve : Infinity;
      slot.classList.toggle("empty", total === 0);
      slotAmmoEls[i].textContent = Number.isFinite(w.reserve) ? `${w.mag}/${w.reserve}` : "∞";
    }
  }

  function updateHUD() {
    if (!player) return;
    const hpPct = (player.hp / player.maxHp) * 100;
    elHpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    elHpBar.style.width = `${hpPct}%`;
    elHpBar.classList.toggle("healthy", hpPct > 45);
    elHpBarWrap.setAttribute("aria-valuenow", String(Math.ceil(player.hp)));

    const dashReadyPct = player.dashCdTimer <= 0 ? 100 : (1 - player.dashCdTimer / player.dashCooldown) * 100;
    elDashBar.style.width = `${clamp(dashReadyPct, 0, 100)}%`;

    elWave.textContent = String(wave);
    elRemaining.textContent = `${zombies.length + spawnQueue.length} LEFT`;
    elScore.textContent = score.toLocaleString();

    const mult = Math.min(8, 1 + Math.floor(combo / 4));
    elCombo.hidden = mult < 2;
    if (mult >= 2) elCombo.textContent = `x${mult}`;

    const boss = zombies.find((z) => z.type === "boss");
    elBossHud.hidden = !boss;
    if (boss) {
      elBossName.textContent = ZOMBIE_TYPES.boss.name;
      elBossHpBar.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    }

    const w = weapons[currentWeaponIdx];
    elWeaponName.textContent = w.name;
    elMag.textContent = String(w.mag);
    elReserve.textContent = Number.isFinite(w.reserve) ? String(w.reserve) : "∞";

    elReloadWrap.hidden = !player.reloading;
    if (player.reloading) {
      const pct = (1 - player.reloadTimer / player.reloadDuration) * 100;
      elReloadBar.style.width = `${clamp(pct, 0, 100)}%`;
    }

    // Damage / low-health vignette
    const lowHpPulse = player.hp < player.maxHp * 0.3 ? 0.25 + 0.14 * Math.sin(elapsedTime * 7.5) : 0;
    const hitAlpha = player.hurtFlash > 0 ? (player.hurtFlash / 0.28) * 0.72 : 0;
    elDamageVignette.style.opacity = String(clamp(Math.max(lowHpPulse, hitAlpha), 0, 0.85));
  }

  // ---------- Rendering ----------
  function render() {
    ctx.fillStyle = "#0a0e0f";
    ctx.fillRect(0, 0, vw, vh);

    const shakeX = camera.shake > 0.2 ? (Math.random() - 0.5) * camera.shake : 0;
    const shakeY = camera.shake > 0.2 ? (Math.random() - 0.5) * camera.shake : 0;
    const offX = vw / 2 - camera.x + shakeX;
    const offY = vh / 2 - camera.y + shakeY;

    ctx.save();
    ctx.translate(offX, offY);

    // Ground & decals
    ctx.drawImage(groundCanvas, 0, 0);
    ctx.drawImage(decalCanvas, 0, 0);

    // Pickups
    for (const p of pickups) {
      drawPickup(p);
    }

    // Explosive barrels
    for (const b of barrels) {
      drawBarrel(b);
    }

    // Dash trail ghosts
    for (const g of dashGhosts) {
      ctx.save();
      ctx.globalAlpha = (g.life / 0.22) * 0.35;
      ctx.fillStyle = "#63ecff";
      ctx.beginPath();
      ctx.arc(g.x, g.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Obstacles
    for (const o of OBSTACLES) {
      drawObstacle(o);
    }

    // Shockwave rings
    for (const r of rings) {
      const alpha = r.life / r.maxLife;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 6 * alpha + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Zombies
    for (const z of zombies) {
      drawZombie(z);
    }

    // Player & tactical laser sight
    if (player && mode !== "title") {
      drawLaserSight();
      drawPlayer();
    }

    // Projectiles
    for (const b of bullets) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.explosive ? 6 : 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.prevX, b.prevY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      if (b.explosive) {
        ctx.fillStyle = "#fff1c1";
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const p of enemyProjectiles) {
      ctx.save();
      ctx.fillStyle = "#9ff536";
      ctx.shadowColor = "#9ff536";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ambient streetlamps & emergency beacons
    for (const lamp of STREET_LAMPS) {
      if (lamp.blink && Math.sin(elapsedTime * 5.2 + lamp.x) < 0) continue;
      const grad = ctx.createRadialGradient(lamp.x, lamp.y, 6, lamp.x, lamp.y, 195);
      grad.addColorStop(0, lamp.color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 195, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating combat text
    for (const t of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#080b0b";
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    ctx.restore();

    // Subtle atmospheric screen vignette
    const vig = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.34, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(5, 8, 9, 0.56)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vw, vh);
  }

  function drawObstacle(o) {
    // Ground contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.fillRect(o.x + 7, o.y + 9, o.w, o.h);

    if (o.kind === "car") {
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.roundRect(o.x, o.y, o.w, o.h, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Roof & windshields
      ctx.fillStyle = "rgba(18, 25, 29, 0.76)";
      ctx.beginPath();
      ctx.roundRect(o.x + 30, o.y + 9, o.w - 60, o.h - 18, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fillRect(o.x + 42, o.y + 13, o.w - 84, o.h - 26);
      // Tail lights
      ctx.fillStyle = "rgba(239, 77, 60, 0.65)";
      ctx.fillRect(o.x + 2, o.y + 8, 5, 13);
      ctx.fillRect(o.x + 2, o.y + o.h - 21, 5, 13);
    } else if (o.kind === "barrier") {
      ctx.fillStyle = "#5a6263";
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = "#313738";
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      // Caution stripes
      ctx.fillStyle = "#d99f26";
      const horiz = o.w > o.h;
      if (horiz) {
        for (let x = o.x + 12; x < o.x + o.w - 14; x += 28) {
          ctx.fillRect(x, o.y + 3, 14, 7);
        }
      } else {
        for (let y = o.y + 12; y < o.y + o.h - 14; y += 28) {
          ctx.fillRect(o.x + 3, y, 7, 14);
        }
      }
    } else {
      // Wooden supply crate
      ctx.fillStyle = "#5d4c37";
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = "#2d2419";
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      ctx.beginPath();
      ctx.moveTo(o.x + 4, o.y + 4);
      ctx.lineTo(o.x + o.w - 4, o.y + o.h - 4);
      ctx.moveTo(o.x + o.w - 4, o.y + 4);
      ctx.lineTo(o.x + 4, o.y + o.h - 4);
      ctx.stroke();
    }
  }

  function drawBarrel(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.arc(4, 5, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c9382a";
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b1210";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = "#f7b731";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 5, 0, Math.PI * 2);
    ctx.stroke();

    // Hazard icon dot
    ctx.fillStyle = "#f7b731";
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPickup(p) {
    const bob = Math.sin(elapsedTime * 5 + p.x) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    const pulse = 0.25 + 0.12 * Math.sin(elapsedTime * 6);
    const glowColor = p.kind === "heal" ? `rgba(142,240,82,${pulse})` : p.kind === "ammo" ? `rgba(247,183,49,${pulse})` : `rgba(72,219,251,${pulse})`;
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#161d1e";
    ctx.strokeStyle = p.kind === "heal" ? "#8ef052" : p.kind === "ammo" ? "#f7b731" : "#48dbfb";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ctx.strokeStyle;
    if (p.kind === "heal") {
      ctx.fillRect(-3, -7, 6, 14);
      ctx.fillRect(-7, -3, 14, 6);
    } else if (p.kind === "ammo") {
      ctx.fillRect(-6, -5, 3, 10);
      ctx.fillRect(-1.5, -5, 3, 10);
      ctx.fillRect(3, -5, 3, 10);
    } else {
      ctx.beginPath();
      ctx.moveTo(2, -8);
      ctx.lineTo(-5, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-2, 8);
      ctx.lineTo(5, -1);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLaserSight() {
    const w = weapons[currentWeaponIdx];
    const maxLen = Math.min(w.range, 360);
    const sx = player.x + Math.cos(player.angle) * (w.barrelLen - 4);
    const sy = player.y + Math.sin(player.angle) * (w.barrelLen - 4);
    let endX = sx;
    let endY = sy;
    const step = 12;
    for (let d = 0; d <= maxLen; d += step) {
      const tx = sx + Math.cos(player.angle) * d;
      const ty = sy + Math.sin(player.angle) * d;
      if (pointInObstacle(tx, ty, 0)) break;
      endX = tx;
      endY = ty;
    }

    ctx.save();
    // Subtle flashlight beam
    const cone = ctx.createRadialGradient(player.x, player.y, 12, player.x, player.y, 330);
    cone.addColorStop(0, "rgba(255, 240, 200, 0.14)");
    cone.addColorStop(1, "rgba(255, 240, 200, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.arc(player.x, player.y, 330, player.angle - 0.36, player.angle + 0.36);
    ctx.closePath();
    ctx.fill();

    // Red laser line
    ctx.strokeStyle = "rgba(239, 77, 60, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 92, 74, 0.85)";
    ctx.beginPath();
    ctx.arc(endX, endY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const w = weapons[currentWeaponIdx];
    ctx.save();
    ctx.translate(player.x, player.y);

    // Overdrive aura
    if (player.overdriveTimer > 0) {
      ctx.strokeStyle = "rgba(72, 219, 251, 0.72)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER_RADIUS + 8 + Math.sin(elapsedTime * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.arc(3, 5, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(player.angle);

    // Backpack
    ctx.fillStyle = "#3c4a3a";
    ctx.beginPath();
    ctx.roundRect(-18, -10, 10, 20, 4);
    ctx.fill();

    // Shoulders / vest
    ctx.fillStyle = player.hurtFlash > 0.14 ? "#ff8a7a" : "#3a5a68";
    ctx.beginPath();
    ctx.ellipse(-2, 0, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#162228";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Weapon body with recoil
    const rx = -player.recoil * 0.55;
    ctx.fillStyle = w.id === "launcher" ? "#4e5c40" : "#1f2426";
    ctx.fillRect(6 + rx, -3.5, w.barrelLen - 6, w.id === "shotgun" ? 6.5 : 5);
    ctx.fillStyle = "#5c6668";
    ctx.fillRect(10 + rx, -2, 8, 2.5);

    // Arms
    ctx.fillStyle = "#c9a585";
    ctx.beginPath();
    ctx.arc(10 + rx, 6, 4.2, 0, Math.PI * 2);
    ctx.arc(15 + rx, -2, 4.0, 0, Math.PI * 2);
    ctx.fill();

    // Helmet / head
    ctx.fillStyle = "#263338";
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#486168";
    ctx.beginPath();
    ctx.arc(2, 0, 7.2, -1.1, 1.1);
    ctx.fill();

    // Muzzle flash
    if (player.muzzleTimer > 0) {
      ctx.fillStyle = "#fff4bd";
      ctx.shadowColor = "#ffaa33";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(w.barrelLen + 4, 0, w.id === "shotgun" ? 13 : 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawZombie(z) {
    const info = ZOMBIE_TYPES[z.type];
    ctx.save();
    ctx.translate(z.x, z.y);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.arc(3, 5, z.radius, 0, Math.PI * 2);
    ctx.fill();

    // Exploder warning pulse
    if (z.type === "exploder") {
      const p = 0.25 + 0.22 * Math.sin(elapsedTime * 11 + z.wobble);
      ctx.fillStyle = `rgba(255, 110, 40, ${p})`;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius + 9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(z.angle);
    const armReach = Math.sin(z.wobble) * 3.2;

    // Outstretched arms
    ctx.fillStyle = z.hitFlash > 0 ? "#ffffff" : info.skin;
    ctx.beginPath();
    ctx.roundRect(4, -z.radius + 1 + armReach * 0.4, z.radius * 0.9, 6.5, 3);
    ctx.roundRect(4, z.radius - 7.5 - armReach * 0.4, z.radius * 0.9, 6.5, 3);
    ctx.fill();

    // Torso
    ctx.fillStyle = z.hitFlash > 0 ? "#ffe5e0" : info.shirt;
    ctx.beginPath();
    ctx.ellipse(-2, 0, z.radius * 0.72, z.radius * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Head
    ctx.fillStyle = z.hitFlash > 0 ? "#ffffff" : info.skin;
    ctx.beginPath();
    ctx.arc(2, 0, z.radius * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = info.eye;
    ctx.beginPath();
    ctx.arc(z.radius * 0.34, -z.radius * 0.2, z.type === "boss" ? 3.8 : 2.1, 0, Math.PI * 2);
    ctx.arc(z.radius * 0.34, z.radius * 0.2, z.type === "boss" ? 3.8 : 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Mini health bar for damaged tough zombies (non-boss)
    if (z.type !== "boss" && z.hp < z.maxHp) {
      const bw = z.radius * 1.9;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(z.x - bw / 2, z.y - z.radius - 10, bw, 4);
      ctx.fillStyle = "#ef4d3c";
      ctx.fillRect(z.x - bw / 2, z.y - z.radius - 10, bw * clamp(z.hp / z.maxHp, 0, 1), 4);
    }
  }

  // ---------- Loop ----------
  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ---------- Event Wiring ----------
  window.addEventListener("resize", resize);

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    AudioFX.unlock();
    keys.add(e.code);

    if (e.code === "KeyM") {
      toggleMute();
      return;
    }
    if (e.code === "Escape" || e.code === "KeyP") {
      if (mode === "playing" || mode === "paused") togglePause();
      return;
    }
    if (mode !== "playing") return;

    if (e.code === "Digit1") selectWeapon(0);
    else if (e.code === "Digit2") selectWeapon(1);
    else if (e.code === "Digit3") selectWeapon(2);
    else if (e.code === "Digit4") selectWeapon(3);
    else if (e.code === "KeyR") startReload();
    else if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") triggerDash();
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
    mouse.down = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      isTouch = false;
      updateTouchClass();
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    AudioFX.unlock();
    if (e.pointerType === "touch") {
      isTouch = true;
      updateTouchClass();
      return;
    }
    if (e.button === 0 && mode === "playing") {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      mouse.down = true;
    }
  });

  window.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") mouse.down = false;
  });

  window.addEventListener(
    "wheel",
    (e) => {
      if (mode !== "playing") return;
      const dir = e.deltaY > 0 ? 1 : -1;
      selectWeapon((currentWeaponIdx + dir + weapons.length) % weapons.length);
    },
    { passive: true }
  );

  // Weapon bar clicks
  for (const btn of weaponSlots) {
    btn.addEventListener("click", () => {
      AudioFX.unlock();
      if (mode !== "playing") return;
      selectWeapon(Number(btn.dataset.weapon));
    });
  }

  // Dual virtual joysticks
  const elJoyMove = document.getElementById("joy-move");
  const elJoyMoveKnob = document.getElementById("joy-move-knob");
  const elJoyAim = document.getElementById("joy-aim");
  const elJoyAimKnob = document.getElementById("joy-aim-knob");
  const JOY_MAX = 40;

  function bindJoystick(zoneEl, knobEl, state, onActiveChange) {
    zoneEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      AudioFX.unlock();
      isTouch = true;
      updateTouchClass();
      zoneEl.setPointerCapture(e.pointerId);
      const rect = zoneEl.getBoundingClientRect();
      state.id = e.pointerId;
      state.startX = rect.left + rect.width / 2;
      state.startY = rect.top + rect.height / 2;
      updateStick(e.clientX, e.clientY);
      if (onActiveChange) onActiveChange(true);
    });

    function updateStick(cx, cy) {
      let dx = cx - state.startX;
      let dy = cy - state.startY;
      const d = Math.hypot(dx, dy);
      if (d > JOY_MAX) {
        dx = (dx / d) * JOY_MAX;
        dy = (dy / d) * JOY_MAX;
      }
      state.dx = dx / JOY_MAX;
      state.dy = dy / JOY_MAX;
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    }

    zoneEl.addEventListener("pointermove", (e) => {
      if (state.id !== e.pointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    function release(e) {
      if (state.id !== e.pointerId) return;
      state.id = null;
      state.dx = 0;
      state.dy = 0;
      knobEl.style.transform = "translate(0px, 0px)";
      if (onActiveChange) onActiveChange(false);
    }

    zoneEl.addEventListener("pointerup", release);
    zoneEl.addEventListener("pointercancel", release);
  }

  bindJoystick(elJoyMove, elJoyMoveKnob, joyMove);
  bindJoystick(elJoyAim, elJoyAimKnob, joyAim, (active) => {
    joyAim.active = active;
  });

  document.getElementById("btn-touch-reload").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    AudioFX.unlock();
    startReload();
  });
  document.getElementById("btn-touch-dash").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    AudioFX.unlock();
    triggerDash();
  });

  // UI Buttons
  function toggleMute() {
    const m = AudioFX.setMuted(!AudioFX.isMuted());
    elBtnMute.setAttribute("aria-pressed", String(m));
    elBtnMute.setAttribute("aria-label", m ? "Unmute audio" : "Mute audio");
    elIconSoundOn.hidden = m;
    elIconSoundOff.hidden = !m;
  }

  function returnToMenu() {
    mode = "title";
    mouse.down = false;
    joyAim.active = false;
    elHud.hidden = true;
    elWeaponBar.hidden = true;
    elBanner.hidden = true;
    ovPause.hidden = true;
    ovGameOver.hidden = true;
    ovUpgrade.hidden = true;
    elTitleBestScore.textContent = saveData.bestScore.toLocaleString();
    elTitleBestWave.textContent = saveData.bestWave;
    ovTitle.hidden = false;
    updateTouchClass();
    resetAmbientTitle();
  }

  elBtnMute.addEventListener("click", toggleMute);
  document.getElementById("btn-pause").addEventListener("click", togglePause);
  document.getElementById("btn-start").addEventListener("click", startNewGame);
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-restart-pause").addEventListener("click", startNewGame);
  document.getElementById("btn-quit").addEventListener("click", returnToMenu);
  document.getElementById("btn-retry").addEventListener("click", startNewGame);
  document.getElementById("btn-menu").addEventListener("click", returnToMenu);

  // ---------- Boot ----------
  buildGroundTexture();
  resize();
  elTitleBestScore.textContent = saveData.bestScore.toLocaleString();
  elTitleBestWave.textContent = saveData.bestWave;
  resetAmbientTitle();
  updateTouchClass();
  requestAnimationFrame(loop);
})();
