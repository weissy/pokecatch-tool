// ==UserScript==
// @name         PokéCatch 个人助手（配队 / 运气 / 地图）
// @namespace    pokecatch-tool
// @version      0.15.3
// @updateURL    https://raw.githubusercontent.com/weissy/pokecatch-tool/main/pokecatch-tool.user.js
// @downloadURL  https://raw.githubusercontent.com/weissy/pokecatch-tool/main/pokecatch-tool.user.js
// @description  传说/阿尔宙斯/宝可方块首领/超级团体战/地下通道配队（真实战斗引擎模拟）、运气统计、超级石与天气提醒。仿 BGM 脚本的图标+展开窗口（CSP 安全，不使用 eval）。对应游戏版本 v0.6.421。
// @match        https://pokecatch-online.app/*
// @match        https://www.pokecatch-online.app/*
// @match        https://pokecatch.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==
// 对应游戏版本：v0.6.421（记录于 2027-01-02，游戏 CHANGELOG 版本号）

(function () {
  'use strict';
  if (window.__pctool) return;
  window.__pctool = true;

  /* ================================================================== *
   * 常量 / 兜底数据
   * ================================================================== */
  const SAVE_KEY = 'gachamon-save-v1';
  const TOOL_VERSION = '0.15.3';
  const GAME_VERSION = '0.6.421';
  const T_FAB_POS_KEY = 'pctool-fab-pos-v1';
  // 世界市场兜底配置（优先从游戏 bundle 读取，游戏更新频次时自动跟上）
  const T_WORLD_TRADE_FALLBACK = {
    SHINY_MOOD: [[0.15, 0.3, 0.6], [0.6, 1, 1], [0.2, 2, 1.6], [0.05, 3, 2.5]],
    SHINY_GOLDEN: []
  };
  const T_MARKET_LABELS = ['市场冷清', '市场平稳', '市场活跃', '市场火爆'];
  const T_MARKET_SHORT = ['冷清', '平稳', '活跃', '火爆'];
  const CFG = {
    event: 0.075,
    slotMs: 3600000,
    weekBosses: [71501, 73801, 73821, 77191, 71502, 73841, 73811, 73831],
    weatherChance: 0.54,
    market: T_WORLD_TRADE_FALLBACK
  };
  // 好友系统兜底配置（优先从游戏 bundle 读取；游戏更新好友规则时只需调整这里/解析）
  const T_FRIENDS_FALLBACK = {
    LEVELS: [1, 15, 40, 80],
    BONUS: [1.03, 1.06, 1.1, 1.15],
    SHINY_EGG: 0.01,
    LOOT: [0.03, 0.06, 0.1, 0.15]
  };
  const T_FRIEND_CLOUD_FALLBACK = {
    url: 'https://qglircqqrtgdvxawisoz.supabase.co',
    key: 'sb_publishable_BCiE_porcfjQJ-a7-H5tIA_uj_MriW8'
  };
  const T_UNDER_FRIEND_PREF_KEY = 'pctool-under-friends-v1';

  const WEATHER_ZH = {
    rain: '下雨', storm: '暴雨', blizzard: '暴风雪', gale: '强风', snow: '下雪',
    sun: '晴天', sand: '沙暴', fog: '雾', ash: '火山灰', breeze: '微风', clear: '晴朗',
    psyche: '精神场域'
  };
  const REGION_ZH = { kanto: '关都', johto: '城都', hoenn: '丰缘', sinnoh: '神奥', unova: '合众', kalos: '卡洛斯' };

  // 旧地区章节天气超级团体战（MegaChapters.RAIDS），章节号随游戏版本可能变化，运行时会从 bundle 校准
  const STONE_RAIDS = [
    { key: 'pidgeotite', mega: 70181, mon: '超级大比鸟', reg: 'kanto', chapter: 'Badge Roche', ch: 0, chapterZh: '灰色徽章', at: ['Route 1', 'Route 2'], atZh: '1 / 2号道路', when: 'gale', power: 1.138, hp: 7.56 },
    { key: 'slowbronite', mega: 70801, mon: '超级呆壳兽', reg: 'kanto', chapter: 'Badge Âme', ch: 4, chapterZh: '粉红徽章', at: ['Route 12-13'], atZh: '12-13号道路', when: 'rain', power: 0.6, hp: 7.2 },
    { key: 'gyaradosite', mega: 71301, mon: '超级暴鲤龙', reg: 'johto', chapter: 'Lac Colère', ch: 20, chapterZh: '愤怒之湖', at: ['Lac Colère'], atZh: '愤怒之湖', when: 'storm', power: 0.419, hp: 5.07 },
    { key: 'manectite', mega: 73101, mon: '超级雷电兽', reg: 'hoenn', chapter: 'Badge Dynamo', ch: 33, chapterZh: '发电徽章', at: ['Route 110'], atZh: '110号道路', when: 'storm', power: 2.15, hp: 7.27 },
    { key: 'altarianite', mega: 73341, mon: '超级七夕青鸟', reg: 'hoenn', chapter: 'Mont Chimnée', ch: 35, chapterZh: '烟囱山', at: ['Route 114'], atZh: '114号道路', when: 'gale', power: 0.82, hp: 5.2 },
    { key: 'absolite', mega: 73591, mon: '超级阿勃梭鲁', reg: 'hoenn', chapter: 'Badge Plume', ch: 37, chapterZh: '羽毛徽章', at: ['Route 120'], atZh: '120号道路', when: 'storm', power: 0.575, hp: 10.35 },
    { key: 'glalitite', mega: 73621, mon: '超级冰鬼护', reg: 'hoenn', chapter: 'Mont Mémoria', ch: 38, chapterZh: '送神山', at: ['Sommet du Mont Mémoria'], atZh: '送神山山顶', when: 'snow', power: 0.635, hp: 10.21 },
    { key: 'sharpedonite', mega: 73191, mon: '超级巨牙鲨', reg: 'hoenn', chapter: 'Badge Esprit', ch: 39, chapterZh: '心灵徽章', at: ['Route 124'], atZh: '124号道路', when: 'rain', power: 0.43, hp: 12.19 },
    { key: 'abomasite', mega: 74601, mon: '超级暴雪王', reg: 'sinnoh', chapter: 'Badge Glaçon', ch: 55, chapterZh: '冰河徽章', at: ['Route 216', 'Route 217'], atZh: '216 / 217号道路', when: 'blizzard', power: 0.5, hp: 14.68 },
    { key: 'lucarionite', mega: 74481, mon: '超级路卡利欧', reg: 'kalos', chapter: 'Badge Végétal', ch: 89, chapterZh: '植物徽章', at: ['Tour Maîtrise'], atZh: '精练之塔（可尔妮）', when: null, trainer: 'Cornélia', shiny: true, gem: 1, power: 0.42, hp: 10 }
  ];

  // 传奇超级团体战（MegaRaid）8 只轮换 Boss 兜底数据；运行时从 LegendZones.MEGA_ZONES 校准
  const MEGA_RAID_FALLBACK = [
    { mega: true, id: 71501, base: 150, zone: 'Caverne Azurée', region: 'kalos', level: 100, hp: 3.6, power: 0.95, burst: 'psystrike' },
    { mega: true, id: 71502, base: 150, zone: 'Caverne Azurée', region: 'kalos', level: 100, hp: 4.5, power: 0.75, burst: 'psystrike' },
    { mega: true, id: 73801, base: 380, zone: 'Île du Sud', region: 'kalos', level: 100, hp: 4.5, power: 0.83, burst: 'mist-ball' },
    { mega: true, id: 73811, base: 381, zone: 'Île du Sud', region: 'kalos', level: 100, hp: 4.5, power: 0.87, burst: 'luster-purge' },
    { mega: true, id: 73841, base: 384, zone: 'Pilier Céleste', region: 'kalos', level: 100, hp: 4.5, power: 0.68, burst: 'dragon-ascent' },
    { mega: true, id: 77191, base: 719, zone: 'Grotte Miroitante', region: 'kalos', level: 100, hp: 6, power: 1.68, burst: 'diamond-storm' },
    { mega: true, id: 73821, base: 382, zone: 'Caverne Fondmer', region: 'kalos', level: 100, hp: 4.5, power: 0.71, burst: 'origin-pulse' },
    { mega: true, id: 73831, base: 383, zone: 'Caverne Fondmer', region: 'kalos', level: 100, hp: 4.5, power: 0.79, burst: 'precipice-blades' }
  ];
  // 游走传说 8 只兜底数据；运行时从 LegendZones.ROAM_ZONES 校准
  const ROAM_ZONES_FALLBACK = [
    { roam: true, id: 243, region: 'johto', dex: [152, 251], level: 100, hp: 10, power: 0.6, weather: 'storm', cond: { kind: 'owns', ids: [243] } },
    { roam: true, id: 244, region: 'johto', dex: [152, 251], level: 100, hp: 10, power: 0.6, weather: 'sun', cond: { kind: 'owns', ids: [244] } },
    { roam: true, id: 245, region: 'johto', dex: [152, 251], level: 100, hp: 10, power: 0.6, weather: 'rain', cond: { kind: 'owns', ids: [245] } },
    { roam: true, id: 380, region: 'hoenn', dex: [252, 386], level: 100, hp: 10, power: 0.6, weather: 'breeze', cond: { kind: 'owns', ids: [380] } },
    { roam: true, id: 381, region: 'hoenn', dex: [252, 386], level: 100, hp: 10, power: 0.6, weather: 'breeze', cond: { kind: 'owns', ids: [381] } },
    { roam: true, id: 481, region: 'sinnoh', dex: [387, 493], level: 100, hp: 5, power: 2.2, cond: { kind: 'owns', ids: [481] } },
    { roam: true, id: 641, region: 'unova', dex: [494, 649], level: 100, hp: 10, power: 0.6, weather: 'gale', cond: { kind: 'owns', ids: [641] } },
    { roam: true, id: 642, region: 'unova', dex: [494, 649], level: 100, hp: 10, power: 0.6, weather: 'storm', cond: { kind: 'owns', ids: [642] } }
  ];
  const WORLDBOSS_FALLBACK = { SHIELD_DAYS: 3, CAPTURE_H: 24, PER_DAY: 3, TEAM: 6, BARS: 4, UNLOCK: 'sinnoh', RUN_S: 60, REF: 1300, RUN_EXP: 0.5, MIN_S: 20, MAX_S: 80, DPS: 1, SPREAD: 0.1, FALL_DAYS: 2, PART: 0.35, MIN_HP: 5e5, BOOST: [[0.5, 2], [0.8, 1.5]], CATCH: 0.01 };

  const BLOC_TASTE_KEYS = ['atk', 'def', 'spa', 'spd', 'spe'];
  const BLOC_TASTE_ZH = {
    atk: '辣味（攻击）', def: '酸味（防御）', spa: '涩味（特攻）', spd: '苦味（特防）', spe: '甜味（速度）',
    all: '多色（全属性均衡）'
  };
  const BLOC_ITEM_ZH = {
    'taste-spicy': '红色宝可方块', 'taste-sour': '黄色宝可方块', 'taste-dry': '蓝色宝可方块',
    'taste-bitter': '绿色宝可方块', 'taste-sweet': '粉红色宝可方块', 'mystery-candy': '彩虹宝可方块'
  };
  const BLOC_BOSS_FALLBACK = (function () {
    const steps = [
      { lv: 50 }, { lv: 70, g: 1 }, { lv: 85, g: 2 }, { lv: 100, g: 2 }, { lv: 100, r: 1, g: 3 },
      { lv: 100, r: 2, g: 3 }, { lv: 100, r: 3, g: 4 }, { lv: 100, r: 4, g: 5 }, { lv: 100, r: 5, rb: 3 }
    ];
    for (let t = 6; t <= 10; t++) steps.push({ lv: 100, r: t, g: 2 });
    const multi = [
      { lv: 50 }, { lv: 70, g: 2 }, { lv: 78, rb: 1, hp: 0.3 }, { lv: 85, g: 3 }, { lv: 92, rb: 1, hp: 0.3 },
      { lv: 100, g: 3 }, { lv: 100, r: 1, g: 4 }, { lv: 100, r: 1.5, rb: 1, hp: 0.3 }, { lv: 100, r: 2, g: 4 },
      { lv: 100, r: 2.5, rb: 1, hp: 0.3 }, { lv: 100, r: 3, g: 5 }, { lv: 100, r: 4, g: 5 }, { lv: 100, r: 5, rb: 1 }
    ];
    for (let t = 6; t <= 10; t++) multi.push({ lv: 100, r: t, g: 2 });
    return {
      MORE: ['kalos'], TEAM: 10, RIPOSTE_S: 150, HIT_S: 1.1, SPECIAL_S: 12, SPECIAL_X: 3,
      BOSS_S: 5, SPREAD_X: 0.5, LIKE: 0.2, BST: 560, HP_K: 200, TEAM_K: 1, BOSS_K: 1,
      STEPS: steps, MULTI: { TASTE: 'all', STEPS: multi },
      BOSSES: [143, 217, 463, 631, 317, 89, 518, 321, 71, 450, 306, 604, 473, 297, 214, 279],
      MOVES: {
        143: ['body-slam', 'crunch', 'earthquake'], 217: ['body-slam', 'crunch', 'close-combat'],
        463: ['body-slam', 'power-whip', 'earthquake'], 631: ['fire-blast', 'heat-wave', 'crunch'],
        317: ['sludge-bomb', 'gunk-shot', 'earthquake'], 89: ['gunk-shot', 'sludge-bomb', 'fire-blast'],
        518: ['psychic', 'zen-headbutt', 'hyper-voice'], 321: ['hydro-pump', 'water-spout', 'earthquake'],
        71: ['power-whip', 'leaf-blade', 'sludge-bomb'], 450: ['earthquake', 'stone-edge', 'crunch'],
        306: ['head-smash', 'iron-tail', 'earthquake'], 604: ['wild-charge', 'thunderbolt', 'crunch'],
        473: ['icicle-crash', 'earthquake', 'ice-shard'], 297: ['close-combat', 'brick-break', 'stone-edge'],
        214: ['megahorn', 'close-combat', 'stone-edge'], 279: ['hurricane', 'hydro-pump', 'air-slash']
      },
      SPREAD: ['earthquake', 'heat-wave', 'hyper-voice', 'water-spout'],
      FRAMES: [3, 6, 8]
    };
  })();

  const STONE_NAME_ZH = {
    pidgeotite: '大比鸟进化石', slowbronite: '呆壳兽进化石', gyaradosite: '暴鲤龙进化石',
    manectite: '雷电兽进化石', altarianite: '七夕青鸟进化石', absolite: '阿勃梭鲁进化石',
    glalitite: '冰鬼护进化石', sharpedonite: '巨牙鲨进化石', abomasite: '暴雪王进化石',
    lucarionite: '路卡利欧进化石',
    venusaurite: '妙蛙花进化石', 'charizardite-x': '喷火龙进化石Ｘ', 'charizardite-y': '喷火龙进化石Ｙ',
    blastoisinite: '水箭龟进化石', beedrillite: '大针蜂进化石', pinsirite: '凯罗斯进化石',
    scizorite: '巨钳螳螂进化石', heracronite: '赫拉克罗斯进化石', houndoominite: '黑鲁加进化石',
    tyranitarite: '班基拉斯进化石', sceptilite: '蜥蜴王进化石', blazikenite: '火焰鸡进化石',
    swampertite: '巨沼怪进化石', mawilite: '大嘴娃进化石', aggronite: '波士可多拉进化石',
    lopunnite: '长耳兔进化石',
    gengarite: '耿鬼进化石', ampharosite: '电龙进化石', medichamite: '恰雷姆进化石',
    cameruptite: '喷火驼进化石', banettite: '诅咒娃娃进化石', galladite: '艾路雷朵进化石',
    alakazite: '胡地进化石', kangaskhanite: '袋兽进化石', aerodactylite: '化石翼龙进化石',
    steelixite: '大钢蛇进化石', gardevoirite: '沙奈朵进化石', sablenite: '勾魂眼进化石',
    salamencite: '暴飞龙进化石', metagrossite: '巨金怪进化石', garchompite: '烈咬陆鲨进化石',
    audinite: '差不多娃娃进化石'
  };
  // 已拥有判定兜底：即使 mega.g/s 缺失，存档里有对应 mega 形态宝可梦也算已拥有
  const STONE_MEGA = {
    slowbronite: 70801, gyaradosite: 71301, absolite: 73591, abomasite: 74601,
    pidgeotite: 70181, manectite: 73101, altarianite: 73341, glalitite: 73621,
    sharpedonite: 73191, lucarionite: 74481
  };
  // 游戏内 0.6.252 野外掉落数据（Mega.DROPS）：通关卡洛斯后，击败指定家族按概率掉落
  const WILD_DROPS = [
    { gems: ['venusaurite'], loc: [{"ch":0,"zh":"常青森林"},{"ch":7,"zh":"常青森林"}], famZh: '妙蛙种子 / 妙蛙草 / 妙蛙花', rate: 0.01, when: null, atZh: '关都 · 常青森林' },
    { gems: ['charizardite-x', 'charizardite-y'], loc: [{"ch":1,"zh":"3号道路"},{"ch":3,"zh":"9号道路"}], famZh: '小火龙 / 火恐龙 / 喷火龙', rate: 0.01, when: 'night', atZh: '关都 · 3号道路 / 9号道路' },
    { gems: ['blastoisinite'], loc: [{"ch":0,"zh":"1号道路"},{"ch":7,"zh":"1号道路"},{"ch":1,"zh":"金球大桥"}], famZh: '杰尼龟 / 卡咪龟 / 水箭龟', rate: 0.01, when: 'rain', atZh: '关都 · 1号道路 / 金球大桥' },
    { gems: ['beedrillite'], loc: [{"ch":0,"zh":"常青森林"},{"ch":7,"zh":"常青森林"}], famZh: '独角虫 / 铁壳蛹 / 大针蜂', rate: 0.01, when: 'day', atZh: '关都 · 常青森林' },
    { gems: ['pinsirite'], loc: [{"ch":17,"zh":"自然公园"},{"ch":4,"zh":"狩猎地带"},{"ch":38,"zh":"狩猎地带"}], famZh: '凯罗斯', rate: 0.03, when: 'day', atZh: '城都 · 自然公园 / 关都 · 狩猎地带 / 丰缘 · 狩猎地带' },
    { gems: ['scizorite'], loc: [{"ch":17,"zh":"自然公园"}], famZh: '飞天螳螂 / 巨钳螳螂', rate: 0.03, when: 'day', atZh: '城都 · 自然公园' },
    { gems: ['heracronite'], loc: [{"ch":15,"zh":"33号道路"},{"ch":20,"zh":"42号道路"}], famZh: '赫拉克罗斯', rate: 0.03, when: 'day', atZh: '城都 · 33号道路 / 42号道路' },
    { gems: ['houndoominite'], loc: [], famZh: '戴鲁比 / 黑鲁加', rate: 0.015, when: 'night', atZh: '任意地点' },
    { gems: ['tyranitarite'], loc: [], famZh: '幼基拉斯 / 沙基拉斯 / 班基拉斯', rate: 0.03, when: null, atZh: '任意地点' },
    { gems: ['sceptilite'], loc: [{"ch":31,"zh":"101号道路"},{"ch":37,"zh":"119号道路"}], famZh: '木守宫 / 森林蜥蜴 / 蜥蜴王', rate: 0.01, when: null, atZh: '丰缘 · 101号道路 / 119号道路' },
    { gems: ['blazikenite'], loc: [{"ch":31,"zh":"102-103号道路"}], famZh: '火稚鸡 / 力壮鸡 / 火焰鸡', rate: 0.01, when: 'night', atZh: '丰缘 · 102-103号道路' },
    { gems: ['swampertite'], loc: [{"ch":31,"zh":"104号道路"},{"ch":36,"zh":"104号道路"}], famZh: '水跃鱼 / 沼跃鱼 / 巨沼怪', rate: 0.01, when: 'rain', atZh: '丰缘 · 104号道路' },
    { gems: ['mawilite'], loc: [], famZh: '大嘴娃', rate: 0.03, when: null, atZh: '任意地点' },
    { gems: ['aggronite'], loc: [{"ch":32,"zh":"石之洞窟"}], famZh: '可可多拉 / 可多拉 / 波士可多拉', rate: 0.01, when: null, atZh: '丰缘 · 石之洞窟' },
    { gems: ['lopunnite'], loc: [{"ch":50,"zh":"互动广场"},{"ch":49,"zh":"花苑花田"}], famZh: '卷卷耳 / 长耳兔', rate: 0.01, when: null, atZh: '神奥 · 互动广场 / 花苑花田' }
  ];
  // 游戏内地图拾取（Mega.SPOTS）：带对应宝可梦在指定地点拾取
  const SPOT_DROPS = [
    { gems: ['gengarite'], loc: [{"ch":4,"zh":"宝可梦塔"}], teamZh: '耿鬼', when: null, atZh: '关都 · 宝可梦塔' },
    { gems: ['ampharosite'], loc: [{"ch":19,"zh":"浅葱灯塔"}], teamZh: '电龙', when: null, atZh: '城都 · 浅葱灯塔' },
    { gems: ['medichamite'], loc: [{"ch":38,"zh":"送神山山顶"}], teamZh: '恰雷姆', when: 'fog', atZh: '丰缘 · 送神山山顶' },
    { gems: ['cameruptite'], loc: [{"ch":34,"zh":"112号道路"}], teamZh: '喷火驼', when: 'sun', atZh: '丰缘 · 112号道路' },
    { gems: ['banettite'], loc: [{"ch":38,"zh":"送神山山顶"}], teamZh: '诅咒娃娃', when: 'night', atZh: '丰缘 · 送神山山顶' },
    { gems: ['galladite'], loc: [{"ch":51,"zh":"209号道路"}], teamZh: '艾路雷朵 + 沙奈朵', when: null, atZh: '神奥 · 209号道路' }
  ];

  // 地点掉落对应章节（游戏 homeOf 逻辑）：chapter -> 章节天气预测所需气候权重
  const DROP_CHAPTERS = {
    0: { regZh: '关都', zh: '灰色徽章', climate: { rain: 7, storm: 1.5 } },
    1: { regZh: '关都', zh: '蓝色徽章', climate: { rain: 7, snow: 1, storm: 2 } },
    3: { regZh: '关都', zh: '彩虹徽章', climate: { rain: 8, snow: 2, storm: 2 } },
    4: { regZh: '关都', zh: '粉红徽章', climate: { rain: 8, storm: 2 } },
    7: { regZh: '关都', zh: '绿色徽章', climate: { rain: 10, storm: 2.5 } },
    15: { regZh: '城都', zh: '昆虫徽章', climate: { rain: 6, storm: 1.5 } },
    17: { regZh: '城都', zh: '雾徽章', climate: { rain: 7, storm: 1.5 } },
    19: { regZh: '城都', zh: '矿物徽章', climate: { rain: 2, storm: 0.5 } },
    20: { regZh: '城都', zh: '愤怒之湖', climate: { rain: 7, snow: 1, storm: 2 } },
    31: { regZh: '丰缘', zh: '岩石徽章', climate: { rain: 8, sun: 8, storm: 2 } },
    32: { regZh: '丰缘', zh: '拳击徽章', climate: { rain: 5, sun: 3, storm: 1.5 } },
    34: { regZh: '丰缘', zh: '热焰徽章', climate: { rain: 4, sun: 7, storm: 1.5, ash: 4 } },
    36: { regZh: '丰缘', zh: '天平徽章', climate: { sand: 6, sun: 7, rain: 1, storm: 0.5 } },
    37: { regZh: '丰缘', zh: '羽毛徽章', climate: { rain: 15, sun: 5, storm: 4.5 } },
    38: { regZh: '丰缘', zh: '送神山', climate: { rain: 8, sun: 5, storm: 2, fog: 3, snow: 1 }, event: { key: 'glalitite', when: 'snow', at: ['送神山山顶'] } },
    49: { regZh: '神奥', zh: '森林徽章', climate: { rain: 16, sun: 4.75, storm: 5 } },
    50: { regZh: '神奥', zh: '幽灵徽章', climate: { rain: 8, sun: 2.5, snow: 4, storm: 1.5 } },
    51: { regZh: '神奥', zh: '石版徽章', climate: { rain: 12, sun: 3, storm: 1.5, fog: 1 } }
  };
  const TIME_ZH = { day: '白天', night: '夜晚' };
  function condZh(when) {
    if (!when) return '无限制';
    return TIME_ZH[when] || WEATHER_ZH[when] || when;
  }
  const LEGEND_MEGA = {
    71501: { name: '超级超梦 X', base: 150, baseName: '超梦' },
    71502: { name: '超级超梦 Y', base: 150, baseName: '超梦' },
    73801: { name: '超级拉帝亚斯', base: 380, baseName: '拉帝亚斯' },
    73811: { name: '超级拉帝欧斯', base: 381, baseName: '拉帝欧斯' },
    73821: { name: '原始盖欧卡', base: 382, baseName: '盖欧卡' },
    73831: { name: '原始固拉多', base: 383, baseName: '固拉多' },
    73841: { name: '超级烈空坐', base: 384, baseName: '烈空坐' },
    77191: { name: '超级蒂安希', base: 719, baseName: '蒂安希' }
  };

  const LEGEND_FIXED_NAMES = {
    144: '急冻鸟', 145: '闪电鸟', 146: '火焰鸟', 150: '超梦', 151: '梦幻', 249: '洛奇亚', 250: '凤王',
    251: '时拉比', 377: '雷吉洛克', 378: '雷吉艾斯', 379: '雷吉斯奇鲁', 382: '盖欧卡', 383: '固拉多',
    384: '烈空坐', 385: '基拉祈', 386: '代欧奇希斯', 480: '由克希', 482: '亚克诺姆', 483: '帝牙卢卡',
    484: '帕路奇亚', 485: '席多蓝恩', 486: '雷吉奇卡斯', 487: '骑拉帝纳', 488: '克雷色利亚',
    491: '达克莱伊', 492: '谢米', 494: '比克提尼', 638: '勾帕路翁', 639: '代拉基翁', 640: '毕力吉翁',
    643: '莱希拉姆', 644: '捷克罗姆', 645: '土地云', 646: '酋雷姆', 647: '凯路迪欧', 648: '美洛耶塔',
    649: '盖诺赛克特', 716: '哲尔尼亚斯', 717: '伊裴尔塔尔', 718: '基格尔德', 719: '蒂安希',
    720: '胡帕', 721: '波尔凯尼恩',
    48701: '骑拉帝纳', 49201: '谢米', 64101: '龙卷云', 64201: '雷电云', 64501: '土地云',
    64601: '酋雷姆', 64602: '酋雷姆', 64801: '美洛耶塔', 64901: '盖诺赛克特', 64902: '盖诺赛克特',
    64903: '盖诺赛克特', 64904: '盖诺赛克特', 72001: '胡帕',
    38601: '代欧奇希斯', 38602: '代欧奇希斯', 38603: '代欧奇希斯'
  };
  for (const id in LEGEND_MEGA) LEGEND_FIXED_NAMES[id] = LEGEND_MEGA[id].name;
  const ROAM_NAMES = {
    243: '雷公', 244: '炎帝', 245: '水君', 380: '拉帝亚斯',
    381: '拉帝欧斯', 481: '艾姆利多', 641: '龙卷云', 642: '雷电云'
  };

  /* ================================================================== *
   * 工具函数
   * ================================================================== */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad2 = n => String(n).padStart(2, '0');
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const tm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (sameDay) return tm;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + tm;
  }
  function fmtDur(ms) {
    if (ms <= 0) return '0分';
    const m = Math.floor(ms / 60000);
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    if (d > 0) return d + '天' + h + '小时';
    if (h > 0) return h + '小时' + mm + '分';
    return mm + '分';
  }

  /* ---------------- 天气 / 超级团体战窗口 ---------------- */
  // 与游戏 WEATHER.chance 相同的 FNV 变体
  function chance(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // 与 MegaChapters 内部 b(v,k) 一致：连续命中奇数个槽位才算激活
  function raidActiveAt(key, slot, event) {
    const hit = t => chance('mraid:' + key + '|' + t) < event;
    let j = 0;
    while (j < 16 && hit(slot - j)) j++;
    return j % 2 === 1;
  }
  function nextRaidWindow(key, fromSlot, event, maxSlots) {
    if (raidActiveAt(key, fromSlot, event)) return fromSlot;
    maxSlots = maxSlots || 24 * 45;
    for (let i = 1; i <= maxSlots; i++) {
      if (raidActiveAt(key, fromSlot + i, event)) return fromSlot + i;
    }
    return null;
  }


  // 游戏 DAYTIME 阶段：8-9 早晨（同时算 day）、10-19 白天、20-7 夜晚（本地时间）
  function dayPhase(ms) {
    const h = new Date(ms).getHours();
    if (h >= 20 || h < 8) return 'night';
    if (h >= 10) return 'day';
    return 'morning';
  }
  const DROP_DAYLIGHT = { sun: true };
  // 与游戏 WEATHER._e 一致：按章节聚合气候 + ch章节号哈希 + 整点槽位；同时叠加 MegaChapters 天气覆盖
  function dropWeatherSlot(ch, locZh, slot, env) {
    const c = DROP_CHAPTERS[ch];
    if (!c) return null;
    if (c.weather) return Array.isArray(c.weather) ? c.weather[slot % c.weather.length] : c.weather;
    if (c.event && c.event.at.indexOf(locZh) >= 0 && env && env.kalosDone &&
        (env.unlocked == null || ch <= env.unlocked) &&
        raidActiveAt(c.event.key, slot, CFG.event)) return c.event.when;
    let k = 0;
    while (k < 64 && chance('ch' + ch + '|' + (slot - k)) < CFG.weatherChance) k++;
    if (k % 2 === 0) return null;
    const night = dayPhase(slot * CFG.slotMs) === 'night';
    const entries = Object.keys(c.climate || {}).filter(t => !(night && DROP_DAYLIGHT[t]));
    if (!entries.length) return null;
    let total = 0;
    for (const t of entries) total += c.climate[t];
    let q = chance(slot + '|ch' + ch) * total;
    for (const t of entries) {
      q -= c.climate[t];
      if (q <= 0) return t;
    }
    return entries[entries.length - 1];
  }
  function dropActiveNow(ch, locZh, when, now, env) {
    if (!when) return true;
    const phase = dayPhase(now);
    if (when === 'night') return phase === 'night';
    if (when === 'day') return phase === 'day' || phase === 'morning';
    return dropWeatherSlot(ch, locZh, Math.floor(now / CFG.slotMs), env) === when;
  }
  function nextDropWindow(ch, locZh, when, now, env) {
    if (!when) return null;
    const phase = dayPhase(now);
    if (when === 'night') {
      if (phase === 'night') return null;
      const d = new Date(now); d.setHours(20, 0, 0, 0);
      if (d.getTime() <= now) d.setDate(d.getDate() + 1);
      return d.getTime();
    }
    if (when === 'day') {
      if (phase === 'day' || phase === 'morning') return null;
      const d = new Date(now); d.setHours(8, 0, 0, 0);
      if (d.getTime() <= now) d.setDate(d.getDate() + 1);
      return d.getTime();
    }
    const slot = Math.floor(now / CFG.slotMs);
    const maxSlots = 24 * 14;
    for (let i = 1; i <= maxSlots; i++) {
      const s = slot + i;
      if (dropWeatherSlot(ch, locZh, s, env) === when) return s * CFG.slotMs;
    }
    return null;
  }

  /* ---------------- 存档读取 ---------------- */
  function readSave() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    let save = null;
    try { save = JSON.parse(raw); } catch (e) { return null; }
    if (!save || typeof save !== 'object') return null;
    if (!Array.isArray(save.mons) && save.mz && Array.isArray(save.mz.m)) {
      save.mons = save.mz.m.map(m => {
        const mon = { uid: m[0], id: m[1], level: m[2], xp: m[3] };
        if (m[7]) Object.assign(mon, m[7]);
        return mon;
      });
    }
    if (!Array.isArray(save.mons)) save.mons = [];
    return save;
  }
  function readSaveRaw() {
    try { return localStorage.getItem(SAVE_KEY) || ''; } catch (e) { return ''; }
  }
  function kalosDone(save) {
    const adv = save && save.adv || {};
    if ((adv.unlocked ?? -1) > 100) return true;
    if (Array.isArray(adv.badges) && adv.badges.includes('Maître Kalos')) return true;
    const pl = adv.paidLeaders || {};
    for (const k in pl) {
      if (pl[k] && /^100:/.test(k)) return true;
    }
    return false;
  }
  function megaFound(save, key, shiny) {
    const m = save && save.mega || {};
    const src = shiny ? (m.s || {}) : (m.g || {});
    const arr = src[key];
    return Array.isArray(arr) && (+arr[0] || 0) + (+arr[1] || 0) > 0;
  }
  function hasBaseMon(save, baseId) {
    return (save && save.mons || []).some(m => m && m.id === baseId);
  }
  function gemOwned(save, gem) {
    const normal = !!(save && megaFound(save, gem, false));
    const shiny = !!(save && megaFound(save, gem, true));
    return { normal, shiny, any: normal || shiny };
  }
  function megaInMons(save, gem) {
    const id = STONE_MEGA[gem];
    if (!id || !save) return false;
    return (save.mons || []).some(m => m && +m.id === id);
  }

  /* ---------------- 巴黎时区 / 周首领 ---------------- */
  const parisFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
  function parisDate(ms) {
    const parts = {};
    for (const p of parisFmt.formatToParts(new Date(ms))) parts[p.type] = p.value;
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  function parisWeekday(ms) {
    return new Date(parisDate(ms) + 'T12:00:00Z').getUTCDay();
  }
  // 与游戏 DAYTIME 一致：按设备本地时间，白天 08:00–20:00，夜晚 20:00–08:00。
  function localIsNight(ms) {
    const h = new Date(ms == null ? Date.now() : ms).getHours();
    return h >= 20 || h < 8;
  }
  // 传说区开放时段提示（只提示，不阻止模拟）
  function tLegendOpenHint(zone, ms) {
    if (!zone) return '';
    const now = ms == null ? Date.now() : ms;
    const parts = [];
    if (zone.when === 'day' || zone.when === 'night') {
      const nightNow = localIsNight(now);
      const openNow = zone.when === 'night' ? nightNow : !nightNow;
      parts.push((zone.when === 'night' ? '仅夜晚开放（本地 20:00–08:00）' : '仅白天开放（本地 08:00–20:00）')
        + (openNow ? ' · 当前开放' : ' · 当前未开放（仍可模拟）'));
    }
    if (zone.moon === 'full') parts.push('仅夜间满月时开放（仍可模拟）');
    else if (zone.moon === 'new') parts.push('仅夜间新月时开放（仍可模拟）');
    return parts.join(' · ');
  }
  function nextParisMidnight(ms) {
    const f = parisDate(ms);
    const next = Date.parse(f + 'T00:00:00Z') + 86400000;
    let lo = next - 3 * 3600000, hi = next + 3 * 3600000;
    while (hi - lo > 1000) {
      const mid = Math.floor((lo + hi) / 2);
      if (parisDate(mid) === f) lo = mid; else hi = mid;
    }
    return hi;
  }
  function weekKeyOf(ms) {
    const d = new Date(parisDate(ms) + 'T12:00:00Z');
    const dow = d.getUTCDay();
    const back = (dow - 2 + 7) % 7;
    return new Date(d.getTime() - back * 86400000).toISOString().slice(0, 10);
  }
  // 下周首领在每周二中刷新：找到下一个“巴黎周二 00:00”
  function nextReset(ms) {
    let f = ms;
    for (let i = 0; i < 9; i++) {
      f = nextParisMidnight(f);
      if (parisWeekday(f) === 2) return f;
    }
    return f;
  }
  function bossForWeekKey(key) {
    const idx = Math.round((Date.parse(key) - Date.parse('2026-12-01')) / (7 * 86400000));
    return CFG.weekBosses[((idx % CFG.weekBosses.length) + CFG.weekBosses.length) % CFG.weekBosses.length];
  }
  function weeklyBossInfo(ms) {
    const key = weekKeyOf(ms);
    const boss = bossForWeekKey(key);
    const nextWeekKey = new Date(Date.parse(key + 'T00:00:00Z') + 7 * 86400000).toISOString().slice(0, 10);
    const nextBoss = bossForWeekKey(nextWeekKey);
    const open = parisWeekday(ms) === 2;
    return {
      weekKey: key, boss, nextWeekKey, nextBoss, open,
      // 周二 00:00 开放，周三 00:00（巴黎）结束；其余时间到下一个周二 00:00
      resetAt: open ? nextParisMidnight(ms) : nextReset(ms),
      shownBoss: open ? boss : nextBoss
    };
  }

  /* ---------------- 可选：从游戏 bundle 校准配置/章节 ----------------
   * 轻量尝试，失败不影响使用内嵌兜底数据。
   */
  function findBundleUrl() {
    try {
      const res = performance.getEntriesByType('resource') || [];
      for (const r of res) {
        const m = /\/bundle\/app\.[0-9a-f]+\.js/i.exec(r.name || '');
        if (m) return r.name;
      }
      const scripts = document.scripts || [];
      for (const s of scripts) {
        const m = /\/bundle\/app\.[0-9a-f]+\.js/i.exec(s.src || '');
        if (m) return s.src;
      }
    } catch (e) {}
    return null;
  }
  function tMarketCfg(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rows = Array.isArray(src.SHINY_MOOD)
      ? src.SHINY_MOOD.filter(row => Array.isArray(row) && row.length >= 2 && isFinite(+row[0]) && +row[0] > 0)
        .map(row => [+row[0], +row[1] || 0, row[2] == null ? 1 : (+row[2] || 1)])
      : [];
    return {
      SHINY_MOOD: rows.length ? rows : T_WORLD_TRADE_FALLBACK.SHINY_MOOD,
      SHINY_GOLDEN: Array.isArray(src.SHINY_GOLDEN) ? src.SHINY_GOLDEN.map(String) : T_WORLD_TRADE_FALLBACK.SHINY_GOLDEN.slice()
    };
  }
  // 从游戏 bundle 的 CONFIG 里抽取市场活跃度配置；找不到时退回内嵌兜底。
  function tExtractWorldTrade(src) {
    const out = { SHINY_MOOD: T_WORLD_TRADE_FALLBACK.SHINY_MOOD, SHINY_GOLDEN: [] };
    try {
      const mood = tEvalLit(tLiteralAfter(src, 'SHINY_MOOD:'), {});
      if (Array.isArray(mood)) out.SHINY_MOOD = mood;
    } catch (e) {}
    try {
      const golden = tEvalLit(tLiteralAfter(src, 'SHINY_GOLDEN:'), {});
      if (Array.isArray(golden)) out.SHINY_GOLDEN = golden;
    } catch (e) {}
    return tMarketCfg(out);
  }
  // 复刻游戏市场引擎的散列与 PRNG（同一整点全球一致，因此可预测当天各时段）。
  function tMarketHash(str) {
    let h = 2166136261;
    for (let i = 0; i < String(str).length; i++) h = Math.imul(h ^ String(str).charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function tMarketRng(seed) {
    let v = (seed | 0) + 1831565813 | 0;
    let x = Math.imul(v ^ v >>> 15, 1 | v);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  }
  function tMarketMoodLevel(nowMs, wt) {
    const cfg = tMarketCfg(wt);
    const rows = cfg.SHINY_MOOD;
    if (!rows.length) return 1;
    const ms = nowMs == null ? Date.now() : +nowMs;
    const V = Math.floor(ms / 60000);
    const utcHour = new Date(Math.floor(V / 60) * 36e5).toISOString().slice(0, 13);
    if (cfg.SHINY_GOLDEN.includes(utcHour)) return rows.length - 1;
    let r = tMarketRng(tMarketHash('mood:' + Math.floor(V / 60)));
    for (let i = 0; i < rows.length; i++) {
      if (r < rows[i][0]) return i;
      r -= rows[i][0];
    }
    return 1;
  }
  // 本地日历日 00:00–23:00 每个整点的活跃度档位。
  function tMarketDayHours(nowMs, wt) {
    const now = new Date(nowMs == null ? Date.now() : +nowMs);
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    const out = [];
    for (let h = 0; h < 24; h++) {
      const ts = new Date(y, m, d, h, 0, 0, 0).getTime();
      out.push({ hour: h, ts, level: tMarketMoodLevel(ts, wt) });
    }
    return out;
  }
  /* ---------------- 市场交换状态 ---------------- */
  function tTradeMonText(m, data) {
    if (!m || typeof m !== 'object') return '—';
    const id = Number(m.id);
    let name = (isFinite(id) && id > 0) ? tNameOf(id, data || null) : '未知宝可梦';
    if (m.shiny) name += ' ★';
    const lv = Number(m.level);
    if (isFinite(lv) && lv > 0) name += ' Lv.' + lv;
    return name;
  }
  function tTradeWantText(want, data) {
    if (want == null || want === '') return '任意宝可梦';
    if (typeof want === 'object') {
      const raw = want.id != null ? want.id : (want.species != null ? want.species : want.dex);
      const id = Number(raw);
      if (isFinite(id) && id > 0) return tNameOf(id, data || null);
      return '指定宝可梦';
    }
    if (typeof want === 'number' || /^\d+$/.test(String(want).trim())) {
      const id = Number(want);
      return (isFinite(id) && id > 0) ? tNameOf(id, data || null) : '任意宝可梦';
    }
    const s = String(want).trim();
    if (!s || s === 'any' || s === 'none') return '任意宝可梦';
    return s;
  }
  // 世界交换的结果在发起时就已确定：普通单写入 ready（0 表示未匹配到），
  // 闪光单由 id + tick 序号的确定性哈希决定，旧存档的 ask/roll 也直接决定是否成交。
  function tWorldRoll(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    h ^= h >>> 15;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
  function tMarketSpeed(nowMs, wt) {
    const cfg = tMarketCfg(wt);
    const lv = tMarketMoodLevel(nowMs, wt);
    const row = lv >= 0 && cfg.SHINY_MOOD[lv];
    return (row && +row[2]) ? +row[2] : 1;
  }
  // 与游戏 WorldTrade 的闪光 tick 判定同款；模拟到到期前 5 分钟，提前算出最终结果。
  function tWorldTickOutcome(o, wt) {
    if (!o || !o.tx || !o.at || !o.expires || !o.id) return null;
    const at = +o.at, expires = +o.expires;
    const end = expires - 5 * 60000;
    const tx = +o.tx || 0, t0 = +o.t0 || 0, tt = +o.tt || 0;
    const tp = +o.tp || 0, tf = o.tf != null ? +o.tf : tp;
    const tr = o.tr != null ? +o.tr : 0, ta = o.ta != null ? +o.ta : 1;
    const da = tt ? at + tt * 60000 : Infinity;
    let it = at;
    for (let xt = 0; xt < 1000; xt++) {
      it += ((xt === 0 && t0) || tx) * 60000 / (tMarketSpeed(it, wt) || 1);
      if (o.sure && it > Math.min(da, end)) return { ok: true, ready: Math.round(Math.min(da, end)) };
      if (it > end) return { ok: false, ready: 0 };
      const p = Math.max(tp, tf * Math.pow(tr, xt)) * (it > da ? ta : 1);
      if (tWorldRoll(String(o.id) + ':' + xt) < p) return { ok: true, ready: Math.round(it) };
    }
    return null;
  }
  function tWorldOfferStatus(offer, nowMs, wt) {
    const o = offer && typeof offer === 'object' ? offer : {};
    const now = nowMs == null ? Date.now() : +nowMs;
    const cfg = wt !== undefined ? wt : (typeof CFG !== 'undefined' ? CFG.market : null);
    const ready = +o.ready || 0;
    const expires = +o.expires || 0;
    const expired = !!(expires && now >= expires);
    const failed = why => {
      if (expired) return { state: 'expired', label: '已过期', ready: 0, detail: '已过期，等待游戏退回' };
      return {
        state: 'failed', label: '不会成交', ready: 0,
        detail: '发起时已确定不会成交' + (why ? '（' + why + '）' : '') +
          (expires ? '，' + fmtDur(expires - now) + ' 后到期退回' : '')
      };
    };
    const success = r => {
      const at = r > 0 ? r : 0;
      if (at && now < at) {
        return { state: 'success', label: '已确定成交', ready: at, detail: '发起时已确定成交，预计 ' + fmtTime(at) + ' 结算' };
      }
      return { state: 'success', label: '已确定成交，待结算', ready: at, detail: '发起时已确定成交，回游戏市场结算后入盒' };
    };
    if (o.no === false) return success(ready);
    if (o.no === true) return failed('');
    if (ready > 0) {
      if (o.ask != null && o.roll != null && isFinite(+o.roll)) {
        const rows = (cfg && cfg.SHINY_MOOD) || [];
        const lv = tMarketMoodLevel(ready, cfg);
        const mood = (lv >= 0 && rows[lv] && (+rows[lv][1] || 0) > 0) ? +rows[lv][1] : 1;
        if (!((+o.roll) < Math.min(.95, (+o.ask) * mood))) return failed('未被接受');
      }
      return success(ready);
    }
    if (o.tx && o.at && o.id) {
      const pred = tWorldTickOutcome(o, cfg);
      if (pred && pred.ok) return success(pred.ready);
      if (pred && !pred.ok) return failed('到期前未成交');
      if (expired) return { state: 'expired', label: '已过期', ready: 0, detail: '已过期，等待游戏退回' };
      return { state: 'pending', label: '结果已确定', ready: 0, detail: '发起时结果已确定，等待游戏市场结算' };
    }
    if (o.myst) {
      if (expired) return { state: 'expired', label: '已过期', ready: 0, detail: '已过期，等待游戏退回' };
      return { state: 'pending', label: '结果已确定', ready: 0, detail: '神秘交换的结果在发起时确定，回游戏市场查看最终交换对象' };
    }
    return failed('未匹配到交换对象');
  }
  function tBuildMarketTradeState(save, nowMs, data) {
    const now = nowMs == null ? Date.now() : +nowMs;
    const out = { now, offers: [], recent: [], hasOnline: false, onlineKey: '' };
    if (!save || typeof save !== 'object') return out;
    const seen = new Set();
    function pushWorld(o) {
      if (!o || typeof o !== 'object' || !o.mon) return;
      const id = String(o.id || ('world-' + String(o.mon && o.mon.uid != null ? o.mon.uid : '')));
      const key = 'w:' + id + ':' + String(o.mon && o.mon.uid != null ? o.mon.uid : '') + ':' + String(+o.at || 0);
      if (seen.has(key)) return;
      seen.add(key);
      const st = tWorldOfferStatus(o, now, CFG.market);
      const ready = st.ready != null ? st.ready : (+o.ready || 0);
      const expires = +o.expires || 0;
      out.offers.push({
        kind: 'world', key, state: st.state, label: st.label,
        mon: tTradeMonText(o.mon, data), monId: +o.mon.id || 0,
        want: tTradeWantText(o.want, data), ready, expires, detail: st.detail || ''
      });
    }
    const tr = save.tradeOut;
    if (tr && typeof tr === 'object') {
      if (tr.world) pushWorld(tr);
      else if (tr.mon || tr.id) {
        const key = 'o:' + String(tr.id || '') + ':' + String(tr.mon && tr.mon.uid != null ? tr.mon.uid : '');
        out.hasOnline = true;
        out.onlineKey = key;
        const expires = +tr.expires || 0;
        out.offers.push({
          kind: 'online', key,
          state: tr.id ? 'pending' : (tr.sending ? 'sending' : 'pending'),
          label: tr.id ? '进行中' : (tr.sending ? '发布中' : '等待发布'),
          mon: tTradeMonText(tr.mon, data), monId: +(tr.mon && tr.mon.id) || 0,
          want: tTradeWantText(tr.want, data), expires,
          detail: tr.id ? ('等待其他玩家接受' + (expires ? ' · 到期 ' + fmtTime(expires) : '')) : '等待游戏上传挂单'
        });
      }
    }
    const list = Array.isArray(save.worldOuts) ? save.worldOuts : [];
    for (const o of list) pushWorld(o);
    const recent = [];
    const mons = Array.isArray(save.mons) ? save.mons : [];
    for (const m of mons) {
      if (!m || !m.ot) continue;
      const at = +m.caughtAt || 0;
      if (!at || at < now - 7 * 86400000 || at > now + 300000) continue;
      const from = typeof m.ot === 'string' ? m.ot : (m.ot && m.ot.name ? m.ot.name : String(m.ot));
      recent.push({ id: +m.id || 0, mon: tTradeMonText(m, data), from, at });
    }
    recent.sort((a, b) => b.at - a.at);
    out.recent = recent.slice(0, 2);
    return out;
  }
  function tTradeCloudState(row, offer, nowMs, data) {
    const now = nowMs == null ? Date.now() : +nowMs;
    if (!row || typeof row !== 'object') {
      return { state: 'missing', label: '云端未找到挂单', detail: '云端没有返回当前挂单，可能已结算或已撤回。' };
    }
    const received = row.taker_mon ? tTradeMonText(row.taker_mon, data) : '';
    const taker = row.taker_name ? String(row.taker_name) : '';
    const expires = Date.parse(row.expires_at) || 0;
    if (row.status === 'accepted') {
      if (received) {
        return {
          state: 'success', label: '已成功接受', received, taker,
          detail: (taker ? taker + ' ' : '对方 ') + '用 ' + received + ' 换走了 ' +
            (offer && offer.mon ? offer.mon : '你的宝可梦') + ' · 回游戏市场结算后入盒'
        };
      }
      return { state: 'success', label: '已被接受，等待结算', detail: '已接受，等待服务器与游戏完成结算。' };
    }
    if (row.status === 'expired' || (expires && now >= expires)) {
      return { state: 'expired', label: '已过期', detail: '挂单已过期，回游戏市场后可取回宝可梦。' };
    }
    if (!row.status || row.status === 'open') {
      return { state: 'pending', label: '进行中', detail: '等待其他玩家接受' + (expires ? ' · 到期 ' + fmtTime(expires) : '') };
    }
    return { state: 'pending', label: '云端状态：' + String(row.status), detail: '' };
  }
  async function tFetchMyTrade(save, fetchImpl, cloud, nowMs) {
    const cfg = cloud || (typeof TEAM_CORE !== 'undefined' && TEAM_CORE && TEAM_CORE.data && TEAM_CORE.data.cfg && TEAM_CORE.data.cfg.FRIEND_CLOUD) || T_FRIEND_CLOUD_FALLBACK;
    const auth = tFriendAuthInfo(cfg.url);
    const session = auth.session;
    if (!session) {
      const why = auth.reason === 'expired'
        ? '游戏的登录凭据已过期'
        : (auth.reason === 'invalid' ? '浏览器里的登录凭据格式异常' : '浏览器里没有游戏登录会话');
      throw new Error('未找到有效的游戏登录状态（' + why + '），请先在游戏内登录后再试');
    }
    const payload = tJwtPayload(session.access_token);
    const uid = payload && payload.sub ? String(payload.sub) : '';
    if (!uid) throw new Error('无法读取游戏账号信息，请刷新游戏重新登录后再试');
    const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!doFetch) throw new Error('当前环境不支持网络请求');
    const sel = 'id,owner_name,owner_sprite,give_id,give_shiny,give_mon,want_id,have,reg,created_at,expires_at,status,taker_name,taker_sprite,taker_mon';
    const url = String(cfg.url).replace(/\/+$/, '') + '/rest/v1/trades?select=' + sel + '&owner=eq.' + encodeURIComponent(uid) + '&limit=1';
    let res;
    try {
      res = await doFetch(url, {
        method: 'GET',
        headers: {
          apikey: cfg.key,
          Authorization: 'Bearer ' + session.access_token,
          Accept: 'application/json'
        }
      });
    } catch (e) {
      throw new Error('检查交换状态失败：网络请求异常（' + ((e && e.message) || e) + '）');
    }
    let body = null;
    try { body = await res.json(); } catch (e) {}
    if (!res.ok) {
      const msg = body && (body.message || body.msg || body.error_description || body.error || body.hint);
      const detail = '（HTTP ' + res.status + (msg ? '：' + String(msg).slice(0, 120) : '') + '）';
      if (res.status === 401 || res.status === 403) {
        if (res.status === 401 || /jwt|token|expired/i.test(String(msg || ''))) throw new Error('游戏登录已失效，请刷新游戏重新登录后再试' + detail);
        throw new Error('云端拒绝读取交换状态' + detail);
      }
      if (res.status === 404) throw new Error('云端暂不支持查询交换状态' + detail);
      throw new Error('检查交换状态失败' + detail);
    }
    let row = body;
    if (Array.isArray(row)) row = row[0] || null;
    else if (row && Array.isArray(row.data)) row = row.data[0] || null;
    return { row: row && typeof row === 'object' ? row : null, at: nowMs != null ? +nowMs : Date.now(), userId: uid };
  }
  function tTradeStateClass(st) {
    if (st === 'success') return 'ok';
    if (st === 'failed' || st === 'expired') return 'warn';
    if (st === 'missing') return 'lock';
    return 'next';
  }
  function tTradeSectionHtml(trade, cloud, data) {
    if (!trade) return '';
    const c = cloud || {};
    const now = trade.now != null ? trade.now : Date.now();
    let h = '<div class="pct-trade-block">'
      + '<div class="pct-row" style="margin-top:8px"><span class="pct-name"><b>当前发起的交换</b></span>'
      + '<button class="pct-small-btn" type="button" data-act="market-trade-refresh"' + (c.loading ? ' disabled' : '') + '>'
      + (c.loading ? '检查中…' : (trade.hasOnline ? '检查交换状态' : '刷新交换状态')) + '</button></div>';
    if (!trade.offers || !trade.offers.length) {
      h += '<div class="pct-sub">当前没有进行中的交换。</div>';
    } else {
      for (const offer of trade.offers) {
        let state = offer.state;
        let label = offer.label;
        let detail = offer.detail || '';
        let extra = '';
        if (offer.kind === 'online' && c.key === offer.key) {
          if (c.loading) extra = '正在查询云端挂单状态…';
          else if (c.error) extra = c.error;
          else if (c.done) {
            const cs = tTradeCloudState(c.row, offer, now, data || null);
            state = cs.state;
            label = cs.label;
            detail = cs.detail || '';
            if (cs.received) extra = '收到：' + cs.received;
          }
        }
        h += '<div class="pct-trade-item">'
          + '<div class="pct-row"><span class="pct-name">' + esc(offer.mon) + '</span>'
          + '<span class="pct-pill ' + tTradeStateClass(state) + '">' + esc(label) + '</span></div>'
          + '<div class="pct-sub">想换：' + esc(offer.want) + '</div>'
          + (detail ? '<div class="pct-sub">' + esc(detail) + '</div>' : '')
          + (extra ? '<div class="pct-sub">' + esc(extra) + '</div>' : '')
          + '</div>';
      }
    }
    if (trade.recent && trade.recent.length) {
      h += '<div class="pct-sub" style="margin-top:5px"><b>最近交换入队</b>（含你发起的挂单成交和从他人挂单买入）</div>';
      for (const r of trade.recent) {
        h += '<div class="pct-row pct-trade-recent"><span class="pct-name">' + esc(r.mon) + '</span>'
          + '<span class="pct-sub">' + esc((r.from ? '来自 ' + r.from + ' · ' : '') + fmtTime(r.at)) + '</span></div>';
      }
    }
    h += '<div class="pct-sub" style="margin-top:5px">' + esc('世界交换是否成交在发起时已确定，到点自动成交或到期退回；联网交易需点“检查交换状态”读取云端挂单。已确定成交/已过期后，回游戏市场完成结算并取回宝可梦。') + '</div>'
      + '</div>';
    return h;
  }

  let cfgUpdated = false;
  async function refreshGameConfig() {
    if (cfgUpdated) return;
    cfgUpdated = true;
    try {
      const url = findBundleUrl();
      if (!url) return;
      const r = await fetch(url);
      if (!r.ok) return;
      const text = await r.text();
      CFG.market = tExtractWorldTrade(text);
      const ev = /MEGA_CHAPTER\s*=\s*\{[\s\S]{0,600}?EVENT\s*:\s*([0-9.]+)/.exec(text);
      if (ev) {
        const v = parseFloat(ev[1]);
        if (v > 0 && v < 1) CFG.event = v;
      }
      const chs = parseChapters(text);
      if (chs && chs.length) {
        for (const raid of STONE_RAIDS) {
          const idx = chs.findIndex(c => (c.reg || 'kanto') === raid.reg && c.name === raid.chapter);
          if (idx >= 0) raid.ch = idx;
        }
      }
    } catch (e) {}
  }
  // 仅解析 CHAPTERS 数组里每章的 name/reg（轻量，不 eval 整个游戏代码）
  function parseChapters(text) {
    try {
      const marker = 'CHAPTERS:[';
      const i = text.indexOf(marker);
      if (i < 0) return null;
      const start = i + marker.length - 1;
      let depth = 0, inStr = false, esc = false, quote = '', end = -1;
      for (let k = start; k < text.length; k++) {
        const c = text[k];
        if (inStr) {
          if (esc) esc = false;
          else if (c === '\\') esc = true;
          else if (c === quote) inStr = false;
        } else if (c === '"' || c === "'" || c === '`') {
          inStr = true; quote = c;
        } else if (c === '[' || c === '{') depth++;
        else if (c === ']' || c === '}') {
          depth--;
          if (depth === 0) { end = k; break; }
        }
      }
      if (end < 0) return null;
      const arr = text.slice(start, end + 1);
      // 只抽取每章的 name 与 reg，避免 eval 游戏内部引用。
      // 注意：关都章节没有 reg 字段（默认视为 kanto），必须按顶层对象整体计数，
      // 否则下标会少掉关都 14 章，导致超级石掉落章节校准偏移。
      const out = [];
      let d = 0, s = false, es = false, q = '', objStart = -1;
      for (let k = 0; k < arr.length; k++) {
        const c = arr[k];
        if (s) {
          if (es) es = false;
          else if (c === '\\') es = true;
          else if (c === q) s = false;
          continue;
        }
        if (c === '"' || c === "'" || c === '`') { s = true; q = c; continue; }
        if (c === '{') {
          if (d === 1) objStart = k;
          d++;
        } else if (c === '}') {
          d--;
          if (d === 1 && objStart >= 0) {
            const obj = arr.slice(objStart, k + 1);
            const nm = /\bname:"((?:[^"\\]|\\.)*)"/.exec(obj);
            const rg = /\breg:"([a-z]+)"/.exec(obj);
            if (nm) out.push({ name: nm[1], reg: rg ? rg[1] : 'kanto' });
            objStart = -1;
          }
        } else if (c === '[') d++;
        else if (c === ']') d--;
      }
      return out.length ? out : null;
    } catch (e) { return null; }
  }

  /* ================================================================== *
   * 状态计算
   * ================================================================== */
  function buildDropList(save, kDone, defs, isSpot, now, unlocked) {
    const env = { kalosDone: kDone, unlocked: unlocked };
    const rank = { farmable: 0, wait: 1, collected: 2, locked: 3, kalos: 4, nosave: 5 };
    const list = defs.map(d => {
      const ownedParts = [];
      let allBoth = true, anyOwned = false;
      for (const gem of d.gems) {
        const n = !!(save && megaFound(save, gem, false));
        const sh = !!(save && megaFound(save, gem, true));
        if (n || sh) {
          anyOwned = true;
          const shortName = (STONE_NAME_ZH[gem] || gem).replace('进化石', '');
          ownedParts.push(shortName + (n && sh ? '（普通+异色）' : n ? '（普通）' : '（异色）'));
        }
        if (!(n && sh)) allBoth = false;
      }
      const isWeatherCond = !!(d.when && d.when !== 'day' && d.when !== 'night');
      let locs = [];
      let anyActive = false, anyWait = false, anyUnlocked = false, soonest = null;
      if (d.loc && d.loc.length) {
        locs = d.loc.map(l => {
          const c = DROP_CHAPTERS[l.ch] || {};
          const locked = typeof unlocked === 'number' && l.ch > unlocked;
          let active = false, nextAt = null, label = '', weatherNow = null;
          if (locked) { label = '章节未解锁'; }
          else {
            anyUnlocked = true;
            if (!d.when) { active = true; label = isSpot ? '现在可拾取' : '常驻可刷'; }
            else {
              active = dropActiveNow(l.ch, l.zh, d.when, now, env);
              if (active) label = isSpot ? '现在可拾取' : '现在可刷';
              else {
                nextAt = nextDropWindow(l.ch, l.zh, d.when, now, env);
                label = nextAt != null ? '下次 ' + fmtTime(nextAt) : '暂无时段';
              }
            }
            if (isWeatherCond) weatherNow = dropWeatherSlot(l.ch, l.zh, Math.floor(now / CFG.slotMs), env);
          }
          if (!locked && active) anyActive = true;
          if (!locked && !active && d.when) {
            anyWait = true;
            if (nextAt != null && (soonest == null || nextAt < soonest)) soonest = nextAt;
          }
          return {
            ch: l.ch, regZh: c.regZh || '', chapterZh: c.zh || '', locZh: l.zh,
            locked, active, nextAt, label, weatherNow, isWeatherCond
          };
        });
      } else {
        // 任意野外地点（游戏数据 at 为空）：只受时段限制或常驻
        let active = false, nextAt = null;
        if (!d.when) active = true;
        else {
          active = dropActiveNow(-1, '', d.when, now, env);
          if (!active) nextAt = nextDropWindow(-1, '', d.when, now, env);
        }
        anyUnlocked = true;
        anyActive = active;
        anyWait = !active;
        soonest = nextAt;
        locs = [{
          any: true, regZh: '', chapterZh: '', locZh: '任意野外地点', locked: false,
          active, nextAt, label: active ? (d.when ? '现在可刷' : '常驻可刷') : (nextAt != null ? '下次 ' + fmtTime(nextAt) : '暂无时段'),
          weatherNow: null, isWeatherCond: false
        }];
      }
      let status, label;
      if (!save) { status = 'nosave'; label = '无存档'; }
      else if (!kDone) { status = 'kalos'; label = '需通关卡洛斯'; }
      else if (allBoth) { status = 'collected'; label = '已集齐 · 不再掉落'; }
      else if (anyActive) { status = 'farmable'; label = (isSpot ? '可拾取' : '可刷') + (anyOwned ? ' · 补异色' : ''); }
      else if (anyWait) { status = 'wait'; label = (anyOwned ? '等待 · 补异色' : '等待条件'); }
      else if (!anyUnlocked) { status = 'locked'; label = '章节未解锁'; }
      else { status = 'wait'; label = '等待条件'; }
      return {
        gems: d.gems, name: d.gems.map(g => STONE_NAME_ZH[g] || g).join(' / '),
        famZh: d.famZh, teamZh: d.teamZh, rate: d.rate,
        rateText: isSpot ? '' : (Math.round(d.rate * 1000) / 10) + '%（单只）',
        when: d.when, whenZh: condZh(d.when), atZh: d.atZh,
        status, label, anyOwned, allBoth, ownedParts, locs,
        anyActive, anyWait, isWeatherCond, soonest
      };
    });
    list.sort((a, b) => {
      const d = rank[a.status] - rank[b.status];
      if (d) return d;
      if (a.soonest != null && b.soonest != null && a.soonest !== b.soonest) return a.soonest - b.soonest;
      return 0;
    });
    return list;
  }

  function buildMapState(now) {
    now = now || Date.now();
    const save = readSave();
    const slot = Math.floor(now / CFG.slotMs);
    const slotEnd = (slot + 1) * CFG.slotMs;
    const kDone = save ? kalosDone(save) : false;
    const unlocked = save && save.adv && typeof save.adv.unlocked === 'number' ? save.adv.unlocked : -1;

    const stones = STONE_RAIDS.map(raid => {
      const own = save ? gemOwned(save, raid.key) : { normal: false, shiny: false, any: false };
      const viaMega = save ? megaInMons(save, raid.key) : false;
      const ownedAny = own.any || viaMega;
      const ownedShiny = own.shiny || (viaMega && raid.shiny);
      const ownedNormal = own.normal || (viaMega && !raid.shiny);
      const ownedText = raid.shiny ? (ownedShiny ? '已拥有异色' : '已拥有')
        : (ownedNormal && ownedShiny ? '已拥有（普通+异色）' : ownedShiny ? '已拥有（异色）' : ownedNormal ? '已拥有（普通）' : '已拥有');

      const activeAtNow = raid.when ? raidActiveAt(raid.key, slot, CFG.event) : false;
      let status, label, nextAt = null, active = false;
      if (!save) { status = 'nosave'; label = '无存档'; }
      else if (ownedAny) { status = 'owned'; label = ownedText; }
      else if (!kDone) { status = 'kalos'; label = '需通关卡洛斯'; }
      else if (raid.ch > unlocked) { status = 'locked'; label = '章节未解锁'; }
      else if (raid.when) {
        active = activeAtNow;
        if (active) { status = 'active'; label = '现在可刷'; }
        else {
          const ns = nextRaidWindow(raid.key, slot, CFG.event, 24 * 45);
          if (ns != null) { nextAt = ns * CFG.slotMs; status = 'wait'; label = '下次 ' + fmtTime(nextAt); }
          else { status = 'wait'; label = '暂无窗口'; }
        }
      } else {
        status = 'active'; label = '常驻可刷'; active = true;
      }
      return {
        key: raid.key, name: STONE_NAME_ZH[raid.key] || raid.key, mon: raid.mon,
        reg: REGION_ZH[raid.reg] || raid.reg, chapterZh: raid.chapterZh,
        atZh: raid.atZh, when: raid.when, whenZh: raid.when ? (WEATHER_ZH[raid.when] || raid.when) : '无',
        active, status, label, nextAt, ownedAny, ownedShiny, ownedNormal, ownedText,
        ch: raid.ch, unlocked
      };
    });

    // 排序：现在可刷 > 即将开放（按时间从近到远）> 已拥有 > 未解锁
    const rank = { active: 0, wait: 1, owned: 2, locked: 3, kalos: 4, nosave: 5 };
    stones.sort((a, b) => {
      const d = rank[a.status] - rank[b.status];
      if (d) return d;
      if (a.status === 'wait' || b.status === 'wait') {
        const na = a.nextAt == null ? Infinity : a.nextAt;
        const nb = b.nextAt == null ? Infinity : b.nextAt;
        if (na !== nb) return na - nb;
      }
      return a.ch - b.ch;
    });

    const wk = weeklyBossInfo(now);
    const bossInfo = LEGEND_MEGA[wk.boss] || { name: String(wk.boss), base: 0, baseName: '?' };
    const nextBossInfo = LEGEND_MEGA[wk.nextBoss] || { name: String(wk.nextBoss), base: 0, baseName: '?' };
    const elite = save && save.elite && save.elite[wk.boss] || null;
    const captured = !!(elite && ((elite.mc && elite.mc.caught) || (elite.got && elite.got[1] === 'capture')));
    const ownsBase = save ? hasBaseMon(save, bossInfo.base) : false;
    let wkStatus;
    if (!save) wkStatus = 'nosave';
    else if (captured) wkStatus = 'done';
    else if (!kDone) wkStatus = 'kalos';
    else if (!wk.open) wkStatus = 'closed';
    else if (!ownsBase) wkStatus = 'needsbase';
    else wkStatus = 'ready';

    const wildDrops = buildDropList(save, kDone, WILD_DROPS, false, now, unlocked);
    const spotDrops = buildDropList(save, kDone, SPOT_DROPS, true, now, unlocked);
    const dropActiveCount = wildDrops.concat(spotDrops).filter(d => d.status === 'farmable' && d.when).length;

    return {
      now, slot, slotEnd, slotLeft: slotEnd - now,
      hasSave: !!save, kalosDone: kDone, unlocked,
      stones,
      drops: {
        wild: wildDrops,
        spots: spotDrops
      },
      week: {
        boss: wk.boss, weekKey: wk.weekKey, resetAt: wk.resetAt, name: bossInfo.name,
        base: bossInfo.base, baseName: bossInfo.baseName,
        open: wk.open, nextWeekKey: wk.nextWeekKey, nextBoss: wk.nextBoss,
        nextBossName: nextBossInfo.name, nextBossBase: nextBossInfo.baseName,
        unlocked: kDone, ownsBase, captured, status: wkStatus
      },
      activeCount: stones.filter(s => s.status === 'active' && s.when).length,
      dropActiveCount,
      market: tMarketDayHours(now, CFG.market),
      trade: tBuildMarketTradeState(save, now, (typeof TEAM_CORE !== 'undefined' && TEAM_CORE.data) || null),
      event: CFG.event
    };
  }

  /* ================================================================== *
   * 样式
   * ================================================================== */
  const CSS = `
#pctool-root{position:fixed;right:62px;bottom:14px;z-index:2147483000;font:13px/1.45 system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;color:#e8eaf2;direction:ltr}
#pctool-root *{box-sizing:border-box}
#pctool-root .pct-fab{width:42px;height:42px;border-radius:50%;border:2px solid #2a2d3a;background:#ffcb05;color:#1d1f27;font-size:20px;line-height:1;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:0 3px 12px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;position:relative;transition:transform .12s}
#pctool-root .pct-fab:hover{transform:scale(1.07)}
#pctool-root.pct-dragging .pct-fab{cursor:grabbing}
#pctool-root .pct-badge{position:absolute;top:-5px;right:-5px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#e74c3c;color:#fff;font-size:10px;font-weight:700;display:none;align-items:center;justify-content:center;box-shadow:0 0 0 2px #1d1f27}
#pctool-root .pct-badge.on{display:flex}
#pctool-root .pct-panel{position:absolute;right:0;bottom:50px;width:360px;max-width:calc(100vw - 76px);max-height:min(76vh,600px);display:none;flex-direction:column;background:rgba(18,20,28,.97);border:1px solid #333748;border-radius:12px;box-shadow:0 10px 32px rgba(0,0,0,.55);overflow:hidden}
#pctool-root.open .pct-panel{display:flex}
#pctool-root.pct-flip-x .pct-panel{right:auto;left:0}
#pctool-root.pct-flip-y .pct-panel{bottom:auto;top:50px}
#pctool-root .pct-head{display:flex;align-items:center;gap:8px;padding:9px 12px;background:#1b1e29;border-bottom:1px solid #2c3040;flex:0 0 auto}
#pctool-root .pct-title{font-size:13px;font-weight:700;color:#ffcb05;margin-right:auto;white-space:nowrap}
#pctool-root .pct-x{width:22px;height:22px;border-radius:6px;border:0;background:transparent;color:#9aa0b4;font-size:16px;cursor:pointer;line-height:1}
#pctool-root .pct-x:hover{background:#2a2e3d;color:#fff}
#pctool-root .pct-tabs{display:flex;gap:6px;padding:8px 10px 0;flex:0 0 auto}
#pctool-root .pct-tab{flex:1;padding:6px 4px;border-radius:8px 8px 0 0;border:1px solid #2c3040;border-bottom:0;background:#151720;color:#9aa0b4;font-size:12px;cursor:pointer}
#pctool-root .pct-tab.on{background:#232736;color:#ffcb05;font-weight:600}
#pctool-root .pct-body{overflow-y:auto;padding:10px;flex:1 1 auto;min-height:0}
#pctool-root .pct-body::-webkit-scrollbar{width:6px}
#pctool-root .pct-body::-webkit-scrollbar-thumb{background:#3a3f52;border-radius:3px}
#pctool-root .pct-foot{flex:0 0 auto;padding:6px 10px;border-top:1px solid #2c3040;font-size:11px;color:#8a90a6;display:flex;align-items:center;gap:6px}
#pctool-root .pct-foot .grow{flex:1}
#pctool-root .pct-small-btn{border:1px solid #3a3f52;background:#232736;color:#cfd4e4;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer}
#pctool-root .pct-small-btn:hover{border-color:#ffcb05;color:#ffcb05}
#pctool-root .pct-sec{margin:0 0 6px;font-size:11px;color:#9aa0b4;letter-spacing:.3px;display:flex;align-items:center;gap:6px}
#pctool-root .pct-sec b{color:#e8eaf2;font-size:12px}
#pctool-root .pct-sec:not(:first-child){margin-top:12px}
#pctool-root .pct-card{background:#1d2130;border:1px solid #2c3143;border-radius:8px;padding:8px 9px;margin-bottom:6px}
#pctool-root .pct-card.active{border-color:#3a8f5e;background:#182a22}
#pctool-root .pct-card.owned{opacity:.62}
#pctool-root .pct-card.locked{opacity:.72}
#pctool-root .pct-row{display:flex;align-items:center;gap:6px}
#pctool-root .pct-name{font-weight:600;font-size:13px}
#pctool-root .pct-sub{font-size:11px;color:#9aa0b4}
#pctool-root .pct-pill{margin-left:auto;flex:0 0 auto;font-size:11px;padding:2px 7px;border-radius:999px;background:#2a2e3d;color:#b8bdd0;white-space:nowrap}
#pctool-root .pct-pill.ok{background:#1f5c3c;color:#9ff0c3}
#pctool-root .pct-pill.next{background:#3d3320;color:#ffd27d}
#pctool-root .pct-pill.lock{background:#2c2f3d;color:#8f95aa}
#pctool-root .pct-pill.warn{background:#4a2525;color:#ffb3b3}
#pctool-root .pct-trade-block{margin-top:9px;padding-top:7px;border-top:1px solid #2c3040}
#pctool-root .pct-trade-item{padding:5px 0;border-bottom:1px dashed #2c3040}
#pctool-root .pct-trade-item:last-of-type{border-bottom:0}
#pctool-root .pct-trade-recent{margin-top:2px}
#pctool-root .pct-meta{font-size:11px;color:#a7adc2;margin-top:3px;display:flex;flex-wrap:wrap;gap:3px 10px}
#pctool-root .pct-meta .k{color:#7f869e}
#pctool-root .pct-note{font-size:10.5px;color:#7f869e;margin-top:6px;line-height:1.5}
#pctool-root .pct-loc{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:4px;padding:5px 6px;background:#151924;border:1px solid #262c3d;border-radius:6px;font-size:11px;color:#a7adc2}
#pctool-root .pct-loc .pct-loc-main{flex:1 1 160px;min-width:0}
#pctool-root .pct-loc .pct-pill-sm{font-size:10px;padding:1px 6px;margin-left:auto}
#pctool-root .pct-loc .pct-loc-cond{flex-basis:100%;color:#7f869e;font-size:10px}
#pctool-root .pct-weather{display:inline-block;padding:0 5px;border-radius:4px;background:#25304a;color:#9fc3ff;font-size:10.5px}
#pctool-root .pct-mood-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin-top:6px}
#pctool-root .pct-mood-cell{position:relative;display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 1px;border-radius:5px;border:1px solid transparent;font-size:10px;line-height:1.2;background:#23283a;color:#9fb3d9}
#pctool-root .pct-mood-cell .h{opacity:.72;font-size:9.5px}
#pctool-root .pct-mood-cell .v{font-size:10px;font-weight:700}
#pctool-root .pct-mood-0{background:#202838;color:#93a4c4}
#pctool-root .pct-mood-1{background:#1d3340;color:#93d3d9}
#pctool-root .pct-mood-2{background:#3b321f;color:#ffd27d}
#pctool-root .pct-mood-3{background:#4a2525;color:#ffb3b3}
#pctool-root .pct-mood-cell.now{border-color:#ffcb05;box-shadow:0 0 0 1px rgba(255,203,5,.3) inset}
#pctool-root .pct-mood-pill-0{background:#2a3348;color:#b4c3df}
#pctool-root .pct-mood-pill-1{background:#1e3e4b;color:#a4e4ea}
#pctool-root .pct-mood-pill-2{background:#3d3320;color:#ffd27d}
#pctool-root .pct-mood-pill-3{background:#4a2525;color:#ffb3b3}
#pctool-root .pct-banner{background:#1a2438;border:1px solid #2f4266;border-radius:8px;padding:8px 9px;margin-bottom:8px;font-size:11.5px;color:#c7d6f5}
#pctool-root .pct-banner b{color:#ffcb05}
#pctool-root .pct-empty{padding:18px 8px;text-align:center;color:#8a90a6;font-size:12px}
#pctool-root .pct-split{display:flex;gap:8px;margin-top:6px}
#pctool-root .pct-split>div{flex:1;background:#151924;border:1px solid #2a2f40;border-radius:8px;padding:6px 8px}
#pctool-root .pct-track-k{font-size:10.5px;color:#7f869e}
#pctool-root .pct-track-v{font-size:15px;font-weight:700;color:#ffcb05}
#pctool-root .pct-track-v.normal{color:#cfd6ea}
#pctool-root .pct-track-v.shiny{color:#ffd27d}
#pctool-root .pct-track-s{font-size:10px;color:#7f869e}
#pctool-root .pct-det{margin-top:5px}
#pctool-root .pct-det summary{cursor:pointer;font-size:11px;color:#9aa0b4;padding:2px 0;user-select:none}
#pctool-root .pct-det summary:hover{color:#ffcb05}
#pctool-root .pct-det-list{margin-top:3px}
#pctool-root .pct-line{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:11px;padding:3px 4px;border-bottom:1px solid #262a38;color:#cfd4e4}
#pctool-root .pct-line:last-child{border-bottom:0}
#pctool-root .pct-line .r{color:#9aa0b4;white-space:nowrap}
#pctool-root .pct-tag{display:inline-block;margin-left:4px;padding:0 4px;border-radius:3px;font-size:9.5px}
#pctool-root .pct-tag.n{background:#23304a;color:#9fc3ff}
#pctool-root .pct-tag.s{background:#4a3a1a;color:#ffd27d}
#pctool-root .pct-team-searchrow{margin-bottom:6px}
#pctool-root .pct-team-search,#pctool-root .pct-team-mon-search{width:100%;min-width:0;background:#151924;border:1px solid #303548;border-radius:6px;color:#e8eaf2;padding:5px 8px;font-size:12px;outline:none}
#pctool-root .pct-team-search:focus,#pctool-root .pct-team-mon-search:focus{border-color:#ffcb05}
#pctool-root .pct-team-zone,#pctool-root .pct-team-tier,#pctool-root .pct-team-add{width:100%;min-width:0;background:#151924;border:1px solid #303548;border-radius:6px;color:#e8eaf2;padding:5px 6px;font-size:12px;outline:none}
#pctool-root .pct-team-zone{margin-bottom:6px}
#pctool-root .pct-team-mode{width:100%;min-width:0;background:#151924;border:1px solid #303548;border-radius:6px;color:#e8eaf2;padding:5px 6px;font-size:12px;outline:none;margin-bottom:6px}
#pctool-root .pct-team-row{display:flex;gap:6px;align-items:center;margin-bottom:6px}
#pctool-root .pct-team-row .pct-team-tier{flex:0 0 105px}
#pctool-root .pct-team-row .pct-team-mon-search{flex:0 0 105px}
#pctool-root .pct-team-row .pct-team-add{flex:1 1 auto}
#pctool-root .pct-team-meta{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 10px;background:#182033;border:1px solid #2c3a55;border-radius:8px;padding:6px 8px;margin-bottom:8px;font-size:11px;color:#a7adc2}
#pctool-root .pct-team-meta b{color:#ffcb05;font-size:12.5px}
#pctool-root .pct-team-msg{background:#302a1b;border:1px solid #56472a;border-radius:6px;padding:5px 8px;margin-bottom:6px;font-size:11px;color:#ffd27d}
#pctool-root .pct-team-progress{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#18253a;border:1px solid #2d4a73;border-radius:6px;padding:5px 8px;margin:6px 0;font-size:11px;color:#9ecbff}
#pctool-root .pct-progress-text{flex:1 1 auto;min-width:0}
#pctool-root .pct-team-progress .pct-small-btn{flex:0 0 auto}
#pctool-root .pct-team-chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-bottom:6px}
#pctool-root .pct-manual-box{background:#182033;border:1px solid #2c3a55;border-radius:8px;padding:6px;margin-bottom:6px}
#pctool-root .pct-manual-actions{display:flex;gap:6px;align-items:center;margin-bottom:6px}
#pctool-root .pct-manual-actions:last-child{margin-bottom:0}
#pctool-root .pct-manual-actions .pct-team-add{flex:1 1 auto}
#pctool-root .pct-manual-rank{flex:0 0 82px;background:#151924;border:1px solid #303548;border-radius:6px;color:#e8eaf2;padding:5px 6px;font-size:12px;outline:none}
#pctool-root .pct-manual-shiny{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:#d9deef;white-space:nowrap;cursor:pointer}
#pctool-root .pct-manual-shiny input{accent-color:#ffcb05;margin:0;cursor:pointer}
#pctool-root .pct-manual-actions .pct-small-btn{flex:0 0 auto}
#pctool-root .pct-chip-sim{flex:0 0 auto;font-size:9px;line-height:1.4;color:#9ecbff;border:1px solid #31507a;background:#1b2b44;border-radius:4px;padding:0 3px}
#pctool-root .pct-team-chip{display:flex;align-items:center;gap:3px;min-width:0;background:#22293c;border:1px solid #323b55;border-radius:6px;padding:3px 5px;font-size:11px;color:#d9deef;white-space:nowrap}
#pctool-root .pct-chip-nm{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pctool-root .pct-chip-meta{display:inline-flex;align-items:center;gap:2px;flex:0 0 auto;font-size:10px;color:#9aa0b4;white-space:nowrap}
#pctool-root .pct-chip-rk{color:#ffcb05}
#pctool-root .pct-chip-x{border:0;background:transparent;color:#9aa0b4;font-size:13px;line-height:1;cursor:pointer;padding:0 0 0 2px}
#pctool-root .pct-chip-x:hover{color:#ff8b8b}
#pctool-root .pct-chip-friend{flex:0 0 auto;font-size:9px;line-height:1.4;color:#ff9ccf;border:1px solid #7a3b61;background:#3a2032;border-radius:4px;padding:0 3px}
#pctool-root .pct-under-friends-label{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#d9deef;cursor:pointer;min-width:0}
#pctool-root .pct-under-friends-label input{accent-color:#ffcb05;margin:0;cursor:pointer}
#pctool-root .pct-under-friends-err{color:#ff9a9a}
#pctool-root .pct-btn{border:1px solid #3a3f52;background:#232736;color:#cfd4e4;border-radius:7px;padding:6px 10px;font-size:12px;cursor:pointer;flex:1 1 auto}
#pctool-root .pct-btn:hover{border-color:#ffcb05;color:#ffcb05}
#pctool-root .pct-btn.primary{background:#ffcb05;border-color:#ffcb05;color:#1d1f27;font-weight:700}
#pctool-root .pct-btn.primary:hover{background:#ffd83a;color:#1d1f27}
#pctool-root .pct-btn:disabled{opacity:.55;cursor:default}
`;

  /* ================================================================== *
   * 图标拖动（位置保存在本地）
   * ================================================================== */
  function tClampFabPos(root, x, y) {
    const r = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
    const w = (r && r.width) || 42;
    const h = (r && r.height) || 42;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;
    const m = 4;
    return {
      x: Math.max(m, Math.min(vw - w - m, x)),
      y: Math.max(m, Math.min(vh - h - m, y))
    };
  }
  function tSyncFabPanel(root) {
    const r = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;
    const panelW = Math.min(360, vw - 76);
    const panelH = Math.min(vh * 0.76, 600);
    const x = r ? r.left : 0, y = r ? r.top : 0, right = r ? r.right : x + 42;
    const flipX = right - panelW < 4 && x + panelW <= vw - 4;
    const flipY = y - 8 - panelH < 4 && y + 50 + panelH <= vh - 4;
    root.classList.toggle('pct-flip-x', flipX);
    root.classList.toggle('pct-flip-y', flipY);
  }
  function tApplyFabPos(root, pos) {
    root.style.left = Math.round(pos.x) + 'px';
    root.style.top = Math.round(pos.y) + 'px';
    root.style.right = 'auto';
    root.style.bottom = 'auto';
    tSyncFabPanel(root);
  }
  function tLoadFabPos() {
    try {
      const p = JSON.parse(localStorage.getItem(T_FAB_POS_KEY) || 'null');
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
    } catch (e) {}
    return null;
  }
  function tSaveFabPos(pos) {
    try { localStorage.setItem(T_FAB_POS_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) })); } catch (e) {}
  }
  function tInitFabDrag(root, fab) {
    const saved = tLoadFabPos();
    if (saved) tApplyFabPos(root, tClampFabPos(root, saved.x, saved.y));
    let drag = null;
    let suppress = false;
    function pid(e) { return e.pointerId == null ? 0 : e.pointerId; }
    function onMove(e) {
      if (!drag || pid(e) !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && dx * dx + dy * dy < 25) return;
      if (!drag.moved) {
        drag.moved = true;
        root.classList.add('pct-dragging');
      }
      if (e.cancelable) e.preventDefault();
      const pos = tClampFabPos(root, drag.left + dx, drag.top + dy);
      drag.pos = pos;
      tApplyFabPos(root, pos);
    }
    function onUp(e) {
      if (!drag || pid(e) !== drag.id) return;
      const moved = drag.moved, pos = drag.pos;
      if (moved) {
        suppress = true;
        setTimeout(() => { suppress = false; }, 0);
        if (pos) tSaveFabPos(pos);
      }
      root.classList.remove('pct-dragging');
      try { if (fab.releasePointerCapture) fab.releasePointerCapture(pid(e)); } catch (err) {}
      drag = null;
    }
    fab.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (drag) return;
      const r = root.getBoundingClientRect ? root.getBoundingClientRect() : { left: 0, top: 0 };
      drag = { id: pid(e), sx: e.clientX, sy: e.clientY, left: r.left || 0, top: r.top || 0, moved: false, pos: null };
      try { if (fab.setPointerCapture) fab.setPointerCapture(drag.id); } catch (err) {}
    });
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('resize', () => {
      if (root.style.left && root.style.top) {
        const r = root.getBoundingClientRect();
        const pos = tClampFabPos(root, r.left, r.top);
        tApplyFabPos(root, pos);
        tSaveFabPos(pos);
      } else {
        tSyncFabPanel(root);
      }
    });
    return { suppressed: () => suppress, syncPanel: () => tSyncFabPanel(root) };
  }

  /* ================================================================== *
   * UI
   * ================================================================== */
  function makeUI() {
    const root = document.createElement('div');
    root.id = 'pctool-root';
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    root.innerHTML = `
      <div class="pct-panel" role="dialog" aria-label="宝可助手">
        <div class="pct-head">
          <span class="pct-title" title="脚本适配游戏版本 v${GAME_VERSION}">宝可助手 <span style="font-size:11px;font-weight:400;color:#8a90a6">v${TOOL_VERSION} · 游戏 v${GAME_VERSION}</span></span>
          <button class="pct-x" type="button" title="收起">✕</button>
        </div>
        <div class="pct-tabs">
          <button class="pct-tab on" data-tab="map" type="button">地图</button>
          <button class="pct-tab" data-tab="luck" type="button">运气</button>
          <button class="pct-tab" data-tab="team" type="button">配队</button>
          <button class="pct-tab" data-tab="under" type="button">地下</button>
        </div>
        <div class="pct-body"></div>
        <div class="pct-foot">
          <span class="pct-foot-info"></span>
          <span class="grow"></span>
          <button class="pct-small-btn" type="button" data-act="refresh">刷新</button>
        </div>
      </div>
      <button class="pct-fab" type="button" title="宝可助手">
        <span class="pct-fab-ico">🎒</span>
        <span class="pct-badge"></span>
      </button>
    `;
    document.body.appendChild(root);

    // 阻止事件冒泡到游戏
    ['pointerdown', 'mousedown', 'click', 'keydown', 'contextmenu'].forEach(ev => {
      root.addEventListener(ev, e => e.stopPropagation());
    });

    const state = { open: false, tab: 'map', timer: null, mapState: null, luckState: null,
      trade: { loading: false, key: '', done: false, row: null, at: 0, error: '' },
      team: { loading: false, mode: 'legend', data: null, engine: null, error: '', query: '', zoneId: null, tier: 0, arceusTypes: [],
        busy: false, busyKind: '', progress: '', result: null, manual: null, custom: [], monQuery: '', msg: '', lendCands: {},
        manualQuery: '', manualPick: null, manualRank: 0, manualShiny: false, virtual: {}, virtualSeq: 0,
        underStart: 1, underResult: tLoadUnderResult(), underMsg: '',
        underFriends: tLoadUnderFriendPref(), underFriendsList: null, underFriendsLoading: false,
        underFriendsError: '', underFriendsAt: 0, underFriendsPromise: null, underFriendsLocked: 0,
        underFriendsTotal: 0, underFriendsNeedOpen: false } };

    function renderTab() {
      const body = root.querySelector('.pct-body');
      const footInfo = root.querySelector('.pct-foot-info');
      if (state.tab === 'map') {
        body.innerHTML = renderMapHtml(state.mapState, state.trade);
        bindMap();
        const trade = state.mapState && state.mapState.trade;
        if (trade && trade.hasOnline && !state.trade.loading && state.trade.key !== trade.onlineKey) checkMarketTrade();
        footInfo.textContent = '时间为本地时间 · 天气与市场每整点变化';
      } else if (state.tab === 'luck') {
        state.luckState = buildLuckState(Date.now());
        body.innerHTML = renderLuckHtml(state.luckState);
        footInfo.textContent = '来自本地存档 · 点刷新更新';
      } else if (state.tab === 'under') {
        footInfo.textContent = '数据来自游戏脚本与本地存档 · 配队结果会保留到重新配队';
        renderUnderBody(false);
        if (!state.team.data && !state.team.loading) loadTeamData();
        else if (state.team.data && state.team.underFriends && !state.team.underFriendsList && !state.team.underFriendsLoading) loadUnderFriends(false);
      } else {
        body.innerHTML = renderTeamHtml(state.team);
        body.scrollTop = 0;
        footInfo.textContent = '数据来自游戏脚本与本地存档';
        bindTeam();
        if (!state.team.data && !state.team.loading) loadTeamData();
        else if (state.team.data && state.team.underFriends && !state.team.underFriendsList && !state.team.underFriendsLoading) loadUnderFriends(false);
      }
      body.scrollTop = 0;
      updateBadge();
    }

    function updateBadge() {
      const badge = root.querySelector('.pct-badge');
      const st = state.mapState;
      const n = st && st.activeCount || 0;
      badge.textContent = n ? String(n) : '';
      badge.classList.toggle('on', n > 0);
    }

    function renderMapNow() {
      state.mapState = buildMapState(Date.now());
      if (state.open && state.tab === 'map') {
        const body = root.querySelector('.pct-body');
        const top = body.scrollTop;
        body.innerHTML = renderMapHtml(state.mapState, state.trade);
        body.scrollTop = top;
        bindMap();
      }
      updateBadge();
    }

    function bindMap() {
      const btn = root.querySelector('[data-act="market-trade-refresh"]');
      if (btn) btn.onclick = () => checkMarketTrade();
    }

    async function checkMarketTrade() {
      const saved = readSave();
      const data = (typeof TEAM_CORE !== 'undefined' && TEAM_CORE.data) || null;
      const built = tBuildMarketTradeState(saved, Date.now(), data);
      const online = built.offers.find(o => o.kind === 'online' && o.key);
      if (!online) {
        state.trade = { loading: false, key: '', done: false, row: null, at: 0, error: '' };
        renderMapNow();
        return;
      }
      if (state.trade.loading && state.trade.key === online.key) return;
      state.trade = { loading: true, key: online.key, done: false, row: null, at: 0, error: '' };
      renderMapNow();
      try {
        const res = await tFetchMyTrade(saved);
        const cur = tBuildMarketTradeState(readSave(), Date.now(), data);
        if (cur.onlineKey === online.key) {
          state.trade = { loading: false, key: online.key, done: true, row: res.row || null, at: res.at || Date.now(), error: '' };
        } else {
          state.trade = { loading: false, key: '', done: false, row: null, at: 0, error: '' };
        }
      } catch (e) {
        state.trade = { loading: false, key: online.key, done: false, row: null, at: 0, error: (e && e.message) || String(e) };
      }
      renderMapNow();
    }

    function setOpen(open) {
      state.open = open;
      root.classList.toggle('open', open);
      if (open) {
        fabDrag.syncPanel();
        refreshGameConfig().then(() => renderMapNow());
        renderMapNow();
        renderTab();
        if (!state.timer) state.timer = setInterval(renderMapNow, 30000);
      } else if (state.timer) {
        clearInterval(state.timer);
        state.timer = null;
      }
    }

    const fab = root.querySelector('.pct-fab');
    const fabDrag = tInitFabDrag(root, fab);
    fab.addEventListener('click', () => { if (fabDrag.suppressed()) return; setOpen(!state.open); });
    root.querySelector('.pct-x').addEventListener('click', () => setOpen(false));
    root.querySelectorAll('.pct-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.tab;
        root.querySelectorAll('.pct-tab').forEach(b => b.classList.toggle('on', b === btn));
        renderTab();
      });
    });
    function teamBody() { return root.querySelector('.pct-body'); }
    // 存档中与候选/占用相关的字段签名；变化时自动重绘配队页，及时排除已被占用的借用宝可梦。
    function teamSaveSig(save) {
      if (!save) return '';
      const keys = o => (o && typeof o === 'object') ? Object.keys(o).sort().join(',') : '';
      const mon = m => m ? [m.uid, m.id, m.level, m.rank || 0, m.shiny ? 1 : 0, tIsBorrowedMon(m) ? 1 : 0].join(':') : '';
      const adv = save.adv || {};
      const under = save.under || {};
      return JSON.stringify([
        parisDate(Date.now()),
        (save.mons || []).map(mon).join(','),
        (save.pension?.mons || []).map(p => p && p.mon ? mon(p.mon) : '').join(','),
        (under.mons || []).map(mon).join(','),
        (under.slots || []).map(sl => (sl && sl.mons || []).map(mon).join(',')).join(';'),
        under.day || '', keys(under.used),
        save.fl?.day || '', keys(save.fl?.used),
        adv.unlocked || 0, (adv.badges || []).join(','), keys(adv.paidLeaders),
        save.link?.to || '', save.link?.side || '',
        (save.mktOut || []).map(m => m && m.uid).join(','),
        save.tradeOut?.mon?.uid || '', save.tradeIn?.mon?.uid || ''
      ]);
    }
    function teamCtx() {
      const T = state.team, data = T.data, eng = T.engine;
      const mode = T.mode || 'legend';
      const save = readSave();
      if (!save) return { error: '没有读取到存档（请先进入游戏）' };
      const maxLevel = data.cfg.MAX_LEVEL || 100;
      let zone = null, tier = T.tier || 0, cap = maxLevel, region = null, cands = [], today = null;
      try {
        if (mode === 'wbcap') {
          tier = Math.max(0, Math.min(6, Number(T.tier) || 0));
          zone = tWbCaptureZone(tier, T.arceusTypes || null, data); cap = maxLevel;
          cands = tEventCandidates(save, cap, null, data, eng).filter(c => !tIsArceusId(data, c.mon.id));
        } else if (mode === 'bloc') {
          today = tBlocToday(Date.now(), data);
          if (!today) return { error: '未读取到今日宝可方块首领数据，请先进入游戏宝可方块首领页面后重试' };
          zone = tBlocZone(today); tier = 0; cap = maxLevel;
          cands = tBlocCandidates(save, data, eng, today);
        } else if (mode === 'weather') {
          const r = tWeatherRaids().find(x => x.mega === +T.zoneId);
          if (!r) return { error: '请先选择天气超级团体战' };
          zone = tWeatherZoneByKey(r.key); tier = 0; cap = maxLevel;
          cands = tEventCandidates(save, cap, null, data, eng);
        } else if (mode === 'mega') {
          zone = T.zoneId ? tMegaZone(data, T.zoneId) : null;
          if (!zone) return { error: '请先选择传说超级团体战' };
          tier = Number(T.tier) || 1; cap = maxLevel;
          cands = tEventCandidates(save, cap, zone.region, data, eng);
        } else {
          zone = T.zoneId ? tFindZone(data, T.zoneId) : null;
          if (!zone) return { error: '请先选择传说战' };
          tier = T.tier || 0;
          cap = tLegendLevel(zone, tier, data);
          cands = tEventCandidates(save, cap, zone.region, data, eng);
        }
      } catch (e) { return { error: '读取宝可梦失败：' + ((e && e.message) || e) }; }
      // 已读取到的好友借出宝可梦（选队页阵容/借出列表、配队页“好友助战”读取的可借列表）也并入候选。
      {
        const have = new Set(cands.map(c => String(c.mon.uid)));
        for (const c of tTeamLendExtraCands(T, save, data, eng, cap)) {
          if (!have.has(String(c.mon.uid))) { cands.push(c); have.add(String(c.mon.uid)); }
        }
      }
      // 手动添加的“模拟用”宝可梦：只参与计算，不写入游戏存档。
      const haveV = new Set(cands.map(c => String(c.mon.uid)));
      for (const spec of Object.values(T.virtual || {})) {
        const c = tManualCandidate(spec, data, eng, cap);
        if (c && !haveV.has(String(c.mon.uid))) { cands.push(c); haveV.add(String(c.mon.uid)); }
      }
      if (mode === 'wbcap') cands = cands.filter(c => !tIsArceusId(data, c.mon.id));
      return { T, data, eng, save, zone, tier, cap, region, cands, mode, today, candMap: new Map(cands.map(c => [c.mon.uid, c])) };
    }
    // 清理团队模式里已经失效的好友借出宝可梦（当天被传说战/团体战/地下派遣等占用，或已不在读取缓存中），
    // 并同步从自定义阵容、推荐/模拟结果中移除，避免继续按可用状态显示或参与计算。
    function tTeamPruneUnavailable(T, save, nowMs) {
      if (!T || !save || !T.data) return;
      const usage = tFriendLendUsage(save, nowMs);
      const offerUids = new Set();
      if (T.underFriends && Array.isArray(T.underFriendsList)) {
        for (const fr of T.underFriendsList) {
          if (!fr || fr.status !== 'accepted' || fr.uid == null) continue;
          for (const b of (Array.isArray(fr.lend) ? fr.lend : [])) if (b && b.u != null) offerUids.add('f:' + String(fr.uid) + ':' + String(b.u));
        }
      }
      const inCache = uid => !!(T.lendCands && Object.prototype.hasOwnProperty.call(T.lendCands, String(uid))) || offerUids.has(String(uid));
      const isBadUid = uid => {
        const u = String(uid == null ? '' : uid);
        if (!u.startsWith('f:')) return false;
        return usage.blocked(u) || !inCache(u);
      };
      const teamBad = team => Array.isArray(team) && team.some(c => isBadUid(c && (c.uid != null ? c.uid : c.mon && c.mon.uid)));
      const msgs = [];
      const custom = Array.isArray(T.custom) ? T.custom : [];
      const keptCustom = custom.filter(u => !isBadUid(u));
      if (keptCustom.length !== custom.length) {
        T.custom = keptCustom;
        T.manual = null;
        msgs.push('好友借出的宝可梦已失效或今日已被占用，已从自定义阵容移除 ' + (custom.length - keptCustom.length) + ' 只');
      }
      if (T.manual && teamBad(T.manual.team)) T.manual = null;
      if (T.result && teamBad(T.result.team)) {
        T.result = null;
        msgs.push('推荐结果中的好友借出宝可梦已失效或今日已被占用，请重新推荐');
      }
      if (msgs.length) T.msg = msgs.join('；') + '。';
      tPruneVirtualTo(T);
      // 清理缓存中当天已被占用的借出宝可梦，后续读取/切换模式前不再沿用。
      if (T.lendCands && typeof T.lendCands === 'object') {
        for (const uid of Object.keys(T.lendCands)) if (usage.blocked(uid)) delete T.lendCands[uid];
      }
    }
    function renderTeamBody(keepScroll) {
      const body = teamBody();
      if (!body) return;
      const top = keepScroll && state.tab === 'team' ? body.scrollTop : 0;
      const save = readSave();
      tTeamPruneUnavailable(state.team, save);
      body.innerHTML = renderTeamHtml(state.team);
      body.scrollTop = top;
      bindTeam();
      state.teamSig = teamSaveSig(save);
      state.teamRaw = readSaveRaw();
    }
    function renderUnderBody(keepScroll) {
      const body = teamBody();
      if (!body) return;
      const top = keepScroll && state.tab === 'under' ? body.scrollTop : 0;
      const T = state.team;
      if (!T.data) {
        body.innerHTML = renderTeamHtml(T);
        body.scrollTop = top;
        bindUnder();
        return;
      }
      const save = readSave();
      if (save) {
        const pr = tUnderPruneResult(T.underResult, save, T.data, Date.now(), T.underFriends ? T.underFriendsList : null);
        if (pr.removed > 0) {
          T.underResult = pr.result;
          tSaveUnderResult(T.underResult);
          T.underMsg = '已从今日方案中移除 ' + pr.removed + ' 支失效队伍（宝可梦今日已被占用或好友不再借出），请重新配队。';
        }
      }
      body.innerHTML = renderUnderHtml(T, T.data, T.engine, save);
      body.scrollTop = top;
      bindUnder();
      state.teamSig = teamSaveSig(save);
      state.teamRaw = readSaveRaw();
    }
    function loadUnderFriends(force) {
      const T = state.team;
      if (!T.underFriends) return null;
      if (T.underFriendsLoading) return T.underFriendsPromise || T.underFriendsList;
      if (T.underFriendsList && !force) return T.underFriendsList;
      T.underFriendsLoading = true; T.underFriendsError = '';
      let res;
      try { res = tReadOpenFriendLend(); }
      catch (e) { res = { ok: false, error: '读取游戏好友借出页面失败：' + ((e && e.message) || e) }; }
      T.underFriendsLoading = false;
      T.underFriendsPromise = null;
      if (res && res.ok) {
        T.underFriendsList = res.friends;
        T.underFriendsLocked = res.locked || 0;
        T.underFriendsTotal = res.total || 0;
        T.underFriendsAt = Date.now();
        T.underFriendsError = '';
        T.underFriendsNeedOpen = false;
      } else {
        T.underFriendsList = null;
        T.underFriendsLocked = (res && res.locked) || 0;
        T.underFriendsTotal = (res && res.total) || 0;
        T.underFriendsError = (res && res.error) || '未找到好友借出列表';
        T.underFriendsNeedOpen = !!(res && res.needOpen);
      }
      if (state.open && state.tab === 'under') renderUnderBody(true);
      else if (state.open && state.tab === 'team') renderTeamBody(true);
      return T.underFriendsList;
    }
    function loadTeamData() {
      const T = state.team;
      if (T.data || T.loading) return;
      T.loading = true; T.error = '';
      if (state.open && state.tab === 'team') renderTeamBody();
      else if (state.open && state.tab === 'under') renderUnderBody();
      tEnsureTeamData().then(() => {
        T.loading = false; T.data = TEAM_CORE.data; T.engine = TEAM_CORE.engine;
        if (state.open && state.tab === 'team') {
          renderTeamBody(true);
          if (T.underFriends && !T.underFriendsList && !T.underFriendsLoading) loadUnderFriends(false);
        } else if (state.open && state.tab === 'under') {
          renderUnderBody(true);
          if (T.underFriends && !T.underFriendsList && !T.underFriendsLoading) loadUnderFriends(false);
        }
      }).catch(e => {
        T.loading = false; T.error = (e && e.message) || String(e);
        if (state.open && state.tab === 'team') renderTeamBody();
        else if (state.open && state.tab === 'under') renderUnderBody();
      });
    }
    function bindUnder() {
      const T = state.team, data = T.data, eng = T.engine;
      const body = teamBody();
      if (!body) return;
      if (!data) {
        const retry = body.querySelector('[data-act="team-reload"]');
        if (retry) retry.onclick = () => { T.error = ''; T.loading = false; TEAM_CORE.error = ''; loadTeamData(); };
        return;
      }
      const frToggle = body.querySelector('.pct-under-friends');
      if (frToggle) frToggle.addEventListener('change', () => {
        T.underFriends = !!frToggle.checked;
        tSaveUnderFriendPref(T.underFriends);
        T.underMsg = '';
        if (T.underFriends) {
          if (T.underFriendsList && !T.underFriendsLoading) renderUnderBody(true);
          else loadUnderFriends(false);
        } else renderUnderBody(true);
      });
      const frRefresh = body.querySelector('[data-act="under-friends-refresh"]');
      if (frRefresh) frRefresh.addEventListener('click', () => {
        if (!T.busy && !T.underFriendsLoading) loadUnderFriends(true);
      });
      const usel = body.querySelector('.pct-team-under-start');
      if (usel) usel.addEventListener('change', () => {
        T.underStart = Math.max(1, Number(usel.value) || 1);
        T.underMsg = '';
        renderUnderBody(true);
      });
      const ucancel = body.querySelector('[data-act="under-cancel"]');
      if (ucancel) ucancel.addEventListener('click', () => {
        if (!T.busy || T.busyKind !== 'under') return;
        T.cancelUnder = true;
        T.progress = '正在取消规划…';
        const tb = teamBody();
        const el = tb && tb.querySelector('.pct-team-progress .pct-progress-text');
        if (el) el.textContent = T.progress;
      });
      const ubtn = body.querySelector('[data-act="team-under-run"]');
      if (ubtn) ubtn.addEventListener('click', async () => {
        if (T.busy || (T.underFriends && T.underFriendsLoading)) return;
        const save = readSave();
        if (!save) { T.underMsg = '没有读取到存档（请先进入游戏）'; renderUnderBody(); return; }
        let info, ucands;
        try {
          info = tUnderInfo(save, data, Date.now());
          ucands = tUnderCandidates(save, data, eng, info);
        } catch (e) { T.underMsg = '读取地下通道数据失败：' + ((e && e.message) || e); renderUnderBody(); return; }
        if (info.left <= 0) { T.underMsg = '今日地下通道派遣次数已用完。'; renderUnderBody(); return; }
        let friendList = null, fcands = [];
        if (T.underFriends) {
          if (!T.underFriendsList) await loadUnderFriends(false);
          if (!T.underFriendsList) {
            T.underMsg = '好友可借列表读取失败：' + (T.underFriendsError || '未知错误') + '。请先在游戏选队窗口打开“好友借出的”标签，再点“读取好友借出”；或关闭好友助战开关后仅用自己的宝可梦规划。';
            renderUnderBody(); return;
          }
          friendList = T.underFriendsList;
          try { fcands = tUnderFriendCandidates(save, data, eng, info, friendList); }
          catch (e) { T.underMsg = '读取好友借用数据失败：' + ((e && e.message) || e); renderUnderBody(); return; }
        }
        if (ucands.length + fcands.length < 3) {
          T.underMsg = '可派遣的宝可梦不足 3 只（自有候选已排除今日已用、探险中与低进化形态' + (T.underFriends ? '；好友借用需满足地区解锁、非传说与当日未使用' : '') + '）。';
          renderUnderBody(); return;
        }
        T.underMsg = ''; T.busy = true; T.busyKind = 'under'; T.cancelUnder = false; T.progress = '准备规划地下通道队伍…';
        renderUnderBody(true);
        try {
          const startFloor = Math.max(1, +T.underStart || 1);
          const autoSwitch = !save || save.autoSwitch !== false;
          const pool = tUnderWorkerBroken ? { active: false, workers: [], runAll: null, destroy: () => {} } : await tUnderWorkerPool(data, save, startFloor, autoSwitch);
          try {
            const gen = tPlanUndergroundGen({ data, eng, save, info, friendList, startFloor, budgetMs: 16000, runsSearch: 3, runsFinal: 10, shouldStop: () => !!T.cancelUnder, workerPool: pool });
            const res = await tUnderDriveAsync(gen, p => {
              T.progress = '地下通道规划 ' + (p.pct != null ? p.pct + '% · ' : '') + (p.text || '');
              const tb = teamBody();
              const el = tb && tb.querySelector('.pct-team-progress .pct-progress-text');
              if (el) el.textContent = T.progress;
            }, { workerPool: pool, eng, data, save, startFloor, autoSwitch, shouldStop: () => !!T.cancelUnder, onWorkerFail: () => { tUnderWorkerBroken = true; } });
            if (res && !res.error) {
              res.savedAt = Date.now();
              T.underResult = res;
              T.underMsg = '';
              tSaveUnderResult(res);
            } else if (res && res.error) {
              T.underMsg = res.error;
            }
          } finally {
            if (pool && pool.destroy) pool.destroy();
          }
        } catch (e) {
          T.underMsg = e && e.tUnderCancelled ? '已取消规划。' : ('地下通道规划失败：' + ((e && e.message) || e));
        }
        T.busy = false; T.busyKind = ''; T.progress = ''; T.cancelUnder = false;
        if (state.open && state.tab === 'under') renderUnderBody(true);
        else if (state.open && state.tab === 'team') renderTeamBody(true);
      });
    }
    function bindTeam() {
      const T = state.team, data = T.data, eng = T.engine;
      const body = teamBody();
      if (!body) return;
      if (!data) {
        const retry = body.querySelector('[data-act="team-reload"]');
        if (retry) retry.onclick = () => { T.error = ''; T.loading = false; TEAM_CORE.error = ''; loadTeamData(); };
        return;
      }
      const frToggle = body.querySelector('.pct-team-friends');
      if (frToggle) frToggle.addEventListener('change', () => {
        T.underFriends = !!frToggle.checked;
        tSaveUnderFriendPref(T.underFriends);
        T.msg = '';
        if (T.underFriends) {
          if (T.underFriendsList && !T.underFriendsLoading) renderTeamBody(true);
          else loadUnderFriends(false);
        } else renderTeamBody(true);
      });
      const frRefresh = body.querySelector('[data-act="team-friends-refresh"]');
      if (frRefresh) frRefresh.addEventListener('click', () => {
        if (!T.busy && !T.underFriendsLoading) loadUnderFriends(true);
      });
      const modeSel = body.querySelector('.pct-team-mode');
      if (modeSel) modeSel.addEventListener('change', () => {
        T.mode = modeSel.value;
        T.query = ''; T.result = null; T.manual = null; T.custom = []; T.virtual = {}; T.manualQuery = ''; T.manualPick = null; T.msg = ''; T.monQuery = ''; T.lendCands = {};
        if (T.mode === 'wbcap') { T.zoneId = 493; T.tier = 0; T.arceusTypes = tArceusWeeklyTypes(readSave()); }
        else if (T.mode === 'bloc') { T.zoneId = 0; T.tier = 0; }
        else if (T.mode === 'mega') { const wk = weeklyBossInfo(Date.now()); T.zoneId = wk.open ? wk.boss : wk.nextBoss; T.tier = 1; }
        else { T.zoneId = null; T.tier = 0; }
        renderTeamBody();
      });
      const refreshBundle = body.querySelector('[data-act="team-refresh-bundle"]');
      if (refreshBundle) refreshBundle.onclick = async () => {
        if (T.busy || T.loading) return;
        const oldCore = { data: TEAM_CORE.data, engine: TEAM_CORE.engine, learnAll: TEAM_CORE.learnAll, source: TEAM_CORE.source };
        T.loading = true; T.result = null; T.manual = null;
        TEAM_CORE.data = null; TEAM_CORE.engine = null; TEAM_CORE.learnAll = null; TEAM_CORE.source = ''; TEAM_CORE.error = '';
        renderTeamBody(true);
        try {
          const core = await tEnsureTeamData();
          T.data = core.data; T.engine = core.engine;
          T.loading = false;
          T.msg = '已重新读取游戏脚本并解析最新数据（' + new Date().toLocaleTimeString() + '）。';
          if (state.open && state.tab === 'team') renderTeamBody(true);
        } catch (e) {
          TEAM_CORE.data = oldCore.data; TEAM_CORE.engine = oldCore.engine; TEAM_CORE.learnAll = oldCore.learnAll; TEAM_CORE.source = oldCore.source;
          T.loading = false;
          T.msg = '刷新数据失败：' + ((e && e.message) || e) + '（仍使用之前读取的数据）';
          if (state.open && state.tab === 'team') renderTeamBody(true);
        }
      };
      const ctx0 = teamCtx();
      const candMap = ctx0.error ? new Map() : ctx0.candMap;
      const search = body.querySelector('.pct-team-search');
      if (search) search.addEventListener('input', () => {
        T.query = search.value;
        const sel = body.querySelector('.pct-team-zone');
        if (sel) sel.innerHTML = tZoneOptionsHtml(T, data, readSave());
      });
      const zsel = body.querySelector('.pct-team-zone');
      if (zsel) zsel.addEventListener('change', () => {
        T.zoneId = Number(zsel.value) || null;
        T.tier = T.mode === 'mega' ? 1 : 0;
        if (T.mode !== 'mega' && T.mode !== 'legend' && T.mode !== 'wbcap') T.tier = 0;
        T.result = null; T.manual = null; T.custom = []; T.virtual = {}; T.manualQuery = ''; T.manualPick = null; T.msg = ''; T.monQuery = ''; T.lendCands = {};
        renderTeamBody();
      });
      const tsel = body.querySelector('.pct-team-tier');
      if (tsel) tsel.addEventListener('change', () => {
        T.tier = Number(tsel.value) || 0;
        T.result = null; T.manual = null; T.msg = '';
        renderTeamBody();
      });
      body.querySelectorAll('.pct-arceus-type').forEach(sel => {
        sel.addEventListener('change', () => {
          const arr = Array.isArray(T.arceusTypes) ? T.arceusTypes.slice(0, 3) : [];
          while (arr.length < 3) arr.push('');
          arr[Number(sel.dataset.idx) || 0] = sel.value || '';
          T.arceusTypes = arr;
          T.result = null; T.manual = null; T.msg = '';
          renderTeamBody();
        });
      });
      const cur = body.querySelector('[data-act="team-current"]');
      if (cur) cur.onclick = () => {
        if ((T.mode || 'legend') === 'weather') { T.msg = '天气超级团体战没有选队页，请用“读取当前冒险队伍”。'; renderTeamBody(); return; }
        const r = tDetectOpenLegend(data);
        if (!r) { T.msg = '没有检测到当前打开的战斗选队窗口（请打开选队窗口或地图详情页）。'; renderTeamBody(); return; }
        const dmode = r.mode || (r.zone.wb ? 'wbcap' : ((data.legends?.megaZones || []).some(x => x.id === r.zone.id) ? 'mega' : 'legend'));
        T.mode = dmode;
        T.zoneId = dmode === 'bloc' ? 0 : r.zone.id;
        T.tier = (dmode === 'bloc') ? 0 : (r.tier || (dmode === 'mega' ? 1 : 0));
        if (dmode === 'wbcap') T.arceusTypes = tArceusWeeklyTypes(readSave());
        T.query = '';
        T.result = null; T.manual = null; T.custom = []; T.virtual = {}; T.manualQuery = ''; T.manualPick = null; T.msg = '已选择当前打开的' + tModeLabel(dmode) + '（' + r.label + '）。'; T.lendCands = {};
        renderTeamBody();
      };
      const readBtn = body.querySelector('[data-act="team-read-picker"]');
      if (readBtn) readBtn.onclick = () => {
        let ctx = teamCtx();
        if (ctx.error) { T.msg = ctx.error; renderTeamBody(); return; }
        if (ctx.mode === 'weather') {
          const raw = tGameHistoryUids(ctx.save, ctx.zone);
          if (!raw.length) { T.msg = '游戏里当前冒险队伍为空，请先在游戏里编好冒险队伍。'; renderTeamBody(); return; }
          const size = data.cfg.TEAM_SIZE || 6;
          const picked = [];
          let skipped = 0;
          for (const uid of raw) {
            const cand = ctx.candMap.get(uid);
            if (!cand || picked.length >= size) { skipped++; continue; }
            picked.push(cand);
          }
          T.custom = picked.map(c => String(c.mon.uid));
          T.virtual = {}; T.manualQuery = ''; T.manualPick = null;
          T.manual = null;
          T.msg = picked.length
            ? '已读取游戏当前冒险队伍（' + picked.length + ' 只）' + (skipped ? '，忽略 ' + skipped + ' 只当前不可用的宝可梦。' : '。')
            : '当前冒险队伍中的宝可梦都不可用。';
          renderTeamBody();
          return;
        }
        const raw = tReadOpenPickerUids();
        if (raw == null) { T.msg = '没有检测到打开的选队页，请先打开游戏里的选队窗口。'; renderTeamBody(); return; }
        if (!raw.length) { T.msg = '打开的选队页里还没有放入宝可梦。'; renderTeamBody(); return; }
        // 读取选队页里好友借出的宝可梦（阵容中的和“好友借出的”标签里的），缓存后并入候选。
        const lendInfos = tReadPickerLendInfos();
        const nextLend = {};
        for (const li of lendInfos) nextLend[li.uid] = li;
        T.lendCands = nextLend;
        const det = tDetectOpenLegend(data);
        if (det) {
          const dmode = det.mode || (det.zone.wb ? 'wbcap' : (det.zone.bloc ? 'bloc' : ((data.legends?.megaZones || []).some(x => x.id === det.zone.id) ? 'mega' : 'legend')));
          const dtier = (dmode === 'bloc') ? 0 : (det.tier || (dmode === 'mega' ? 1 : 0));
          const dzid = dmode === 'bloc' ? 0 : det.zone.id;
          if ((T.mode || 'legend') !== dmode || dzid !== T.zoneId || dtier !== (T.tier || 0)) {
            T.mode = dmode; T.zoneId = dzid; T.tier = dtier;
            if (dmode === 'wbcap') T.arceusTypes = tArceusWeeklyTypes(readSave());
            T.result = null; T.manual = null; T.virtual = {}; T.manualQuery = ''; T.manualPick = null; T.msg = '';
            ctx = teamCtx();
            if (ctx.error) { T.msg = ctx.error; renderTeamBody(); return; }
          }
        }
        if (lendInfos.length || Object.keys(nextLend).length) {
          ctx = teamCtx();
          if (ctx.error) { T.msg = ctx.error; renderTeamBody(); return; }
        }
        const size = ctx.mode === 'bloc' ? (data.cfg.BLOC_BOSS?.TEAM || BLOC_BOSS_FALLBACK.TEAM || 10) : (data.cfg.TEAM_SIZE || 6);
        const picked = [];
        let skipped = 0;
        for (const uid of raw) {
          const cand = ctx.candMap.get(uid);
          if (!cand || picked.length >= size || !tCanAddEventMember(picked, cand, ctx.tier, data)) { skipped++; continue; }
          picked.push(cand);
        }
        T.custom = picked.map(c => String(c.mon.uid));
        T.virtual = {}; T.manualQuery = ''; T.manualPick = null;
        T.manual = null;
        T.msg = picked.length
          ? '已读取选队页阵容（' + picked.length + ' 只）' + (skipped ? '，忽略 ' + skipped + ' 只不符合条件的宝可梦。' : '。')
          : '选队页中的宝可梦都不符合当前战斗的出战条件。';
        renderTeamBody();
      };
      body.querySelectorAll('[data-act="team-remove"]').forEach(btn => {
        btn.onclick = () => {
          const uid = String(btn.dataset.uid);
          T.custom = T.custom.filter(u => String(u) !== uid);
          if (T.virtual && T.virtual[uid]) delete T.virtual[uid];
          T.manual = null; T.msg = '';
          renderTeamBody();
        };
      });
      const clearBtn = body.querySelector('[data-act="team-clear"]');
      if (clearBtn) clearBtn.onclick = () => { T.custom = []; T.virtual = {}; T.manual = null; T.msg = ''; renderTeamBody(); };
      async function computeManual(uidList, msg) {
        const ctx = teamCtx();
        if (ctx.error) { T.msg = ctx.error; return; }
        const picked = uidList.map(u => ctx.candMap.get(String(u))).filter(Boolean);
        if (picked.length !== uidList.length || !picked.length) { T.msg = '队伍中有当前无法出战的宝可梦。'; return; }
        if (!tCanAddTeamMembers(picked, ctx.tier, ctx.data)) {
          T.msg = '自定义阵容不符合当前模式的出战规则（同种/异色/超进化/同种限制或互斥传说等）。';
          return;
        }
        let odds = null;
        if (ctx.mode === 'wb') odds = tWbPlan(picked, ctx.data, ctx.eng, 1, 1);
        else if (ctx.mode === 'wbcap') odds = await tLegendOddsAsync(ctx.zone, ctx.tier || 0, picked, ctx.eng, ctx.data, ctx.save, 300);
        else if (ctx.mode === 'bloc') odds = tBlocOdds(picked, ctx.data, ctx.eng, ctx.today, ctx.save);
        else if (ctx.mode === 'weather') odds = await tWeatherOddsAsync(ctx.zone, picked, ctx.eng, ctx.data, ctx.save, 300);
        else odds = await tLegendOddsAsync(ctx.zone, ctx.tier, picked, ctx.eng, ctx.data, ctx.save, 300);
        T.custom = uidList.map(String);
        T.manual = {
          zoneId: ctx.T.zoneId, tier: ctx.tier, mode: ctx.mode,
          odds, team: picked.map(c => tCandInfo(c, ctx.data))
        };
        if (msg) T.msg = msg;
      }
      const monSearch = body.querySelector('.pct-manual-search');
      if (monSearch) monSearch.addEventListener('input', () => {
        T.manualQuery = monSearch.value;
        T.manualPick = null;
        const sel = body.querySelector('.pct-manual-species');
        if (sel) sel.innerHTML = tManualOptionsHtml(T, data);
      });
      const monSel = body.querySelector('.pct-manual-species');
      if (monSel) monSel.addEventListener('change', () => { T.manualPick = Number(monSel.value) || null; });
      const rankSel = body.querySelector('.pct-manual-rank');
      if (rankSel) rankSel.addEventListener('change', () => { T.manualRank = Number(rankSel.value) || 0; });
      const shinyCb = body.querySelector('.pct-manual-shiny-cb');
      if (shinyCb) shinyCb.addEventListener('change', () => { T.manualShiny = !!shinyCb.checked; });
      const addBtn = body.querySelector('[data-act="team-manual-add"]');
      if (addBtn) addBtn.onclick = () => {
        if (T.busy) return;
        const id = Number(monSel && monSel.value);
        if (!id) { T.msg = '请先搜索并选择一只宝可梦。'; renderTeamBody(); return; }
        const ctx = teamCtx();
        if (ctx.error) { T.msg = ctx.error; renderTeamBody(); return; }
        const size = ctx.mode === 'bloc' ? (data.cfg.BLOC_BOSS?.TEAM || BLOC_BOSS_FALLBACK.TEAM || 10) : (data.cfg.TEAM_SIZE || 6);
        if (T.custom.length >= size) { T.msg = '当前阵容已满（' + size + ' 只），请先移除一只。'; renderTeamBody(); return; }
        const current = T.custom.map(u => ctx.candMap.get(String(u))).filter(Boolean);
        const spec = { uid: 'm:' + id + ':' + (++T.virtualSeq), id, rank: Number(T.manualRank) || 0, shiny: !!T.manualShiny };
        const cand = tManualCandidate(spec, data, ctx.eng, ctx.cap);
        if (!cand) { T.msg = '该宝可梦无法用于模拟。'; renderTeamBody(); return; }
        if (!tCanAddEventMember(current, cand, ctx.tier, data)) {
          T.msg = '无法添加：当前阵容已有同种/同宝可梦，或不符合该战斗的出战规则。';
          renderTeamBody();
          return;
        }
        T.virtual[spec.uid] = spec;
        T.custom.push(spec.uid);
        T.manual = null;
        T.manualPick = id;
        T.msg = '已添加模拟精灵：' + tNameOf(id, data) + '（等阶 ' + spec.rank + (spec.shiny ? ' · 闪光' : '') + '，Lv.' + Math.min(Number(ctx.cap) || 100, Number(data.cfg.MAX_LEVEL) || 100) + '）。';
        renderTeamBody(true);
      };
      const simBtn = body.querySelector('[data-act="team-simulate"]');
      if (simBtn) simBtn.onclick = async () => {
        if (T.busy) return;
        T.msg = ''; T.manual = null; T.busy = true; T.busyKind = 'sim';
        T.progress = '正在模拟 300 场战斗…';
        renderTeamBody(true);
        try {
          await computeManual(T.custom, '');
          if (!T.msg && !T.custom.length) T.msg = '请先添加宝可梦。';
        } catch (e) {
          T.msg = '模拟失败：' + (e && e.message ? e.message : String(e));
        } finally {
          T.busy = false; T.busyKind = ''; T.progress = '';
          if (state.open && state.tab === 'team') renderTeamBody(true);
        }
      };
      const runRecommend = useStart => {
        if (T.busy) return;
        if (useStart && !T.custom.length) { T.msg = '请先添加或读取当前要优化的阵容。'; renderTeamBody(true); return; }
        T.msg = ''; T.result = null; T.manual = null; T.busy = true; T.busyKind = 'recommend'; T.progress = '准备候选…';
        const zmode = T.mode || 'legend', zid = T.zoneId, tr = T.tier;
        const startUids = useStart ? T.custom.slice() : [];
        const baselineUids = T.custom.slice();
        renderTeamBody(true);
        setTimeout(async () => {
          const setProgress = p => {
            if ((T.mode || 'legend') !== zmode || T.zoneId !== zid || T.tier !== tr) return;
            T.progress = '优化中 ' + (p.pct != null ? p.pct + '% · ' : '') + (p.text || '');
            const tb = teamBody();
            const el = tb && tb.querySelector('.pct-team-progress');
            if (el) el.textContent = T.progress;
          };
          try {
            const ctx = teamCtx();
            if (ctx.error) throw new Error(ctx.error);
            const size = ctx.mode === 'bloc' ? (data.cfg.BLOC_BOSS?.TEAM || BLOC_BOSS_FALLBACK.TEAM || 10) : (data.cfg.TEAM_SIZE || 6);
            if (!ctx.cands.length) throw new Error('没有可出战的宝可梦');
            const opts = { startUids, baselineUids, onProgress: setProgress, budgetMs: 11000 };
            const compareSeeds = baselineUids.length === size
              ? tMakeBattleSeeds('compare:' + (ctx.zone?.id ?? 0) + ':' + (ctx.tier || 0) + ':' + Date.now().toString(36), 300)
              : null;
            let picked, odds;
            if (ctx.mode === 'wb') {
              setProgress({ pct: 90, text: '计算世界Boss伤害…' });
              picked = tSearchWbTeam(ctx.cands, data, eng, size);
              if (!picked.length) throw new Error('没有找到合适的阵容');
              odds = tWbPlan(picked, data, eng, 1, 1);
            } else if (ctx.mode === 'wbcap') {
              picked = await tSearchLegendTeamAsync(ctx.cands, ctx.zone, ctx.tier || 0, eng, data, 'balanced', size, ctx.save, opts);
              if (!picked.length) throw new Error('没有找到合适的阵容');
              setProgress({ pct: 95, text: '独立模拟复核 300 场…' });
              odds = await tLegendOddsAsync(ctx.zone, ctx.tier || 0, picked, eng, data, ctx.save, 300, compareSeeds);
            } else if (ctx.mode === 'bloc') {
              picked = tBlocSearchTeam(ctx.cands, data, eng, ctx.today, ctx.save, { startUids, onProgress: setProgress, budgetMs: 4500 });
              if (!picked.length) throw new Error('没有找到合适的阵容');
              setProgress({ pct: 98, text: '计算首领结果…' });
              odds = tBlocOdds(picked, data, eng, ctx.today, ctx.save);
            } else if (ctx.mode === 'weather') {
              picked = await tSearchWeatherTeamAsync(ctx.cands, ctx.zone, eng, data, 'balanced', size, ctx.save, opts);
              if (!picked.length) throw new Error('没有找到合适的阵容');
              setProgress({ pct: 95, text: '独立模拟复核 300 场…' });
              odds = await tWeatherOddsAsync(ctx.zone, picked, eng, data, ctx.save, 300, { seeds: compareSeeds });
            } else {
              const tier = ctx.tier;
              picked = await tSearchLegendTeamAsync(ctx.cands, ctx.zone, tier, eng, data, 'balanced', size, ctx.save, opts);
              if (!picked.length) throw new Error('没有找到合适的阵容');
              setProgress({ pct: 95, text: '独立模拟复核 300 场…' });
              odds = await tLegendOddsAsync(ctx.zone, tier, picked, eng, data, ctx.save, 300, compareSeeds);
            }
            let keptCustom = false, compare = null, customManual = null;
            const canCompare = compareSeeds && (ctx.mode === 'wbcap' || ctx.mode === 'weather' || !ctx.mode || ctx.mode === 'legend');
            if (canCompare) {
              const customTeam = [];
              for (const u of baselineUids) {
                const c = ctx.cands.find(x => String(x.mon.uid) === String(u));
                if (c) customTeam.push(c);
              }
              if (customTeam.length === size) {
                setProgress({ pct: 97, text: '同种子对比当前阵容 300 场…' });
                const recCmp = odds;
                const customCmp = ctx.mode === 'weather'
                  ? await tWeatherOddsAsync(ctx.zone, customTeam, eng, data, ctx.save, 300, { seeds: compareSeeds })
                  : await tLegendOddsAsync(ctx.zone, ctx.tier, customTeam, eng, data, ctx.save, 300, compareSeeds);
                if (recCmp && customCmp) {
                  compare = {
                    recWins: recCmp.wins, recRuns: recCmp.runs, recWinChance: recCmp.winChance, recRounds: recCmp.rounds,
                    customWins: customCmp.wins, customRuns: customCmp.runs, customWinChance: customCmp.winChance, customRounds: customCmp.rounds
                  };
                  customManual = { mode: zmode, zoneId: zid, tier: tr, odds: customCmp, team: customTeam.map(c => tCandInfo(c, data)) };
                  const customBetter = customCmp.winChance > recCmp.winChance + 1e-9
                    || (Math.abs(customCmp.winChance - recCmp.winChance) <= 1e-9 && customCmp.wins > 0 && recCmp.wins > 0 && customCmp.rounds < recCmp.rounds - 1e-9);
                  if (customBetter) { picked = customTeam; odds = customCmp; keptCustom = true; }
                  else odds = recCmp;
                }
              }
            }
            if ((T.mode || 'legend') === zmode && T.zoneId === zid && T.tier === tr) {
              if (customManual) T.manual = customManual;
              T.result = { mode: zmode, zoneId: zid, tier: tr, odds, team: picked.map(c => tCandInfo(c, data)), keptCustom, compare };
              if (!T.custom.length) T.custom = picked.map(c => String(c.mon.uid));
            }
          } catch (e) {
            if ((T.mode || 'legend') === zmode && T.zoneId === zid && T.tier === tr) T.msg = '推荐失败：' + ((e && e.message) || e);
          }
          T.busy = false; T.busyKind = ''; T.progress = '';
          if (state.open && state.tab === 'team') renderTeamBody(true);
        }, 20);
      };
      const recBtn = body.querySelector('[data-act="team-recommend"]');
      if (recBtn) recBtn.onclick = () => runRecommend(false);
      const optBtn = body.querySelector('[data-act="team-optimize"]');
      if (optBtn) optBtn.onclick = () => runRecommend(true);
    }
    function renderLuckNow() {
      state.luckState = buildLuckState(Date.now());
      if (state.open && state.tab === 'luck') {
        const body = root.querySelector('.pct-body');
        const top = body.scrollTop;
        body.innerHTML = renderLuckHtml(state.luckState);
        body.scrollTop = top;
      }
    }
    root.querySelector('[data-act="refresh"]').addEventListener('click', () => {
      renderMapNow();
      if (state.tab === 'map') renderTab();
      else if (state.tab === 'luck') renderLuckNow();
      else renderTab();
    });

    // 配队/地下页占用状态刷新：面板打开且停留在这些页时，存档一变化（游戏用掉好友借出宝可梦、
    // 派遣地下、交易/寄放变化等）就尽快重绘；teamSaveSig 比对通过才真正渲染。
    // 不依赖拦截也不漏掉变化：存档写入事件 + 窗口焦点/可见性 + 3 秒轻量检查 + 15 秒轮询兜底。
    let teamRefreshTimer = 0;
    function checkTeamSaveRefresh() {
      try {
        if (!state.open || !(state.tab === 'team' || state.tab === 'under') || !state.team.data || state.team.busy || state.team.underFriendsLoading) return false;
        const raw = readSaveRaw();
        if (!raw || raw === state.teamRaw) return false;
        const save = readSave();
        if (!save) return false;
        const sig = teamSaveSig(save);
        if (sig === state.teamSig) { state.teamRaw = raw; return false; }
        const ae = document.activeElement;
        const editing = !!(ae && root.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName));
        if (editing) return false;
        if (state.tab === 'under') renderUnderBody(true);
        else renderTeamBody(true);
        state.teamRaw = raw;
        return true;
      } catch (e) { return false; }
    }
    function scheduleTeamRefresh(delay) {
      if (teamRefreshTimer) return;
      teamRefreshTimer = setTimeout(() => { teamRefreshTimer = 0; checkTeamSaveRefresh(); }, delay == null ? 150 : delay);
    }
    // 同页面内 storage 事件不会触发；这里包装 setItem 只在游戏存档写入时通知刷新，失败由轮询兜底。
    let saveHookInstalled = false;
    function installSaveWriteHook() {
      if (saveHookInstalled) return;
      try {
        const proto = (typeof Storage !== 'undefined' && Storage.prototype) || null;
        if (!proto || typeof proto.setItem !== 'function') return;
        if (proto.__pctoolSaveHook) { saveHookInstalled = true; return; }
        const orig = proto.setItem;
        proto.setItem = function (key, val) {
          const ret = orig.apply(this, arguments);
          try {
            if (String(key) === SAVE_KEY && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
              window.dispatchEvent(new Event('pctool-save-write'));
            }
          } catch (e) {}
          return ret;
        };
        proto.__pctoolSaveHook = true;
        saveHookInstalled = true;
      } catch (e) {}
    }
    installSaveWriteHook();
    try {
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('pctool-save-write', () => scheduleTeamRefresh(120));
        window.addEventListener('focus', () => scheduleTeamRefresh(120));
      }
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleTeamRefresh(120); });
      }
    } catch (e) {}

    // 3 秒轻量兜底检查（只在面板停留在配队/地下页且有数据时才会读存档）
    setInterval(() => { checkTeamSaveRefresh(); }, 3000);

    // 跨过整点时自动刷新；后台持续记录运气样本
    setInterval(() => {
      if (state.mapState && Date.now() >= state.mapState.slotEnd) renderMapNow();
      try {
        const save = readSave();
        if (save) {
          updateLuckTracker(save, Date.now());
          updateMonSampleLog(save);
          checkTeamSaveRefresh();
        }
      } catch (e) {}
    }, 15000);

    // 初始渲染（关闭状态也计算角标）
    state.mapState = buildMapState(Date.now());
    updateBadge();
    renderTab();
    refreshGameConfig().then(() => renderMapNow());
    try {
      const save = readSave();
      if (save) {
        updateLuckTracker(save, Date.now());
        updateMonSampleLog(save);
      }
    } catch (e) {}

    return { root, state, renderMapNow, renderLuckNow };
  }

  function pillClass(st) {
    if (st === 'active' || st === 'ready' || st === 'done' || st === 'owned') return 'ok';
    if (st === 'wait' || st === 'needsbase') return 'next';
    if (st === 'kalos' || st === 'locked' || st === 'nosave') return 'lock';
    return '';
  }

  function stoneCardHtml(s, st) {
    const cls = s.status === 'active' ? 'active' : s.status === 'owned' ? 'owned' : (s.status === 'wait' ? '' : 'locked');
    const pillCls = s.status === 'active' ? 'ok' : s.status === 'owned' ? 'ok' : s.status === 'wait' ? 'next' : 'lock';
    let statusText = s.label;
    if (s.status === 'active') statusText = s.when ? '现在可刷 · 至 ' + fmtTime(st.slotEnd) : '常驻可刷';
    if (s.status === 'wait' && s.nextAt) statusText = fmtTime(s.nextAt) + ' 开始';
    let meta = '<span><span class="k">章节：</span>' + esc(s.reg) + ' · ' + esc(s.chapterZh) + '</span>' +
      '<span><span class="k">地点：</span>' + esc(s.atZh) + '</span>' +
      '<span><span class="k">天气：</span>' + (s.when ? '<span class="pct-weather">' + esc(s.whenZh) + '</span>' : '无（训练家战）') + '</span>';
    if (s.status === 'wait' && s.nextAt) meta += '<span><span class="k">窗口：</span>' + fmtTime(s.nextAt) + ' 起 1 小时</span>';
    if (s.ownedAny) meta += '<span><span class="k">状态：</span>' + esc(s.ownedText) + '</span>';
    return '<div class="pct-card ' + cls + '">' +
      '<div class="pct-row"><span class="pct-name">' + esc(s.name) + ' <span class="pct-sub">（' + esc(s.mon) + '）</span></span>' +
      '<span class="pct-pill ' + pillCls + '">' + esc(statusText) + '</span></div>' +
      '<div class="pct-meta">' + meta + '</div></div>';
  }

  function dropCardHtml(d) {
    const cls = d.status === 'collected' ? 'owned' : (d.status === 'farmable' ? 'active' : (d.status === 'wait' ? '' : 'locked'));
    const pillCls = d.status === 'farmable' ? (d.anyOwned ? 'next' : 'ok') : d.status === 'collected' ? 'ok' : (d.status === 'wait' ? 'next' : 'lock');
    let meta = '<span><span class="k">条件：</span>' + (d.when ? '<span class="pct-weather">' + esc(d.whenZh) + '</span>' : '无限制') + '</span>';
    if (d.rateText) meta += '<span><span class="k">概率：</span>' + esc(d.rateText) + '</span>';
    if (d.famZh) meta += '<span><span class="k">家族：</span>' + esc(d.famZh) + '</span>';
    if (d.teamZh) meta += '<span><span class="k">携带：</span>' + esc(d.teamZh) + '</span>';
    if (d.ownedParts && d.ownedParts.length) meta += '<span><span class="k">已拥有：</span>' + esc(d.ownedParts.join('、')) + '</span>';
    let locsHtml = '';
    for (const l of (d.locs || [])) {
      const rowSt = l.locked ? 'lock' : (l.active ? 'ok' : 'next');
      const main = l.any ? '<span class="pct-loc-main">' + esc(l.locZh) + '</span>'
        : '<span class="pct-loc-main"><span class="k">章节：</span>' + esc(l.regZh + ' · ' + l.chapterZh) +
          ' <span class="k">地点：</span>' + esc(l.locZh) + '</span>';
      const wNow = l.isWeatherCond && !l.locked ? '<span class="k">当前天气：</span>' + esc(l.weatherNow ? (WEATHER_ZH[l.weatherNow] || l.weatherNow) : '无') + ' ' : '';
      locsHtml += '<div class="pct-loc">' + main +
        '<span class="pct-pill pct-pill-sm ' + rowSt + '">' + esc(l.label) + '</span>' +
        (l.isWeatherCond && !l.locked ? '<span class="pct-loc-cond">' + wNow + (l.active ? '' : '（等待' + esc(d.whenZh) + '）') + '</span>' : '') +
        '</div>';
    }
    return '<div class="pct-card ' + cls + '">' +
      '<div class="pct-row"><span class="pct-name">' + esc(d.name) + '</span>' +
      '<span class="pct-pill ' + pillCls + '">' + esc(d.label) + '</span></div>' +
      '<div class="pct-meta">' + meta + '</div>' + locsHtml + '</div>';
  }

  function tMarketLabel(level) {
    return T_MARKET_LABELS[level] || ('活跃度 ' + (+level + 1));
  }
  function tMarketShort(level) {
    return T_MARKET_SHORT[level] || ('档' + (+level + 1));
  }
  function marketCardHtml(st, tradeState) {
    const nowMs = st && st.now != null ? st.now : Date.now();
    const now = new Date(nowMs);
    const hours = (st && Array.isArray(st.market)) ? st.market : tMarketDayHours(nowMs, CFG.market);
    const curH = now.getHours();
    const cur = hours[curH] || { level: 1 };
    const curLv = Math.max(0, cur.level | 0);
    let nextTxt = ' · 今日剩余时段不变';
    for (let hh = curH + 1; hh < 24; hh++) {
      const lv = Math.max(0, ((hours[hh] && hours[hh].level) || 0) | 0);
      if (lv !== curLv) { nextTxt = ' · 下一次变化 ' + String(hh).padStart(2, '0') + ':00 → ' + tMarketLabel(lv); break; }
    }
    const cells = hours.map(row => {
      const lv = Math.max(0, (row.level || 0) | 0);
      const hh = row.hour != null ? +row.hour : 0;
      return '<div class="pct-mood-cell pct-mood-' + Math.min(lv, 3) + (hh === curH ? ' now' : '') + '" title="'
        + esc(String(hh).padStart(2, '0') + ':00 ' + tMarketLabel(lv)) + '">'
        + '<span class="h">' + String(hh).padStart(2, '0') + '</span><span class="v">' + esc(tMarketShort(lv)) + '</span></div>';
    }).join('');
    const rows = (CFG.market && CFG.market.SHINY_MOOD) || T_WORLD_TRADE_FALLBACK.SHINY_MOOD;
    const probTxt = rows.map((row, i) => tMarketShort(i) + ' ' + Math.round((+row[0] || 0) * 100) + '%').join(' / ');
    return '<div class="pct-sec"><b>今日市场活跃度</b><span>本机时间 · 每小时切换</span></div>'
      + '<div class="pct-card">'
      + '<div class="pct-row"><span class="pct-name">当前 ' + String(curH).padStart(2, '0') + ':00 · ' + esc(tMarketLabel(curLv)) + '</span>'
      + '<span class="pct-pill pct-mood-pill-' + Math.min(curLv, 3) + '">' + esc(tMarketLabel(curLv)) + '</span></div>'
      + '<div class="pct-sub" style="margin-top:2px">' + esc('今日 24 小时活跃度（按游戏同款逐小时算法预测）' + nextTxt) + '</div>'
      + '<div class="pct-mood-grid">' + cells + '</div>'
      + '<div class="pct-sub" style="margin-top:5px">' + esc('整点档位概率：' + probTxt + '。越活跃，适合你的异色交换越多，你发起的交换也越容易被接受。') + '</div>'
      + tTradeSectionHtml(st.trade, tradeState, (typeof TEAM_CORE !== 'undefined' && TEAM_CORE.data) || null)
      + '</div>';
  }

  function renderMapHtml(st, tradeState) {
    if (!st) return '<div class="pct-empty">加载中…</div>';
    let h = '';
    if (!st.hasSave) {
      h += '<div class="pct-banner">还没有读到存档。请先进入游戏读档，再回来点右下角“刷新”。</div>';
    } else if (!st.kalosDone) {
      h += '<div class="pct-banner">尚未通关卡洛斯联盟：天气超级团体战与超级石掉落都要通关后才能开启。</div>';
    } else if ((st.activeCount || 0) + (st.dropActiveCount || 0) > 0) {
      const parts = [];
      if (st.activeCount) parts.push('<b>' + st.activeCount + '</b> 个天气团体战');
      if (st.dropActiveCount) parts.push('<b>' + st.dropActiveCount + '</b> 个限时地点掉落');
      h += '<div class="pct-banner">当前有 ' + parts.join('、') + ' 可刷（天气每整点变化，剩余 ' + fmtDur(st.slotLeft) + '）。</div>';
    }

    // ---- 今日市场活跃度 ----
    h += marketCardHtml(st, tradeState);

    // ---- 天气超级团体战 ----
    h += '<div class="pct-sec"><b>天气超级团体战 · 超级石</b><span>整点刷新 · 按时间排序</span></div>';
    const groups = [
      { title: '现在可刷', sub: '', items: st.stones.filter(s => s.status === 'active') },
      { title: '即将开放', sub: '时间从近到远', items: st.stones.filter(s => s.status === 'wait') },
      { title: '已拥有', sub: '', items: st.stones.filter(s => s.status === 'owned') },
      { title: '未解锁', sub: '', items: st.stones.filter(s => s.status === 'locked' || s.status === 'kalos' || s.status === 'nosave') }
    ];
    for (const g of groups) {
      if (!g.items.length) continue;
      h += '<div class="pct-sec"><b>' + g.title + '</b><span>' + g.items.length + ' 个' + (g.sub ? ' · ' + g.sub : '') + '</span></div>';
      for (const s of g.items) h += stoneCardHtml(s, st);
    }

    // ---- 特定地点超级石：野外掉落 / 地图拾取 ----
    h += '<div class="pct-sec"><b>特定地点超级石 · 野外掉落</b><span>地点 / 时段 / 天气</span></div>';
    for (const d of st.drops.wild) h += dropCardHtml(d);
    h += '<div class="pct-sec"><b>特定地点超级石 · 地图拾取</b><span>需携带对应宝可梦</span></div>';
    for (const d of st.drops.spots) h += dropCardHtml(d);

    if (st.hasSave && st.kalosDone) {
      h += '<div class="pct-note">· 天气超级团体战只在“旧地区章节的指定地点 + 对应天气”时出现，每次持续 1 小时；天气变了就消失。<br>' +
        '· 进入对应章节、走到指定地点即可看到团体战（每章仅一次，打赢/抓捕后超级石会现实给付）。<br>' +
        '· 路卡利欧进化石是精练之塔可尔妮的训练家战奖励，不是天气团体战。<br>' +
        '· 野外掉落：通关卡洛斯后，在对应地点/时段/天气击败指定家族按概率掉落；普通+异色都拥有后不再掉落。<br>' +
        '· 地图拾取：携带对应宝可梦到指定地点，两次拾取间有 15 场战斗冷却。<br>' +
        '· 地点掉落的“现在可刷/下次时间”按本机时间与游戏同款章节天气算法预测（整点变化，Pod时钟/时区与游戏一致），实际以游戏内当前天气为准。<br>' +
        '· 配置按当前版本：每小时天气命中率 ' + (CFG.weatherChance * 100).toFixed(1) + '%，具体以游戏内为准。</div>';
    }
    return h;
  }


  /* ---------------- 运气统计 ---------------- */

  function _num(v) { var n = +v; return isFinite(n) && n > 0 ? n : 0; }
  function fmtAvg(sum, count) { return count > 0 ? (sum / count).toFixed(1) : '—'; }
  function sumSamples(samples) {
    let total = 0;
    for (const s of samples) total += s.tries;
    return { samples: samples, count: samples.length, total: total, avg: samples.length ? total / samples.length : null };
  }
  function ownMonsForLuck(save) {
    const out = [], seen = {};
    function add(m) {
      if (!m || typeof m !== 'object') return;
      const uid = m.uid != null && m.uid !== '' ? String(m.uid) : null;
      if (uid) {
        if (seen[uid]) return;
        seen[uid] = 1;
      }
      out.push(m);
    }
    for (const m of (save.mons || [])) add(m);
    for (const p of ((save.pension && save.pension.mons) || [])) add(p && p.mon);
    for (const slot of ((save.under && save.under.slots) || [])) {
      for (const m of ((slot && slot.mons) || [])) add(m);
    }
    add(save.tradeOut && save.tradeOut.mon);
    for (const w of (save.worldOuts || [])) add(w && w.mon);
    for (const w of (save.mktOut || [])) add(w && w.mon);
    return out;
  }

  function classifyLuckMon(m) {
    if (!m || typeof m !== 'object') return null;
    const tries = _num(m.tries);
    if (!tries) return null;
    const id = +m.id;
    const where = String(m.where || '');
    const shiny = !!m.shiny;
    const caughtAt = +m.caughtAt || 0;
    if (where.indexOf('Raid ·') === 0) {
      let name = where.replace(/^Raid\s*·\s*/, '').trim();
      if (!name) name = '团体战';
      return { cat: 'raid', id: id, name: name, tries: tries, shiny: shiny, where: where, caughtAt: caughtAt };
    }
    // 1% 捕获类：阿尔宙斯（可多次捕获）、超级传说/闪光超级传说、闪光定点传说
    if (id === 493 || (id > 49300 && id < 49318)) {
      return { cat: 'one', id: id, name: '阿尔宙斯', tries: tries, shiny: shiny, where: where, caughtAt: caughtAt };
    }
    if (LEGEND_MEGA[id]) {
      return { cat: 'one', id: id, name: LEGEND_MEGA[id].name, tries: tries, shiny: shiny, where: where, caughtAt: caughtAt };
    }
    if (LEGEND_FIXED_NAMES[id] && shiny) {
      return { cat: 'one', id: id, name: LEGEND_FIXED_NAMES[id], tries: tries, shiny: shiny, where: where, caughtAt: caughtAt };
    }
    if (ROAM_NAMES[id]) {
      return { cat: 'roam', id: id, name: ROAM_NAMES[id], tries: tries, shiny: shiny, where: where, caughtAt: caughtAt };
    }
    if (LEGEND_FIXED_NAMES[id]) {
      return { cat: 'fixed', id: id, name: LEGEND_FIXED_NAMES[id], tries: tries, shiny: shiny, where: where, caughtAt: caughtAt };
    }
    return null;
  }

  const LUCK_MON_LOG_KEY = 'pctool.luck.mons.v1';
  function loadMonLog() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(LUCK_MON_LOG_KEY);
        if (raw) {
          const o = JSON.parse(raw);
          if (o && o.v === 1 && Array.isArray(o.list)) return o;
        }
      }
    } catch (e) {}
    return { v: 1, list: [] };
  }
  function saveMonLog(log) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(LUCK_MON_LOG_KEY, JSON.stringify(log));
    } catch (e) {}
  }
  function updateMonSampleLog(save) {
    const log = loadMonLog();
    if (!save) return log;
    let dirty = false;
    for (const m of ownMonsForLuck(save)) {
      const c = classifyLuckMon(m);
      if (!c) continue;
      const uid = m.uid != null && m.uid !== '' ? 'u:' + m.uid
        : 'k:' + [c.cat, c.id, c.caughtAt, c.where, c.tries].join('|');
      let idx = -1;
      for (let i = 0; i < log.list.length; i++) {
        if (log.list[i] && log.list[i].key === uid) { idx = i; break; }
      }
      const entry = { key: uid, cat: c.cat, id: c.id, name: c.name, tries: c.tries, shiny: c.shiny, caughtAt: c.caughtAt };
      if (idx < 0) {
        log.list.push(entry);
        dirty = true;
      } else {
        const e = log.list[idx];
        if (e.tries !== entry.tries || e.name !== entry.name || e.id !== entry.id ||
            e.cat !== entry.cat || !!e.shiny !== !!entry.shiny) {
          log.list[idx] = entry;
          dirty = true;
        }
      }
    }
    if (dirty) saveMonLog(log);
    return log;
  }

  function collectLegendSamples(save, log) {
    const fixed = [], roam = [], one = [];
    const pushByCat = (cat, item) => {
      if (cat === 'roam') roam.push(item);
      else if (cat === 'one') one.push(item);
      else if (cat === 'fixed') fixed.push(item);
    };
    if (log && Array.isArray(log.list)) {
      for (const e of log.list) {
        if (!e) continue;
        const item = { id: +e.id, name: e.name, tries: _num(e.tries), shiny: !!e.shiny };
        if (item.tries <= 0) continue;
        pushByCat(e.cat, item);
      }
    } else {
      for (const m of ownMonsForLuck(save || {})) {
        const c = classifyLuckMon(m);
        if (!c || c.cat === 'raid') continue;
        pushByCat(c.cat, { id: c.id, name: c.name, tries: c.tries, shiny: c.shiny });
      }
    }
    fixed.sort((x, y) => y.tries - x.tries);
    roam.sort((x, y) => y.tries - x.tries);
    one.sort((x, y) => y.tries - x.tries);
    return { fixed: fixed, roam: roam, one: one };
  }

  function activeLegendTries(save) {
    const out = { fixed: [], roam: [], one: [] };
    const lt = save.legTries || {};
    for (const k in lt) {
      const tries = _num(lt[k]);
      if (!tries) continue;
      const id = +k;
      if (id === 493 || (id > 49300 && id < 49318)) out.one.push({ name: '阿尔宙斯', tries: tries });
      else if (LEGEND_MEGA[id]) out.one.push({ name: LEGEND_MEGA[id].name, tries: tries });
      else if (ROAM_NAMES[id]) out.roam.push({ name: ROAM_NAMES[id], tries: tries });
      else if (LEGEND_FIXED_NAMES[id]) out.fixed.push({ name: LEGEND_FIXED_NAMES[id], tries: tries });
    }
    out.fixed.sort((a, b) => b.tries - a.tries);
    out.roam.sort((a, b) => b.tries - a.tries);
    out.one.sort((a, b) => b.tries - a.tries);
    return out;
  }

  function collectRaidSamples(save, log) {
    const samples = [];
    if (log && Array.isArray(log.list)) {
      for (const e of log.list) {
        if (!e || e.cat !== 'raid') continue;
        const tries = _num(e.tries);
        if (!tries) continue;
        samples.push({ id: +e.id, name: e.name || '团体战', tries: tries, shiny: !!e.shiny });
      }
    } else {
      for (const m of ownMonsForLuck(save || {})) {
        const c = classifyLuckMon(m);
        if (!c || c.cat !== 'raid') continue;
        samples.push({ id: c.id, name: c.name, tries: c.tries, shiny: c.shiny });
      }
    }
    samples.sort((a, b) => b.tries - a.tries);
    return sumSamples(samples);
  }

  const LUCK_TRACK_KEY = 'pctool.luck.track.v1';
  function loadLuckTracker() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(LUCK_TRACK_KEY);
        if (raw) {
          const o = JSON.parse(raw);
          if (o && o.v === 1 && o.snap && o.stats) return o;
        }
      }
    } catch (e) {}
    return { v: 1, snap: {}, stats: {} };
  }
  function saveLuckTracker(t) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(LUCK_TRACK_KEY, JSON.stringify(t));
    } catch (e) {}
  }
  function updateLuckTracker(save, now) {
    const t = loadLuckTracker();
    if (!save) return t;
    const m = save.mega || {};
    let dirty = false;

    function process(src, id, attempts, gems) {
      const flags = {};
      for (const gem of gems) {
        flags[gem + '|n'] = megaFound(save, gem, false);
        flags[gem + '|s'] = megaFound(save, gem, true);
      }
      const key = src + '|' + id;
      const old = t.snap[key];
      if (!old) {
        t.snap[key] = { a: attempts, f: flags };
        dirty = true;
        return;
      }
      const prevF = old.f || {};
      const prevA = _num(old.a);
      let newly = [];
      for (const k in flags) {
        if (flags[k] && !prevF[k]) newly.push(k);
      }
      const delta = attempts - prevA;
      if (newly.length === 1 && delta > 0) {
        const color = newly[0].split('|')[1] === 's' ? 'shiny' : 'normal';
        if (!t.stats[src]) t.stats[src] = {};
        if (!t.stats[src][color]) t.stats[src][color] = { n: 0, sum: 0 };
        t.stats[src][color].n += 1;
        t.stats[src][color].sum += delta;
      }
      old.a = attempts;
      old.f = flags;
      if (prevA !== attempts) dirty = true;
      for (const k in flags) if (prevF[k] !== flags[k]) dirty = true;
    }

    const wildGroups = wildDropGroups();
    for (const g of wildGroups) {
      process('wild', g.tag, _num((m.n || {})[g.tag]), g.gems);
    }
    for (const d of SPOT_DROPS) {
      const gem = d.gems[0];
      if (!gem) continue;
      process('spot', gem, _num((m.q || {})[gem]), [gem]);
    }
    for (const r of STONE_RAIDS) {
      process('raid', r.key, _num((m.r || {})[r.key]), [r.key]);
    }
    if (dirty) saveLuckTracker(t);
    return t;
  }

  function wildDropGroups() {
    const map = {};
    const list = [];
    for (const d of WILD_DROPS) {
      const tag = d.gems.length > 1 ? d.gems[0].replace(/-[xy]$/i, '') : d.gems[0];
      let g = map[tag];
      if (!g) {
        g = { tag: tag, gems: [], names: [], entries: [] };
        map[tag] = g;
        list.push(g);
      }
      for (const gem of d.gems) {
        if (g.gems.indexOf(gem) < 0) {
          g.gems.push(gem);
          g.names.push(STONE_NAME_ZH[gem] || gem);
        }
      }
      g.entries.push(d);
    }
    return list;
  }

  function megaStats(save, tracker) {
    const m = save.mega || {};
    const have = (gem, shiny) => megaFound(save, gem, shiny);
    const sources = [];

    // 天气超级团体战
    const raidItems = [];
    for (const r of STONE_RAIDS) {
      const dry = (m.dry || {})[r.key];
      raidItems.push({
        id: r.key, gems: [r.key], max: 1,
        name: STONE_NAME_ZH[r.key] || r.key,
        normal: have(r.key, false) ? 1 : 0,
        shiny: have(r.key, true) ? 1 : 0,
        attempts: _num((m.r || {})[r.key]),
        dryText: dry ? ('当前垫抽 普通 ' + _num(dry.n) + ' / 异色 ' + _num(dry.s)) : ''
      });
    }
    sources.push(sourceSummary('raid', '天气超级团体战', raidItems, tracker));

    // 野外掉落
    const wildItems = [];
    for (const g of wildDropGroups()) {
      let normal = 0, shiny = 0;
      for (const gem of g.gems) {
        if (have(gem, false)) normal++;
        if (have(gem, true)) shiny++;
      }
      wildItems.push({
        id: g.tag, gems: g.gems, max: g.gems.length,
        name: g.names.join(' / '),
        normal: normal, shiny: shiny,
        attempts: _num((m.n || {})[g.tag]),
        dryText: '当前未出计数 ' + _num((m.nd || {})[g.tag])
      });
    }
    sources.push(sourceSummary('wild', '野外掉落', wildItems, tracker));

    // 地图拾取
    const spotItems = [];
    for (const d of SPOT_DROPS) {
      const gem = d.gems[0];
      if (!gem) continue;
      spotItems.push({
        id: gem, gems: [gem], max: 1,
        name: (STONE_NAME_ZH[gem] || gem) + (d.atZh ? '（' + d.atZh + '）' : ''),
        normal: have(gem, false) ? 1 : 0,
        shiny: have(gem, true) ? 1 : 0,
        attempts: _num((m.q || {})[gem]),
        dryText: '当前未出计数 ' + _num((m.qd || {})[gem])
      });
    }
    sources.push(sourceSummary('spot', '地图拾取', spotItems, tracker));

    let totalAttempts = 0, totalNormal = 0, totalShiny = 0;
    for (const src of sources) {
      totalAttempts += src.attempts;
      totalNormal += src.normal;
      totalShiny += src.shiny;
    }
    const totalAcquired = totalNormal + totalShiny;
    const stats = tracker && tracker.stats || {};
    const trackedN = { n: 0, sum: 0 }, trackedS = { n: 0, sum: 0 };
    for (const id of ['raid', 'wild', 'spot']) {
      const st = stats[id] || {};
      if (st.normal) { trackedN.n += st.normal.n; trackedN.sum += st.normal.sum; }
      if (st.shiny) { trackedS.n += st.shiny.n; trackedS.sum += st.shiny.sum; }
    }
    return {
      sources: sources,
      totalAttempts: totalAttempts, totalNormal: totalNormal, totalShiny: totalShiny,
      totalAcquired: totalAcquired,
      tracked: { normal: trackedN, shiny: trackedS, bySource: stats }
    };
  }
  function sourceSummary(id, title, items, tracker) {
    let attempts = 0, normal = 0, shiny = 0;
    for (const it of items) { attempts += it.attempts; normal += it.normal; shiny += it.shiny; }
    const acquired = normal + shiny;
    const tr = tracker && tracker.stats && tracker.stats[id] || {};
    return {
      id: id, title: title, items: items,
      attempts: attempts, normal: normal, shiny: shiny, acquired: acquired,
      avg: acquired ? attempts / acquired : null,
      tracked: { normal: tr.normal || null, shiny: tr.shiny || null }
    };
  }

  function buildLuckState(now) {
    const save = readSave();
    const nowMs = now || Date.now();
    if (!save) return { hasSave: false, now: nowMs };
    const monLog = updateMonSampleLog(save);
    const leg = collectLegendSamples(save, monLog);
    const active = activeLegendTries(save);
    const raids = collectRaidSamples(save, monLog);
    const rawRaids = save.raids || {};
    const tracker = updateLuckTracker(save, nowMs);
    return {
      hasSave: true, now: nowMs,
      legends: {
        fixed: sumSamples(leg.fixed), roam: sumSamples(leg.roam), one: sumSamples(leg.one),
        activeFixed: active.fixed, activeRoam: active.roam, activeOne: active.one
      },
      raids: {
        samples: raids.samples, count: raids.count, total: raids.total, avg: raids.avg,
        clears: _num(rawRaids.clears), totalTries: _num(rawRaids.tries)
      },
      mega: megaStats(save, tracker)
    };
  }

  function luckLegendCard(title, d, active) {
    let h = '<div class="pct-card">';
    h += '<div class="pct-row"><span class="pct-name">' + esc(title) + '</span><span class="pct-pill ' + (d.count ? 'ok' : 'lock') + '">' +
      (d.count ? '平均 ' + fmtAvg(d.total, d.count) + ' 次 · ' + d.count + ' 只' : '暂无样本') + '</span></div>';
    h += '<div class="pct-meta"><span><span class="k">样本</span> ' + d.count + ' 只</span><span><span class="k">合计</span> ' + d.total + ' 次</span>';
    if (d.count) {
      const max = d.samples[0].tries, min = d.samples[d.samples.length - 1].tries;
      h += '<span><span class="k">最少 / 最多</span> ' + min + ' / ' + max + ' 次</span>';
    }
    h += '</div>';
    for (const a of active || []) {
      h += '<div class="pct-sub">进行中 · ' + esc(a.name) + '：已尝试 ' + a.tries + ' 次</div>';
    }
    if (d.samples.length) {
      h += '<details class="pct-det"><summary>捕获明细（' + d.count + '）</summary><div class="pct-det-list">';
      for (const smp of d.samples) {
        h += '<div class="pct-line"><span>' + esc(smp.name) + (smp.shiny ? ' ✦' : '') + '</span><span class="r">' + smp.tries + ' 次</span></div>';
      }
      h += '</div></details>';
    }
    h += '</div>';
    return h;
  }

  function luckRaidCard(R) {
    let h = '<div class="pct-card">';
    h += '<div class="pct-row"><span class="pct-name">异色团体战</span><span class="pct-pill ' + (R.count ? 'ok' : 'lock') + '">' +
      (R.count ? '平均 ' + fmtAvg(R.total, R.count) + ' 次 · ' + R.count + ' 场' : '暂无样本') + '</span></div>';
    h += '<div class="pct-meta"><span><span class="k">样本</span> ' + R.count + ' 场</span><span><span class="k">合计</span> ' + R.total + ' 次</span>';
    if (R.count) {
      const max = R.samples[0].tries, min = R.samples[R.samples.length - 1].tries;
      h += '<span><span class="k">最少 / 最多</span> ' + min + ' / ' + max + ' 次</span>';
    }
    if (R.clears || R.totalTries) {
      h += '<span><span class="k">存档总览</span> 胜利 ' + R.clears + ' 场 / 累计尝试 ' + R.totalTries + ' 次' +
        (R.clears ? ' / 全局平均 ' + fmtAvg(R.totalTries, R.clears) + ' 次' : '') + '</span>';
    }
    h += '</div>';
    if (R.samples.length) {
      h += '<details class="pct-det"><summary>捕获明细（' + R.count + '）</summary><div class="pct-det-list">';
      for (const smp of R.samples) {
        h += '<div class="pct-line"><span>' + esc(smp.name) + (smp.shiny ? ' ✦' : '') + '</span><span class="r">' + smp.tries + ' 次</span></div>';
      }
      h += '</div></details>';
    }
    h += '</div>';
    return h;
  }

  function luckMegaOverview(M) {
    let h = '<div class="pct-card">';
    h += '<div class="pct-row"><span class="pct-name">超级石合计</span><span class="pct-pill ' + (M.totalAcquired ? 'ok' : 'lock') + '">' +
      (M.totalAcquired ? '平均 ' + fmtAvg(M.totalAttempts, M.totalAcquired) + ' 次' : '暂无获得') + '</span></div>';
    h += '<div class="pct-meta"><span><span class="k">已获得</span> 普通 ' + M.totalNormal + ' / 异色 ' + M.totalShiny + '</span>' +
      '<span><span class="k">累计尝试</span> ' + M.totalAttempts + ' 次</span><span><span class="k">口径</span> 普通 + 异色合并</span></div>';
    h += '</div>';
    return h;
  }

  function luckTrackBox(label, d, cls) {
    const has = d && d.n > 0;
    return '<div><div class="pct-track-k">' + label + '</div><div class="pct-track-v ' + cls + '">' +
      (has ? '平均 ' + fmtAvg(d.sum, d.n) + ' 次' : '—') + '</div><div class="pct-track-s">' +
      (has ? '样本 ' + d.n + ' 颗' : '启用后暂无样本') + '</div></div>';
  }
  function luckTrackCard(M) {
    const t = M.tracked || {};
    let h = '<div class="pct-card"><div class="pct-row"><span class="pct-name">分色平均</span><span class="pct-pill lock">脚本启用后记录</span></div>';
    h += '<div class="pct-split">' + luckTrackBox('普通', t.normal, 'normal') + luckTrackBox('异色', t.shiny, 'shiny') + '</div>';
    h += '<div class="pct-note">存档只保存合并总次数与当前垫抽，不保存普通/异色各自的历史尝试。脚本在后台对比存档：每当新获得一颗超级石，就把上次刷新以来的尝试次数记入对应颜色。</div></div>';
    return h;
  }

  function luckMegaSourceCard(s) {
    let h = '<div class="pct-card">';
    h += '<div class="pct-row"><span class="pct-name">' + esc(s.title) + '</span><span class="pct-pill ' + (s.acquired ? 'ok' : 'lock') + '">' +
      (s.acquired ? '平均 ' + fmtAvg(s.attempts, s.acquired) + ' 次 · ' + s.acquired + ' 颗' : '暂无获得') + '</span></div>';
    h += '<div class="pct-meta"><span><span class="k">已获得</span> 普通 ' + s.normal + ' / 异色 ' + s.shiny + '</span>' +
      '<span><span class="k">累计尝试</span> ' + s.attempts + ' 次</span></div>';
    const tr = s.tracked || {};
    let parts = [];
    if (tr.normal && tr.normal.n) parts.push('普通 ' + fmtAvg(tr.normal.sum, tr.normal.n) + ' 次（' + tr.normal.n + '）');
    if (tr.shiny && tr.shiny.n) parts.push('异色 ' + fmtAvg(tr.shiny.sum, tr.shiny.n) + ' 次（' + tr.shiny.n + '）');
    if (parts.length) h += '<div class="pct-sub">脚本记录：' + parts.join(' · ') + '</div>';
    const items = s.items.filter(it => it.attempts > 0 || it.normal || it.shiny);
    if (items.length) {
      h += '<details class="pct-det"><summary>明细（' + items.length + '）</summary><div class="pct-det-list">';
      for (const it of items) {
        let tags = '';
        if (it.normal) tags += '<span class="pct-tag n">普通' + (it.max > 1 ? ' ' + it.normal + '/' + it.max : '') + '</span>';
        if (it.shiny) tags += '<span class="pct-tag s">异色' + (it.max > 1 ? ' ' + it.shiny + '/' + it.max : '') + '</span>';
        h += '<div class="pct-line"><span>' + esc(it.name) + tags + '</span><span class="r">' + it.attempts + ' 次</span></div>';
      }
      h += '</div></details>';
    }
    h += '</div>';
    return h;
  }

  function renderLuckHtml(st) {
    if (!st || !st.hasSave) {
      return '<div class="pct-empty">没有找到游戏存档（gachamon-save-v1）。<br>请先进入游戏并保存一次，再点刷新。</div>';
    }
    const L = st.legends, R = st.raids, M = st.mega;
    let h = '';
    h += '<div class="pct-banner">数据来自本地存档：已记录传说 <b>' + (L.fixed.count + L.roam.count + L.one.count) + '</b> 只、异色团体战 <b>' + R.count +
      '</b> 场、超级石 <b>' + (M.totalNormal + M.totalShiny) + '</b> 颗（普通 ' + M.totalNormal + ' / 异色 ' + M.totalShiny + '）。</div>';
    h += '<div class="pct-sec"><b>传说平均抓捕次数</b><span>固定 / 游走 / 1% 类分开</span></div>';
    h += luckLegendCard('固定传说', L.fixed, L.activeFixed);
    h += luckLegendCard('游走传说', L.roam, L.activeRoam);
    h += luckLegendCard('传说捕捉概率（1% 类）', L.one, L.activeOne);
    h += '<div class="pct-sec"><b>异色团体战平均抓捕次数</b><span>每日异色团体战</span></div>';
    h += luckRaidCard(R);
    h += '<div class="pct-sec"><b>超级石平均掉落次数</b><span>普通 / 异色</span></div>';
    h += luckMegaOverview(M);
    h += luckTrackCard(M);
    for (const s of M.sources) h += luckMegaSourceCard(s);
    h += '<div class="pct-note">· 传说：固定传说按存档捕获记录自带的抓捕次数统计；游走 8 只单独统计；1% 类单独统计（闪光传说、阿尔宙斯可多次捕获、超级传说、闪光超级传说，按每只捕获记录分别计入）。进行中的尝试不计入平均。<br>' +
      '· 异色团体战：样本为存档里带有抓捕次数的团体战捕获记录；已交换/寄养/远征的宝可梦只要脚本记录过仍会保留，脚本启用前已经消失的无法逐条恢复，只计入“存档总览”的累计平均（含未成功尝试）。<br>' +
      '· 超级石：平均次数 = 对应来源累计尝试 ÷ 已获得颗数；合计口径把普通与异色合并，分色平均只看脚本启用后的新增记录。<br>' +
      '· 数据都来自浏览器本地存档，游戏更新改动存档字段时统计可能需要调整。</div>';
    return h;
  }

  /* ================================================================== *
   * 传说配队：运行期从游戏 bundle 提取数据并做胜率模拟
   * ================================================================== */
  const TEAM_UNOWN_IDS = [201, ...Array.from({ length: 27 }, (_, i) => 20101 + i)];
  const TEAM_CORE = { data: null, engine: null, learnAll: null, source: '', loading: null, error: '' };

  // 游戏 bundle 压缩后导出变量名会变化（旧版 a.POKEDEX，新版 t.POKEDEX），按属性名反查前缀。
  function tExportPrefix(src, name) {
    const re = new RegExp('(?:^|[^\\w$.])([A-Za-z_$][\\w$]*)\\.' + name + '\\s*=\\s*(?:[\\[{]|function\\b)');
    const m = re.exec(src);
    return m ? m[1] : null;
  }

  function tLiteralAt(src, start) {
    const open = src[start], close = open === '[' ? ']' : '}';
    let depth = 0, str = null, esc = false;
    for (let j = start; j < src.length; j++) {
      const c = src[j];
      if (str) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === str) str = null;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') { str = c; continue; }
      if (c === open) depth++;
      else if (c === close) { depth--; if (depth === 0) return src.slice(start, j + 1); }
    }
    throw new Error('unbalanced literal');
  }

  function tLiteralAfter(src, marker, from = 0) {
    const i = src.indexOf(marker, from);
    if (i < 0) throw new Error('marker not found: ' + marker);
    let start = -1;
    if (marker.endsWith('[') || marker.endsWith('{')) start = i + marker.length - 1;
    else for (let j = i + marker.length; j < src.length; j++) {
      if (src[j] === '[' || src[j] === '{') { start = j; break; }
    }
    if (start < 0) throw new Error('no literal after ' + marker);
    return tLiteralAt(src, start);
  }

  function tLiteralsAfter(src, marker) {
    const out = [];
    let from = 0, at;
    while ((at = src.indexOf(marker, from)) >= 0) {
      from = at + marker.length;
      let start = -1;
      for (let j = from; j < src.length; j++) {
        if (src[j] === '[' || src[j] === '{') { start = j; break; }
      }
      if (start < 0) break;
      try { out.push(tLiteralAt(src, start)); } catch (e) { break; }
    }
    return out;
  }

  const T_JS_GLOBALS = new Set(['Infinity', 'NaN', 'undefined', 'Math', 'JSON', 'Object', 'Array',
    'String', 'Number', 'Boolean', 'Date', 'Symbol', 'parseInt', 'parseFloat', 'isNaN',
    'isFinite', 'RegExp', 'Map', 'Set', 'BigInt', 'Promise', 'Error', 'console']);
  function tDeepStub() {
    const fn = function () {};
    const p = new Proxy(fn, {
      get(t, k) { if (k === Symbol.toPrimitive) return () => 0; if (k === 'length') return 0; return p; },
      apply() { return p; }
    });
    return p;
  }
  // 无 eval 的字面量解释器：CSP 禁止 unsafe-eval 时仍能解析游戏脚本里的 CONFIG/FORMS/传说模块字面量。

  const T_GLOBALS = {
    Infinity: Infinity, NaN: NaN, undefined: undefined,
    Math: Math, JSON: JSON, Object: Object, Array: Array, String: String, Number: Number,
    Boolean: Boolean, Date: Date, Symbol: Symbol, parseInt: parseInt, parseFloat: parseFloat,
    isNaN: isNaN, isFinite: isFinite, RegExp: RegExp, Map: Map, Set: Set,
    Promise: Promise, Error: Error, console: console
  };
  if (typeof BigInt !== 'undefined') T_GLOBALS.BigInt = BigInt;
  const T_GLOBAL_NAMES = new Set(Object.keys(T_GLOBALS));

  function tDeepStubSafe() {
    const fn = function () {};
    const p = new Proxy(fn, {
      get(t, k) { if (k === Symbol.toPrimitive) return () => 0; if (k === 'length') return 0; return p; },
      apply() { return p; }
    });
    return p;
  }

  function unescapeJs(raw) {
    let out = '';
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c !== '\\') { out += c; continue; }
      const n = raw[++i];
      if (n === 'n') out += '\n';
      else if (n === 'r') out += '\r';
      else if (n === 't') out += '\t';
      else if (n === 'b') out += '\b';
      else if (n === 'f') out += '\f';
      else if (n === 'v') out += '\v';
      else if (n === '0') out += '\0';
      else if (n === 'x') { out += String.fromCharCode(parseInt(raw.slice(i + 1, i + 3), 16)); i += 2; }
      else if (n === 'u') {
        if (raw[i + 1] === '{') {
          const e = raw.indexOf('}', i + 2);
          out += String.fromCodePoint(parseInt(raw.slice(i + 2, e), 16));
          i = e;
        } else {
          out += String.fromCharCode(parseInt(raw.slice(i + 1, i + 5), 16));
          i += 4;
        }
      } else if (n === '\n') { /* line continuation */ }
      else if (n === '\r') { if (raw[i + 1] === '\n') i++; }
      else if (n != null) out += n;
    }
    return out;
  }

  function readJsString(src, i) {
    const q = src[i];
    let raw = '';
    i++;
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { raw += c + (src[i + 1] || ''); i += 2; continue; }
      if (c === q) return { raw, next: i + 1 };
      raw += c; i++;
    }
    throw new Error('unterminated string');
  }

  function readJsTemplate(src, i) {
    i++;
    const parts = [];
    let cur = '';
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { cur += c + (src[i + 1] || ''); i += 2; continue; }
      if (c === '`') { parts.push({ str: unescapeJs(cur) }); return { parts, next: i + 1 }; }
      if (c === '$' && src[i + 1] === '{') {
        parts.push({ str: unescapeJs(cur) }); cur = '';
        let j = i + 2, depth = 1;
        while (j < src.length && depth > 0) {
          const d = src[j];
          if (d === "'" || d === '"') { j = readJsString(src, j).next; continue; }
          if (d === '`') { j = readJsTemplate(src, j).next; continue; }
          if (d === '{') depth++;
          else if (d === '}') { depth--; if (depth === 0) break; }
          j++;
        }
        parts.push({ expr: src.slice(i + 2, j) });
        i = j + 1;
        continue;
      }
      cur += c; i++;
    }
    throw new Error('unterminated template');
  }

  const PUNCTS = [
    '>>>=', '===', '!==', '>>>', '**=', '<<=', '>>=', '&&=', '||=', '??=', '...',
    '==', '!=', '<=', '>=', '&&', '||', '??', '**', '++', '--', '<<', '>>', '+=', '-=',
    '*=', '/=', '%=', '&=', '|=', '^=', '=>', '?.',
    '{', '}', '(', ')', '[', ']', ';', ',', ':', '.', '?', '+', '-', '*', '/', '%',
    '<', '>', '=', '!', '~', '&', '|', '^'
  ];
  const REGEX_AFTER_KW = new Set(['return', 'typeof', 'void', 'delete', 'in', 'instanceof',
    'new', 'case', 'do', 'else', 'yield', 'await', 'throw']);

  function lexJs(src) {
    const out = [];
    let i = 0;
    const idStart = c => (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c === '_' || c === '$';
    const idPart = c => idStart(c) || (c >= '0' && c <= '9');
    const digit = c => c >= '0' && c <= '9';
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
      if (c === '"' || c === "'") {
        const r = readJsString(src, i);
        out.push({ t: 'str', v: unescapeJs(r.raw) });
        i = r.next;
        continue;
      }
      if (c === '`') {
        const r = readJsTemplate(src, i);
        out.push({ t: 'tpl', parts: r.parts });
        i = r.next;
        continue;
      }
      if (digit(c) || (c === '.' && digit(src[i + 1] || ''))) {
        const m = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?[\d_]+)?)/.exec(src.slice(i));
        if (!m) throw new Error('bad number at ' + i);
        out.push({ t: 'num', v: Number(m[0].replace(/_/g, '')) });
        i += m[0].length;
        continue;
      }
      if (idStart(c)) {
        let j = i + 1;
        while (j < src.length && idPart(src[j])) j++;
        out.push({ t: 'id', v: src.slice(i, j) });
        i = j;
        continue;
      }
      if (c === '/') {
        const prev = out[out.length - 1];
        const regexAllowed = !prev || (prev.t === 'p' && ![')', ']', '}'].includes(prev.v))
          || (prev.t === 'id' && REGEX_AFTER_KW.has(prev.v));
        if (regexAllowed) {
          let j = i + 1, inClass = false;
          while (j < src.length) {
            const d = src[j];
            if (d === '\\') { j += 2; continue; }
            if (d === '[') inClass = true;
            else if (d === ']') inClass = false;
            else if (d === '/' && !inClass) break;
            else if (d === '\n') throw new Error('unterminated regex');
            j++;
          }
          const pattern = src.slice(i + 1, j);
          let k = j + 1;
          while (k < src.length && /[a-z]/i.test(src[k])) k++;
          out.push({ t: 're', pattern, flags: src.slice(j + 1, k) });
          i = k;
          continue;
        }
      }
      let matched = null;
      for (const p of PUNCTS) {
        if (src.startsWith(p, i)) { matched = p; break; }
      }
      if (!matched) throw new Error('unexpected char ' + JSON.stringify(c) + ' at ' + i);
      out.push({ t: 'p', v: matched });
      i += matched.length;
    }
    return out;
  }

  function parseJs(src) {
    const tokens = lexJs(src);
    let pos = 0;
    const peek = (k) => tokens[pos + (k || 0)];
    const isP = (v, k) => { const t = peek(k); return !!t && t.t === 'p' && t.v === v; };
    const isId = (v, k) => { const t = peek(k); return !!t && t.t === 'id' && t.v === v; };
    const expectP = (v) => { if (!isP(v)) throw new Error('parse: expected ' + v + ' got ' + JSON.stringify(peek())); pos++; };
    const eatP = (v) => { if (isP(v)) { pos++; return true; } return false; };

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('parse: unexpected end');
      if (tok.t === 'num' || tok.t === 'str') { pos++; return { k: 'lit', v: tok.v }; }
      if (tok.t === 'tpl') {
        pos++;
        return { k: 'tpl', parts: tok.parts.map(p => p.expr != null ? { expr: parseJs(p.expr) } : { str: p.str }) };
      }
      if (tok.t === 're') { pos++; return { k: 're', pattern: tok.pattern, flags: tok.flags }; }
      if (tok.t === 'p') {
        if (tok.v === '(') {
          const save = pos;
          try {
            const params = parseParams();
            if (isP('=>')) { pos++; return parseArrowBody(params); }
          } catch (e) {}
          pos = save;
          expectP('(');
          const e = parseExpression();
          expectP(')');
          return e;
        }
        if (tok.v === '[') return parseArray();
        if (tok.v === '{') return parseObject();
        throw new Error('parse: unexpected punct ' + tok.v);
      }
      const name = tok.v;
      if (name === 'true') { pos++; return { k: 'lit', v: true }; }
      if (name === 'false') { pos++; return { k: 'lit', v: false }; }
      if (name === 'null') { pos++; return { k: 'lit', v: null }; }
      if (name === 'this') { pos++; return { k: 'this' }; }
      if (name === 'function') {
        pos++;
        if (peek() && peek().t === 'id') pos++;
        const params = parseParams();
        return { k: 'fn', params, body: parseBlock(), expr: null, arrow: false };
      }
      pos++;
      if (isP('=>')) {
        pos++;
        return parseArrowBody([{ target: { k: 'pat', kind: 'id', name } }]);
      }
      return { k: 'id', name };
    }

    function parseArrowBody(params) {
      if (isP('{')) return { k: 'fn', params, body: parseBlock(), expr: null, arrow: true };
      return { k: 'fn', params, body: null, expr: parseAssign(), arrow: true };
    }

    function parseParams() {
      expectP('(');
      const params = [];
      if (eatP(')')) return params;
      for (;;) {
        if (eatP('...')) params.push({ rest: true, target: parsePattern() });
        else {
          const target = parsePattern();
          let def = null;
          if (eatP('=')) def = parseAssign();
          params.push({ target, def });
        }
        if (eatP(',')) { if (isP(')')) break; continue; }
        break;
      }
      expectP(')');
      return params;
    }

    function parsePattern() {
      if (isP('[')) {
        pos++;
        const items = [];
        while (!isP(']')) {
          if (isP(',')) { pos++; items.push(null); continue; }
          if (eatP('...')) items.push({ rest: true, pat: parsePattern() });
          else {
            const pat = parsePattern();
            let def = null;
            if (eatP('=')) def = parseAssign();
            items.push({ rest: false, pat, def });
          }
          if (!eatP(',')) break;
        }
        expectP(']');
        return { k: 'pat', kind: 'arr', items };
      }
      if (isP('{')) {
        pos++;
        const props = [];
        while (!isP('}')) {
          if (eatP('...')) props.push({ rest: true, pat: parsePattern() });
          else {
            const t = peek();
            if (!t || (t.t !== 'id' && t.t !== 'str' && t.t !== 'num')) throw new Error('bad object pattern');
            pos++;
            const key = String(t.v);
            let pat;
            if (eatP(':')) pat = parsePattern();
            else pat = { k: 'pat', kind: 'id', name: key };
            let def = null;
            if (eatP('=')) def = parseAssign();
            props.push({ rest: false, key, pat, def });
          }
          if (!eatP(',')) break;
        }
        expectP('}');
        return { k: 'pat', kind: 'obj', props };
      }
      const t = peek();
      if (!t || t.t !== 'id') throw new Error('bad pattern token ' + JSON.stringify(t));
      pos++;
      return { k: 'pat', kind: 'id', name: t.v };
    }

    function parseArray() {
      expectP('[');
      const items = [];
      while (!isP(']')) {
        if (isP(',')) { pos++; items.push(null); continue; }
        if (eatP('...')) items.push({ spread: true, node: parseAssign() });
        else items.push({ spread: false, node: parseAssign() });
        if (!eatP(',')) break;
      }
      expectP(']');
      return { k: 'array', items };
    }

    function parseObject() {
      expectP('{');
      const props = [];
      while (!isP('}')) {
        if (eatP('...')) props.push({ k: 'spread', value: parseAssign() });
        else if (isId('get') && peek(1) && (peek(1).t === 'id' || peek(1).t === 'str' || peek(1).t === 'num') && isP('(', 2)) {
          pos++;
          const t = peek(); pos++;
          const params = parseParams();
          const body = parseBlock();
          props.push({ k: 'get', key: String(t.v), value: { k: 'fn', params, body, expr: null } });
        } else {
          const computed = isP('[');
          let key;
          if (computed) { pos++; key = parseAssign(); expectP(']'); }
          else {
            const t = peek();
            if (!t || (t.t !== 'id' && t.t !== 'str' && t.t !== 'num')) throw new Error('bad object key');
            pos++;
            key = String(t.v);
          }
          if (eatP(':')) props.push({ k: 'init', key, computed, value: parseAssign() });
          else if (isP('(')) {
            const params = parseParams();
            const body = parseBlock();
            props.push({ k: 'init', key, computed, value: { k: 'fn', params, body, expr: null } });
          } else props.push({ k: 'init', key, computed: false, value: { k: 'id', name: String(key) } });
        }
        if (!eatP(',')) break;
      }
      expectP('}');
      return { k: 'object', props };
    }

    function parseArgs() {
      expectP('(');
      const args = [];
      if (eatP(')')) return args;
      for (;;) {
        if (eatP('...')) args.push({ spread: true, node: parseAssign() });
        else args.push({ spread: false, node: parseAssign() });
        if (eatP(',')) { if (isP(')')) break; continue; }
        break;
      }
      expectP(')');
      return args;
    }

    function parsePostfixOps(node) {
      for (;;) {

        if (isP('.')) {
          pos++;
          const t = peek();
          if (!t || t.t !== 'id') throw new Error('bad member');
          pos++;
          node = { k: 'member', obj: node, prop: t.v, computed: false, optional: false };
          continue;
        }
        if (isP('[')) {
          pos++;
          const p = parseExpression();
          expectP(']');
          node = { k: 'member', obj: node, prop: p, computed: true, optional: false };
          continue;
        }
        if (isP('?.')) {
          pos++;
          if (isP('[')) {
            pos++;
            const p = parseExpression();
            expectP(']');
            node = { k: 'member', obj: node, prop: p, computed: true, optional: true };
          } else if (isP('(')) {
            node = { k: 'call', callee: node, args: parseArgs(), optional: true };
          } else {
            const t = peek();
            if (!t || t.t !== 'id') throw new Error('bad optional member');
            pos++;
            node = { k: 'member', obj: node, prop: t.v, computed: false, optional: true };
          }
          continue;
        }
        if (isP('(')) { node = { k: 'call', callee: node, args: parseArgs(), optional: false }; continue; }
        break;
      }
      return node;
    }
    function parsePostfix() {
      return parsePostfixOps(parsePrimary());
    }

    function parseNewCallee() {
      let node;
      if (peek() && peek().t === 'id') {
        const t = peek(); pos++;
        node = { k: 'id', name: t.v };
      } else if (isP('(')) {
        pos++; node = parseExpression(); expectP(')');
      } else throw new Error('bad new callee');
      for (;;) {
        if (isP('.')) {
          pos++;
          const t = peek();
          if (!t || t.t !== 'id') throw new Error('bad new callee member');
          pos++;
          node = { k: 'member', obj: node, prop: t.v, computed: false, optional: false };
        } else if (isP('[')) {
          pos++; const p = parseExpression(); expectP(']');
          node = { k: 'member', obj: node, prop: p, computed: true, optional: false };
        } else break;
      }
      return node;
    }

    function parseUnary() {
      const tok = peek();
      if (tok && tok.t === 'p' && (tok.v === '!' || tok.v === '-' || tok.v === '+' || tok.v === '~')) {
        pos++;
        return { k: 'un', op: tok.v, arg: parseUnary() };
      }
      if (tok && tok.t === 'id' && (tok.v === 'typeof' || tok.v === 'void' || tok.v === 'delete')) {
        pos++;
        return { k: 'un', op: tok.v, arg: parseUnary() };
      }
      if (tok && tok.t === 'id' && tok.v === 'new') {
        pos++;
        const callee = parseNewCallee();
        const args = isP('(') ? parseArgs() : [];
        return parsePostfixOps({ k: 'new', callee, args });
      }
      return parsePostfix();
    }

    const BIN = {
      '??': 1, '||': 2, '&&': 3, '|': 4, '^': 5, '&': 6,
      '==': 7, '!=': 7, '===': 7, '!==': 7,
      '<': 8, '<=': 8, '>': 8, '>=': 8, in: 8, instanceof: 8,
      '<<': 9, '>>': 9, '>>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11, '**': 12
    };
    function parseBinary(minPrec) {
      let left = parseUnary();
      for (;;) {
        const tok = peek();
        let op = null, prec = -1;
        if (tok && tok.t === 'p' && Object.prototype.hasOwnProperty.call(BIN, tok.v)) { op = tok.v; prec = BIN[op]; }
        else if (tok && tok.t === 'id' && (tok.v === 'in' || tok.v === 'instanceof')) { op = tok.v; prec = 8; }
        if (!op || prec < minPrec) break;
        pos++;
        const right = parseBinary(op === '**' ? prec : prec + 1);
        left = { k: 'bin', op, left, right };
      }
      return left;
    }

    function parseConditional() {
      const test = parseBinary(0);
      if (isP('?')) {
        pos++;
        const cons = parseAssign();
        expectP(':');
        const alt = parseAssign();
        return { k: 'cond', test, cons, alt };
      }
      return test;
    }

    function parseAssign() {
      const left = parseConditional();
      if (isP('=')) {
        pos++;
        return { k: 'assign', target: left, value: parseAssign() };
      }
      return left;
    }

    function parseExpression() { return parseAssign(); }

    function parseBlock() {
      expectP('{');
      const body = [];
      while (!isP('}')) {
        if (!peek()) throw new Error('parse: eof in block');
        body.push(parseStatement());
      }
      expectP('}');
      return body;
    }

    function parseStatement() {
      if (eatP(';')) return { k: 'empty' };
      if (isId('const') || isId('let') || isId('var')) {
        pos++;
        const decls = [];
        for (;;) {
          const target = parsePattern();
          expectP('=');
          decls.push({ target, init: parseAssign() });
          if (eatP(',')) continue;
          break;
        }
        eatP(';');
        return { k: 'decl', decls };
      }
      if (isId('return')) {
        pos++;
        if (isP(';') || isP('}') || !peek()) { eatP(';'); return { k: 'return', expr: null }; }
        const e = parseExpression();
        eatP(';');
        return { k: 'return', expr: e };
      }
      if (isId('if')) {
        pos++;
        expectP('(');
        const test = parseExpression();
        expectP(')');
        const thenB = parseStatement();
        let elseB = null;
        if (isId('else')) { pos++; elseB = parseStatement(); }
        return { k: 'if', test, then: thenB, else: elseB };
      }
      if (isP('{')) return { k: 'block', body: parseBlock() };
      const e = parseExpression();
      eatP(';');
      return { k: 'expr', expr: e };
    }

    const ast = parseExpression();
    if (pos < tokens.length) throw new Error('parse: unexpected token ' + JSON.stringify(peek()));
    return ast;
  }

  function evalJs(ast, mode, stub, defaults) {
    const globals = T_GLOBALS;
    function Env(parent) { this.parent = parent; this.vars = Object.create(null); }
    Env.prototype.hasLocal = function (name) { return Object.prototype.hasOwnProperty.call(this.vars, name); };
    Env.prototype.declare = function (name, value) { this.vars[name] = { v: value }; };
    Env.prototype.set = function (name, value) {
      for (let e = this; e; e = e.parent) {
        if (Object.prototype.hasOwnProperty.call(e.vars, name)) { e.vars[name].v = value; return true; }
      }
      return false;
    };

    function lookup(env, name) {
      for (let e = env; e; e = e.parent) if (e.hasLocal(name)) return e.vars[name].v;
      if (T_GLOBAL_NAMES.has(name)) return globals[name];
      if (mode === 'lit') {
        if (name === 'a') return stub;
        throw new ReferenceError(name + ' is not defined');
      }
      if (defaults && (name in defaults)) return defaults[name];
      if (name === 'a') return tDeepStubSafe();
      const key = name;
      return function (...args) { return { cond: { kind: 'door', key: String(args[0] ?? key) } }; };
    }

    function bindPattern(pat, value, env) {
      if (pat.kind === 'id') { env.declare(pat.name, value); return; }
      if (pat.kind === 'arr') {
        let i = 0;
        for (const it of pat.items) {
          if (it === null) { i++; continue; }
          if (it.rest) { env.declare(it.pat.name, value.slice(i)); break; }
          let v = value[i++];
          if (v === undefined && it.def) v = ev(it.def, env, undefined);
          bindPattern(it.pat, v, env);
        }
        return;
      }
      if (pat.kind === 'obj') {
        const used = new Set();
        for (const it of pat.props) {
          if (it.rest) {
            const rest = {};
            for (const k of Object.keys(value)) if (!used.has(k)) rest[k] = value[k];
            env.declare(it.pat.name, rest);
            continue;
          }
          used.add(it.key);
          let v = value[it.key];
          if (v === undefined && it.def) v = ev(it.def, env, undefined);
          bindPattern(it.pat, v, env);
        }
      }
    }

    function makeFn(node, closure, thisVal) {
      const fn = function (...args) {
        const scope = new Env(closure);
        for (let i = 0; i < node.params.length; i++) {
          const p = node.params[i];
          if (p.rest) { bindPattern(p.target, args.slice(i), scope); break; }
          let v = args[i];
          if (v === undefined && p.def) v = ev(p.def, scope, undefined);
          bindPattern(p.target, v, scope);
        }
        if (node.expr) return ev(node.expr, scope, thisVal);
        const r = execStmts(node.body, scope, thisVal);
        return r.ret ? r.value : undefined;
      };
      fn.__arrow = true;
      return fn;
    }

    function execStmts(stmts, env, thisVal) {
      for (const st of stmts) {
        const r = execStmt(st, env, thisVal);
        if (r && r.ret) return r;
      }
      return { ret: false };
    }

    function execStmt(st, env, thisVal) {
      switch (st.k) {
        case 'empty': return;
        case 'expr': ev(st.expr, env, thisVal); return;
        case 'decl':
          for (const d of st.decls) bindPattern(d.target, ev(d.init, env, thisVal), env);
          return;
        case 'return': return { ret: true, value: st.expr ? ev(st.expr, env, thisVal) : undefined };
        case 'block': return execStmts(st.body, new Env(env), thisVal);
        case 'if':
          if (ev(st.test, env, thisVal)) return execStmt(st.then, env, thisVal);
          if (st.else) return execStmt(st.else, env, thisVal);
          return;
        default: throw new Error('bad stmt ' + st.k);
      }
    }

    function ev(node, env, thisVal) {
      if (!node) return undefined;
      switch (node.k) {
        case 'lit': return node.v;
        case 'id': return lookup(env, node.name);
        case 'this': return thisVal;
        case 'tpl': {
          let s = '';
          for (const p of node.parts) {
            if (p.str != null) s += p.str;
            else s += String(ev(p.expr, env, thisVal));
          }
          return s;
        }
        case 're': return new RegExp(node.pattern, node.flags);
        case 'array': {
          const out = [];
          for (const it of node.items) {
            if (it === null) { out.length++; continue; }
            const v = ev(it.node, env, thisVal);
            if (it.spread) { for (const x of v) out.push(x); } else out.push(v);
          }
          return out;
        }
        case 'object': {
          const obj = {};
          for (const p of node.props) {
            if (p.k === 'spread') {
              const v = ev(p.value, env, thisVal);
              if (v != null) for (const k of Object.keys(Object(v))) obj[k] = v[k];
            } else if (p.k === 'get') {
              const fnNode = p.value;
              const closure = env;
              Object.defineProperty(obj, p.key, {
                enumerable: true, configurable: true,
                get: function () {
                  const scope = new Env(closure);
                  if (fnNode.body) {
                    const r = execStmts(fnNode.body, scope, this);
                    return r.ret ? r.value : undefined;
                  }
                  return ev(fnNode.expr, scope, this);
                }
              });
            } else {
              const key = p.computed ? ev(p.key, env, thisVal) : p.key;
              obj[key] = ev(p.value, env, thisVal);
            }
          }
          return obj;
        }
        case 'fn': {
          if (node.arrow) return makeFn(node, env, thisVal);
          const closure = env;
          return function (...args) {
            const scope = new Env(closure);
            for (let i = 0; i < node.params.length; i++) {
              const p = node.params[i];
              if (p.rest) { bindPattern(p.target, args.slice(i), scope); break; }
              let v = args[i];
              if (v === undefined && p.def) v = ev(p.def, scope, undefined);
              bindPattern(p.target, v, scope);
            }
            const r = execStmts(node.body, scope, this);
            return r.ret ? r.value : undefined;
          };
        }
        case 'un': {
          if (node.op === 'typeof') { try { return typeof ev(node.arg, env, thisVal); } catch (e) { return 'undefined'; } }
          if (node.op === 'void') { ev(node.arg, env, thisVal); return undefined; }
          const v = ev(node.arg, env, thisVal);
          if (node.op === '!') return !v;
          if (node.op === '-') return -v;
          if (node.op === '+') return +v;
          if (node.op === '~') return ~v;
          throw new Error('bad unary ' + node.op);
        }
        case 'bin': {
          const op = node.op;
          if (op === '&&') { const l = ev(node.left, env, thisVal); return l ? ev(node.right, env, thisVal) : l; }
          if (op === '||') { const l = ev(node.left, env, thisVal); return l ? l : ev(node.right, env, thisVal); }
          if (op === '??') { const l = ev(node.left, env, thisVal); return l != null ? l : ev(node.right, env, thisVal); }
          const l = ev(node.left, env, thisVal), r = ev(node.right, env, thisVal);
          switch (op) {
            case '+': return l + r; case '-': return l - r; case '*': return l * r;
            case '/': return l / r; case '%': return l % r; case '**': return l ** r;
            case '==': return l == r; case '!=': return l != r;
            case '===': return l === r; case '!==': return l !== r;
            case '<': return l < r; case '<=': return l <= r; case '>': return l > r; case '>=': return l >= r;
            case '&': return l & r; case '|': return l | r; case '^': return l ^ r;
            case '<<': return l << r; case '>>': return l >> r; case '>>>': return l >>> r;
            case 'in': return l in r; case 'instanceof': return l instanceof r;
            default: throw new Error('bad binary ' + op);
          }
        }
        case 'cond': return ev(node.test, env, thisVal) ? ev(node.cons, env, thisVal) : ev(node.alt, env, thisVal);
        case 'assign': {
          const v = ev(node.value, env, thisVal);
          if (node.target.k === 'id') {
            if (!env.set(node.target.name, v)) throw new ReferenceError('assign to undeclared ' + node.target.name);
            return v;
          }
          throw new Error('unsupported assign target');
        }
        case 'member': {
          const base = ev(node.obj, env, thisVal);
          if (node.optional && base == null) return undefined;
          const key = node.computed ? ev(node.prop, env, thisVal) : node.prop;
          if (base == null) throw new TypeError("Cannot read properties of " + base + " (reading '" + String(key) + "')");
          return base[key];
        }
        case 'call': {
          let fn, thisArg;
          if (node.callee.k === 'member') {
            const m = node.callee;
            const base = ev(m.obj, env, thisVal);
            if (m.optional && base == null) return undefined;
            const key = m.computed ? ev(m.prop, env, thisVal) : m.prop;
            if (base == null) throw new TypeError("Cannot read properties of " + base + " (reading '" + String(key) + "')");
            fn = base[key];
            thisArg = base;
          } else {
            fn = ev(node.callee, env, thisVal);
          }
          if (node.optional && fn == null) return undefined;
          if (typeof fn !== 'function') throw new TypeError('not a function (' + (node.callee.k === 'id' ? node.callee.name : JSON.stringify(node.callee).slice(0, 300)) + '): ' + typeof fn);
          const args = [];
          for (const a of node.args) {
            if (a.spread) { for (const v of ev(a.node, env, thisVal)) args.push(v); }
            else args.push(ev(a.node, env, thisVal));
          }
          return fn.apply(thisArg, args);
        }
        case 'new': {
          const C = ev(node.callee, env, thisVal);
          const args = [];
          for (const a of node.args) {
            if (a.spread) { for (const v of ev(a.node, env, thisVal)) args.push(v); }
            else args.push(ev(a.node, env, thisVal));
          }
          return new C(...args);
        }
        default: throw new Error('bad node ' + node.k);
      }
    }

    const top = new Env(null);
    return ev(ast, top, undefined);
  }

  function tEvalLitSafe(lit, stub) {
    return evalJs(parseJs(lit), 'lit', stub || {}, null);
  }
  function tEvalSandboxSafe(lit, defaults) {
    return evalJs(parseJs(lit), 'sandbox', null, defaults || {});
  }
  const tEvalLit = (lit, stub = {}) => tEvalLitSafe(lit, stub);
  function tEvalSandbox(lit, defaults = {}) { return tEvalSandboxSafe(lit, defaults); }

  function tDefLiterals(src, name, open) {
    const out = [];
    const re = new RegExp('(^|[^\\w$.])' + name.replace(/[$]/g, '\\$') + '\\s*=', 'g');
    let m;
    while ((m = re.exec(src))) {
      let at = m.index + m[0].length;
      while (/\s/.test(src[at])) at++;
      if (src[at] !== open) continue;
      try { out.push(tLiteralAt(src, at)); } catch (e) { /* not a plain literal */ }
    }
    return out;
  }

  function tModuleNames(src, module) {
    const prefix = tExportPrefix(src, module);
    if (!prefix) return null;
    const at = src.indexOf(prefix + '.' + module + '=');
    if (at < 0) return null;
    try {
      const brace = src.indexOf('{', at);
      if (brace < 0) return null;
      const table = tLiteralAt(src, brace);
      const names = {};
      for (const m of table.matchAll(/([A-Za-z_$][\w$]*):([A-Za-z_$][\w$]*)/g)) names[m[1]] = m[2];
      return names;
    } catch (e) { return null; }
  }

  function tAddBattleForms(source, species, moves, evolutions) {
    const fm = /([A-Za-z_$][\w$]*)\.FORMS\s*=\s*function\s*\(\s*\)\s*\{/.exec(source);
    if (!fm) return;
    let kalos = null;
    const km = /([A-Za-z_$][\w$]*)\.KALOS\s*=\s*\{/.exec(source);
    if (km) {
      try {
        kalos = tEvalLit(tLiteralAt(source, km.index + km[0].length - 1));
      } catch (e) { kalos = null; }
    }
    const bodyStart = fm.index + fm[0].length;
    let at = bodyStart;
    const skipWs = () => { while (/\s/.test(source[at])) at++; };
    const readInit = () => {
      skipWs();
      const eq = source.indexOf('=', at);
      at = eq + 1;
      skipWs();
      const ch = source[at];
      if (ch !== '{' && ch !== '[') throw new Error('forms init');
      const lit = tLiteralAt(source, at);
      at += lit.length;
      skipWs();
      if (source[at] === ',') at++;
      return lit;
    };
    let formsLit, megaLit, ownLit;
    try {
      megaLit = readInit();
      ownLit = readInit();
      formsLit = readInit();
    } catch (e) { return; }
    let forms, megaMoves = {}, ownMoves = {};
    const formDefaults = { KALOS: kalos || {}, POKEDEX: { some: () => true } };
    const formPrefix = tExportPrefix(source, 'POKEDEX') || tExportPrefix(source, 'FORMS');
    // 形态字面量内部会直接引用模块命名空间（如 t.KALOS / a.KALOS / t.POKEDEX / t.MOVES）。
    // 压缩后的别名不固定，从字面量里实际出现的别名注入同一个模块桩，避免 KALOS 形态/超进化被静默丢掉。
    const aliases = new Set(['t', formPrefix]);
    for (const m of formsLit.matchAll(/([A-Za-z_$][\w$]*)\.(?:KALOS|POKEDEX|MOVES|EVOLUTIONS)\b/g)) aliases.add(m[1]);
    for (const alias of aliases) {
      if (!alias) continue;
      formDefaults[alias] = { KALOS: formDefaults.KALOS, POKEDEX: formDefaults.POKEDEX, MOVES: moves, EVOLUTIONS: evolutions };
    }
    try { forms = tEvalSandbox(formsLit, formDefaults); } catch (e) {
      try { forms = tEvalLit(formsLit, formDefaults); } catch (e2) { return; }
    }
    try { megaMoves = tEvalLit(megaLit); } catch (e) {}
    try { ownMoves = tEvalLit(ownLit); } catch (e) {}
    if (!Array.isArray(forms) || !forms.length) return;
    const mapped = (form, learn) => {
      let mapType = null;
      if (form.plate && moves.judgment) mapType = ['judgment', 'judgment-' + form.plate, form.plate];
      else if (form.techno && moves['techno-blast']) mapType = ['techno-blast', 'techno-blast-' + form.techno, form.techno];
      if (!mapType) return learn.map(l => [l[0], l[1]]);
      const [baseKey, variant, type] = mapType;
      moves[variant] = { ...moves[baseKey], type };
      return learn.map(([lv, key]) => [lv, key === baseKey ? variant : key]);
    };
    for (const form of forms) {
      if (!form || !Number.isInteger(form.id) || !species[form.base]) continue;
      const base = species[form.base];
      if (form.single) base.singleBattleSpecies = form.base;
      let learn;
      if (ownMoves[form.id]) {
        learn = ownMoves[form.id].filter(([, key]) => moves[key]).map(l => [l[0], l[1]]);
      } else {
        learn = mapped(form, base.learn || []);
        const extra = [form.move, ...(form.moves || [])].filter(k => k && moves[k]);
        if (extra.length) learn = [...base.learn.map(l => [l[0], l[1]]), ...extra.map(k => [50, k])];
        else if (form.mega && Array.isArray(megaMoves[form.id])) {
          const ex = megaMoves[form.id].filter(([, key]) => moves[key]);
          if (ex.length) learn = [...learn, ...ex.map(l => [l[0], l[1]])];
        }
      }
      const name = form.full ? form.form : form.form ? `${base.name} (${form.form})` : base.name;
      species[form.id] = { ...base, id: form.id, name, formBase: form.base,
        types: form.types || base.types, stats: form.stats || base.stats, learn,
        ownLearn: !!ownMoves[form.id],
        mega: !!form.mega, slug: form.slug || '', formLabel: form.form || '', region: form.region || base.region,
        single: !!form.single, plate: form.plate || null, techno: form.techno || null };
      if (form.evo) evolutions[form.id] = form.evo;
    }
    for (const form of forms) {
      if (!species[form.id] || !species[form.base]) continue;
      species[form.id].singleBattleSpecies = species[form.base].singleBattleSpecies;
    }
    // Unown letters and special Pikachu variants are appended to POKEDEX after FORMS is built.
    if (species[201]) {
      for (let i = 1; i <= 27; i++) {
        const id = 20100 + i;
        if (!species[id]) species[id] = { ...species[201], id, name: '未知图腾 ' + i, formBase: undefined, ownLearn: false, mega: false };
      }
    }
    if (species[25]) {
      for (const id of [90025, 90225]) if (!species[id]) species[id] = { ...species[25], id, unique: true, ownLearn: false, mega: false, formBase: undefined };
    }
  }
  function tParseLegends(src, cfgFull) {
    const legendDefaults = {};
    const exportName = tExportPrefix(src, 'POKEDEX');
    if (cfgFull) {
      // 传说区字面量里会直接引用模块命名空间（如 t.CONFIG.CELLS），与 POKEDEX 的导出前缀不一定相同。
      if (!legendDefaults.t) legendDefaults.t = {};
      if (!legendDefaults.t.CONFIG) legendDefaults.t.CONFIG = cfgFull;
      if (exportName && exportName !== 'a') legendDefaults[exportName] = { CONFIG: cfgFull };
    }
    const looksLikeZones = v => Array.isArray(v) && v.length > 5 && v.every(z => z && typeof z.id === 'number' && z.region);
    const names = tModuleNames(src, 'LegendZones');
    let zones = null;
    const at = src.indexOf('=[{id:145');
    if (at >= 0) {
      try {
        const v = tEvalSandbox(tLiteralAt(src, at + 1), legendDefaults);
        if (looksLikeZones(v)) zones = v;
      } catch (e) {}
    }
    if (!zones && names?.ZONES) {
      for (const lit of tDefLiterals(src, names.ZONES, '[')) {
        try {
          const v = tEvalSandbox(lit, legendDefaults);
          if (looksLikeZones(v)) { zones = v; break; }
        } catch (e) {}
      }
    }
    if (!zones) throw new Error('传说区列表未找到');
    const candidates = [];
    if (names?.ELITE_K) candidates.push(...tDefLiterals(src, names.ELITE_K, '{'));
    const ei = src.indexOf('ELITE_K:');
    if (ei > 0) {
      const name = (src.slice(ei, ei + 80).match(/ELITE_K:\s*([A-Za-z_$][\w$]*)/) || [])[1];
      if (name) candidates.push(...tDefLiterals(src, name, '{'));
      const bi = src.lastIndexOf('b={', ei);
      if (bi > 0) { try { candidates.push(tLiteralAt(src, bi + 2)); } catch (e) {} }
    }
    let elite = {};
    for (const lit of candidates) {
      try {
        const v = tEvalSandbox(lit, legendDefaults);
        if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 3) { elite = v; break; }
      } catch (e) {}
    }
    let elitePower = null, elitePowerBounds = null, eliteAdj = {}, eliteChroma = {};
    for (const [key, target] of [['ELITE_ADJ', 'adj'], ['ELITE_CHROMA', 'chroma']]) {
      if (!names?.[key]) continue;
      for (const lit of tDefLiterals(src, names[key], '{')) {
        try { const v = tEvalLit(lit); if (v && typeof v === 'object' && Object.keys(v).length > 5) { if (target === 'adj') eliteAdj = v; else eliteChroma = v; break; } } catch (e) {}
      }
    }
    if (names?.ELITE_P) {
      for (const lit of tDefLiterals(src, names.ELITE_P, '{')) {
        const v = tEvalLit(lit);
        if (Object.keys(v).length > 3 && Object.values(v).every(n => Number.isFinite(n) && n > 0)) { elitePower = v; break; }
      }
      if (!elitePower) throw new Error('精英强度表未找到');
      const clampRe = new RegExp('Math\\.min\\(([\\w$]+),Math\\.max\\(([\\w$]+),' + names.ELITE_P.replace(/[$]/g, '\\$') + '\\[');
      const m = clampRe.exec(src);
      if (!m) throw new Error('精英强度边界未找到');
      const numberBefore = name => {
        const esc = name.replace(/[$]/g, '\\$');
        const re = new RegExp('(?:^|[,;])' + esc + '=([0-9.eE+-]+)(?=[,;])', 'g');
        const nearby = src.slice(Math.max(0, m.index - 5000), m.index);
        const hits = [...nearby.matchAll(re)];
        return hits.length ? Number(hits[hits.length - 1][1]) : NaN;
      };
      const bounds = [numberBefore(m[2]), numberBefore(m[1])];
      elitePowerBounds = bounds;
      if (!elitePowerBounds.every(Number.isFinite) || elitePowerBounds[0] <= 0 || elitePowerBounds[1] < elitePowerBounds[0]) throw new Error('精英强度边界无效');
    }
    let megaZones = null;
    if (names?.MEGA_ZONES) {
      for (const lit of tDefLiterals(src, names.MEGA_ZONES, '[')) {
        try {
          const v = tEvalSandbox(lit, legendDefaults);
          if (Array.isArray(v) && v.length >= 8 && v.every(z => z && z.mega && typeof z.id === 'number' && z.region)) { megaZones = v; break; }
        } catch (e) {}
      }
    }
    if (!megaZones) megaZones = MEGA_RAID_FALLBACK.map(z => ({ ...z }));
    let roamZones = null;
    if (names?.ROAM_ZONES) {
      for (const lit of tDefLiterals(src, names.ROAM_ZONES, '[')) {
        try {
          const v = tEvalSandbox(lit, legendDefaults);
          if (Array.isArray(v) && v.length >= 8 && v.every(z => z && z.roam && typeof z.id === 'number' && z.region)) { roamZones = v; break; }
        } catch (e) {}
      }
    }
    if (!roamZones) roamZones = ROAM_ZONES_FALLBACK.map(z => ({ ...z }));
    let wbZone = null;
    const wbAt = src.indexOf('{id:493,wb:');
    if (wbAt >= 0) {
      try {
        const v = tEvalSandbox(tLiteralAt(src, wbAt), legendDefaults);
        if (v && v.wb && v.id === 493) wbZone = v;
      } catch (e) {}
    }
    if (!wbZone) wbZone = { id: 493, wb: true, arena: 'sinnoh-arceus-sommet', hp: 3.9, power: .48, region: 'sinnoh', dex: [387, 493], zone: 'Salle Originelle', bg: 'mountain', weather: null, level: 100, burst: 'judgment' };
    return { zones, elite, elitePower, elitePowerBounds, eliteAdj, eliteChroma, megaZones, roamZones, wbZone };
  }

  function tBuildLearnAll(data) {
    const { species, moves, evo, cfg } = data;
    const byId = species;
    const override = cfg.MOVE_POWER_OVERRIDES || {};
    const learnPower = key => {
      if (override[key] != null) return override[key];
      const n = moves[key]?.power || 0;
      const o = cfg.MULTI_HIT[key];
      if (o == null) return n;
      if (Array.isArray(o)) return o.reduce((a, b) => a + b, 0);
      if (o === '2-5') return n * cfg.MULTI_HIT_ODDS.reduce((a, l, f) => a + l * (f + 2), 0);
      return n * o;
    };
    const movePower = (key, mon) => {
      if (cfg.SIGNATURE_POWER?.[key] != null && !mon?.learn) return cfg.SIGNATURE_POWER[key];
      if (override[key] != null) return override[key];
      return learnPower(key);
    };
    const moveAcc = (key, mon) => {
      const n = movePower(key, mon);
      if (n <= 0) return moves[key]?.acc || 100;
      const [o, r, l] = cfg.ACC_CURVE;
      return 100 - (100 - l) * Math.min(1, Math.max(0, (n - o) / (r - o)));
    };
    // Rebuild the game's exact evolution/PREVO table.
    const Q = { 137: [233], 233: [474] };
    const evolutions = JSON.parse(JSON.stringify(evo));
    for (const [t, list] of Object.entries(Q)) {
      const rest = (evolutions[t] || []).filter(e => !list.includes(e.to));
      if (rest.length) evolutions[t] = rest; else delete evolutions[t];
    }
    const PREVO = {};
    for (const [t, list] of Object.entries(evolutions))
      for (const e of list) if (byId[t] && byId[e.to]) PREVO[e.to] ??= { from: +t, ...e };
    for (const [t, list] of Object.entries(Q))
      for (const e of list) PREVO[e] ??= { from: +t, family: true };
    const evoPrev = id => {
      const p = PREVO[id];
      if (p) return p;
      const sp = byId[id];
      return sp && sp.formBase && sp.formBase !== id && !sp.mega ? PREVO[sp.formBase] : null;
    };
    const evoLevel = id => {
      const p = evoPrev(id);
      if (!p) return 0;
      return p.level > 1 ? p.level : Math.max(20, evoLevel(p.from) + 10);
    };
    const isRealMove = key => learnPower(key) > 0 && override[key] == null && !cfg.MOVE_BLACKLIST.includes(key);
    const baseOf = id => byId[id]?.formBase ?? id;
    const rootSpecies = id => {
      let cur = baseOf(id);
      const seen = new Set();
      while (PREVO[cur] && byId[PREVO[cur].from] && !seen.has(cur)) { seen.add(cur); cur = PREVO[cur].from; }
      return cur;
    };
    const moveLevels = (cfg.MOVE_LEVELS || []).map(([o, l]) => [o == null ? Infinity : o, l]);
    const levelFloor = key => {
      const n = learnPower(key);
      if (n < cfg.MOVE_FLOOR_FROM) return 0;
      const hit = moveLevels.find(([o]) => n <= o);
      return hit ? hit[1] : (moveLevels.length ? moveLevels[moveLevels.length - 1][1] : 0);
    };
    // 这些补充招式只追加一次：Worker 会用同一份 data 再调一次 tBuildLearnAll，
    // 重复追加会让该物种的招式表变长、分级错位，导致 Worker 模拟结果与主线程不一致。
    const addMissingLearn = (sp, list) => {
      const have = new Set(sp.learn.map(l => l[1]));
      sp.learn = [...sp.learn, ...list.filter(([, key]) => moves[key] && !have.has(key))];
    };
    const V = { 360: [[1, 'confusion']], 202: [[1, 'confusion'], [40, 'psychic']], 235: [[1, 'tackle'], [30, 'body-slam']] };
    for (const [id, list] of Object.entries(V)) if (byId[id]) addMissingLearn(byId[id], list);
    const withForms = h => [byId[h], ...Object.values(byId).filter(sp => sp.formBase === h && !sp.mega)].filter(Boolean);
    for (const sp of withForms(671)) sp.learn = sp.learn.filter(([, key]) => key !== 'moonblast');
    for (const sp of withForms(669)) addMissingLearn(sp, [[36, 'giga-drain'], [54, 'energy-ball']]);
    const K = { 379: ['iron-head'], 480: ['mystical-power'], 481: ['mystical-power'], 482: ['mystical-power'], 475: ['psycho-cut'] };
    const X = new Set([475]);
    const Ke = { 475: ['feint', 'fury-cutter', 'false-swipe'], 491: ['hypnosis'] };
    // v0.6.40 新增的进化/形态追加招式表（游戏 he，值为习得等级）。
    const NEW_EVO_MOVES = {
      389: { 'leaf-storm': 70, 'wood-hammer': 75 },
      475: { 'brick-break': 46, 'leaf-blade': 50, 'zen-headbutt': 54, 'night-slash': 68 },
      579: { 'future-sight': 60, 'hammer-arm': 68 },
      503: { megahorn: 75 },
      99: { 'hammer-arm': 52 },
      468: { 'aura-sphere': 40 },
      110: { 'heat-wave': 55 },
      491: { 'dark-void': 28 },
      6: { 'dragon-claw': 44, 'shadow-claw': 55 },
      254: { 'night-slash': 70 },
      655: { 'shadow-ball': 70 },
      257: { 'flare-blitz': 88, 'brave-bird': 92, 'close-combat': 96, 'high-jump-kick': 100 },
      72571: { 'flare-blitz': 88, 'brave-bird': 92, 'close-combat': 96, 'high-jump-kick': 100 },
      181: { 'fire-punch': 92 },
      208: { 'thunder-fang': 89, 'ice-fang': 93, 'fire-fang': 97 },
      229: { 'thunder-fang': 56 },
      248: { 'thunder-fang': 94, 'ice-fang': 97, 'fire-fang': 100 },
      308: { 'fire-punch': 45, 'ice-punch': 50, 'thunder-punch': 55 },
      310: { 'fire-fang': 46 },
      373: { 'thunder-fang': 65 },
      445: { 'fire-fang': 77 },
      448: { 'dark-pulse': 43 },
      74751: { 'leaf-blade': 50, 'night-slash': 85 },
      73831: { 'heat-crash': 66 },
      516: { 'hydro-pump': 65 },
      168: { megahorn: 85 },
      306: { 'head-smash': 90 },
      505: { 'double-edge': 85 },
      676: { 'double-edge': 85 }
    };
    const learners = {};
    for (const sp of Object.values(byId))
      for (const [, key] of sp.learn) (learners[key] ??= new Set()).add(rootSpecies(sp.id));
    const learnAll = {};
    for (const sp of Object.values(byId)) {
      const weight = key => learnPower(key) * (moves[key]?.cat === 'phys' ? sp.stats.atk : sp.stats.spa);
      const list = sp.learn.filter(l => !(Ke[sp.id] || []).includes(l[1])).map(l => [l[0], l[1], sp.id]);
      const seen = new Set(sp.learn.map(l => l[1]));
      const dtId = sp.mega || (!PREVO[sp.id] && !sp.ownLearn) ? (sp.formBase ?? sp.id) : sp.id;
      for (let id = dtId, p; (p = PREVO[id]) && byId[p.from]; id = p.from)
        for (const l of byId[p.from].learn)
          if (!seen.has(l[1]) && !X.has(sp.id)) { seen.add(l[1]); list.push([l[0], l[1], p.from]); }
      const orig = new Map(list.map(l => [l, l[0]]));
      for (let i = list.length - 1; i >= 0; i--)
        if (cfg.MOVE_RECHARGE.includes(list[i][1])) list.splice(i, 1);
      for (const l of list) if (l[0] > 0) l[0] = Math.max(l[0], levelFloor(l[1]));
      const byType = {}, dropped = new Set();
      for (const l of list) if (isRealMove(l[1])) (byType[moves[l[1]].type] ??= []).push(l);
      for (const group of Object.values(byType)) {
        const kept = [];
        let best = 0;
        for (const l of group.filter(x => x[0] > 0).sort((a, b) => a[0] - b[0] || weight(a[1]) - weight(b[1]))) {
          if (weight(l[1]) > best) { best = weight(l[1]); kept.push(l); }
          else if (learners[l[1]].size > 1 && !(K[sp.id] || []).includes(l[1])) dropped.add(l[1]);
          else {
            const at = kept.findIndex(k => weight(k[1]) > weight(l[1]));
            const pair = [...kept.slice(at), l];
            const levels = pair.map(k => k[0]).sort((a, b) => a - b);
            const ids = [...pair].sort((a, b) => weight(a[1]) - weight(b[1])).map(k => [k[1], k[2]]);
            pair.forEach((k, i) => { k[0] = levels[i]; [k[1], k[2]] = ids[i]; });
            kept.push(l);
          }
        }
        for (const l of group.filter(x => x[0] === 0).sort((a, b) => weight(a[1]) - weight(b[1]))) {
          const w = weight(l[1]);
          const at = kept.findIndex(k => weight(k[1]) > w);
          const prev = kept[(at < 0 ? kept.length : at) - 1];
          const next = at < 0 ? null : kept[at];
          l[0] = prev && next ? Math.round((prev[0] + next[0]) / 2)
            : prev ? Math.min(100, prev[0] + 5)
            : next ? Math.max(1, next[0] - 5)
            : evoLevel(l[2]);
          kept.splice(at < 0 ? kept.length : at, 0, l);
        }
      }
      for (const l of list) if (l[0] === 0) l[0] = evoLevel(l[2]);
      for (const l of list) l[0] = Math.max(l[0], levelFloor(l[1]));
      const statusMoves = data.statusMoves || {};
      const usable = key => !cfg.MOVE_BLACKLIST.includes(key) && (learnPower(key) > 0 || !!statusMoves[key]);
      const kept = list.filter(l => !dropped.has(l[1]));
      const damaging = kept.filter(l => learnPower(l[1]) > 0 && usable(l[1]));
      let prev = 0;
      for (const l of [...damaging].sort((a, b) => a[0] - b[0] || orig.get(a) - orig.get(b) || weight(a[1]) - weight(b[1]))) {
        if (prev) l[0] = Math.min(l[0], prev + cfg.MOVE_GAP_MAX);
        prev = l[0];
      }
      for (const type of new Set(damaging.map(l => moves[l[1]].type))) {
        const group = damaging.filter(l => moves[l[1]].type === type && isRealMove(l[1]));
        const levels = group.map(l => l[0]).sort((a, b) => a - b);
        [...group].sort((a, b) => weight(a[1]) - weight(b[1]) || a[0] - b[0]).forEach((l, i) => { l[0] = levels[i]; });
      }
      const spaced = kept.filter(l => usable(l[1]))
        .sort((a, b) => a[0] - b[0] || (learnPower(b[1]) > 0) - (learnPower(a[1]) > 0) || weight(a[1]) - weight(b[1]));
      const [stepLo, stepHi] = cfg.MOVE_STEP || [4, 5];
      const stepOf = i => stepLo + (Math.imul(sp.id * 64 + i, 2654435761) >>> 16) % (stepHi - stepLo + 1);
      const spread = stepFn => { let p = -Infinity; return spaced.map((l, i) => p = Math.max(l[0], p + stepFn(i))); };
      let graded = [];
      for (const stepFn of [stepOf, ...Array.from({ length: stepLo }, (_, i) => () => stepLo - i)])
        if (Math.max(0, ...graded = spread(stepFn)) <= 100) break;
      spaced.forEach((l, i) => { l[0] = graded[i]; });
      let last = 0;
      spaced.forEach((l, i) => {
        if (learnPower(l[1]) > 0) {
          if (last && l[0] > last + cfg.MOVE_GAP_MAX)
            l[0] = Math.max(i ? spaced[i - 1][0] + Math.min(stepLo, l[0] - spaced[i - 1][0]) : 0, last + cfg.MOVE_GAP_MAX);
          last = l[0];
        }
      });
      // Trainer-only (475) inherits its pre-evolution's final move list after spacing.
      const br = X.has(sp.id) && PREVO[sp.id] && learnAll[PREVO[sp.id].from];
      if (br) {
        const have = new Set(kept.map(l => l[1]));
        for (const e of br) if (!have.has(e[1])) kept.push([e[0], e[1]]);
      }
      const finalList = kept.sort((a, b) => a[0] - b[0]).map(l => [l[0], l[1]]);
      // 与新版游戏一致：在分招/间距处理之后，再按物种追加或调整 he 表招式等级。
      const evoMoves = NEW_EVO_MOVES[sp.id] || NEW_EVO_MOVES[sp.mega ? baseOf(sp.id) : 0];
      for (const [key, lv] of Object.entries(evoMoves || {})) {
        if (!moves[key]) continue;
        const found = finalList.find(l => l[1] === key);
        if (found) {
          if (!sp.mega || NEW_EVO_MOVES[sp.id]) found[0] = lv;
        } else if (!sp.mega || NEW_EVO_MOVES[sp.id] ||
          !finalList.some(l => l[0] <= lv && isRealMove(l[1]) && moves[l[1]].type === moves[key].type && weight(l[1]) >= weight(key))) {
          finalList.push([lv, key]);
        }
      }
      finalList.sort((a, b) => a[0] - b[0]);
      learnAll[sp.id] = finalList;
    }
    if (learnAll[213]) learnAll[213].push([101, 'toxic']);
    if (!moves['become-god']) moves['become-god'] = { name: 'Devenir Dieu', type: 'normal', power: 999, acc: 100, cat: 'phys' };
    if (learnAll[399]) learnAll[399].push([101, 'become-god']);
    return { learnAll, movePower, moveAcc, PREVO };
  }

  function tParseBundle(src, url) {
    const table = (label, required, fn) => {
      try {
        const v = fn();
        if (v == null) throw new Error('not found');
        return v;
      } catch (e) {
        if (required) throw new Error('游戏数据解析失败（' + label + '）：' + ((e && e.message) || e));
        return null;
      }
    };
    const read = (name, defaults) => () => {
      const prefix = tExportPrefix(src, name);
      if (!prefix) throw new Error('marker not found: .' + name + '=');
      const lit = tLiteralAfter(src, prefix + '.' + name + '=');
      try { return tEvalLit(lit, defaults); } catch (e) { return tEvalSandbox(lit, defaults); }
    };
    const dex = table('POKEDEX', true, read('POKEDEX'));
    const moves = table('MOVES', true, read('MOVES'));
    const chart = table('TYPE_CHART', true, read('TYPE_CHART'));
    const evo = table('EVOLUTIONS', true, read('EVOLUTIONS'));
    const cfgFull = table('CONFIG', true, read('CONFIG'));
    const statusMoves = table('STATUS.MOVES', false, () => {
      const anchor = /([A-Za-z_$][\w$]*)\.STATUS\s*=\s*function\s*\(\s*\)\s*\{const\s+[\w$]+\s*=\s*\{/.exec(src);
      if (!anchor) throw new Error('marker not found: STATUS.MOVES');
      const value = tEvalLit(tLiteralAt(src, anchor.index + anchor[0].length - 1));
      const kinds = new Set(['burn', 'poison', 'freeze', 'sleep', 'paralysis', 'confusion', 'tri']);
      if (Object.keys(value).length < 30 || !Object.values(value).every(v => Array.isArray(v) && kinds.has(v[0]) && Number.isFinite(v[1]))) throw new Error('invalid STATUS.MOVES');
      return value;
    }) || {};
    const statusPrefix = tExportPrefix(src, 'STATUS');
    const statusModule = statusPrefix ? src.slice(src.indexOf(statusPrefix + '.STATUS=')) : '';
    const caps = statusModule.slice(0, 12000).match(/\{status:(\d+),damaging:(\d+),signature:(\d+)\}/);
    const statusCaps = caps ? { status: +caps[1], damaging: +caps[2], signature: +caps[3] } : null;
    const legends = table('LEGEND_ZONES', true, () => tParseLegends(src, cfgFull));
    const checks = [
      ['POKEDEX', dex.length > 500],
      ['MOVES', Object.keys(moves).length > 100],
      ['EVOLUTIONS', Object.keys(evo).length > 50],
      ['CONFIG', cfgFull && cfgFull.MAX_LEVEL > 0]
    ];
    const bad = checks.filter(([, ok]) => !ok).map(([label]) => label);
    if (bad.length) throw new Error('游戏数据不完整：' + bad.join(', '));
    const friendCloud = table('FRIEND_CLOUD', false, () => {
      const cm = /([A-Za-z_$][\w$]*)\.Cloud\s*=\s*function\s*\(\s*\)\s*\{/.exec(src);
      if (!cm) throw new Error('marker not found: CLOUD');
      const at = cm.index;
      const seg = src.slice(at, at + 1200);
      const hm = /const\s+[\w$]+=\["https:","",\[([^\]]+)\]\.join\("\."\)\]\.join\("\/"\)/.exec(seg);
      const km = /,\s*[\w$]+=\[([^\]]+)\]\.join\("_"\)/.exec(seg);
      if (!hm || !km) throw new Error('cloud config not found');
      const host = tEvalLit('[' + hm[1] + ']').join('.');
      const key = tEvalLit('[' + km[1] + ']').join('_');
      if (!/\.supabase\.co$/i.test(host) || !/^sb_/.test(key)) throw new Error('invalid cloud config');
      return { url: 'https://' + host, key };
    }) || T_FRIEND_CLOUD_FALLBACK;
    const species = {};
    for (const s of dex) species[s.id] = { id: s.id, num: s.num, name: s.name, types: s.types, stats: s.stats, learn: (s.learn || []).map(l => [l[0], l[1]]), captureRate: s.captureRate, legendary: !!s.legendary, mythical: !!s.mythical, baby: s.baby, unique: s.unique };
    try { tAddBattleForms(src, species, moves, evo); } catch (e) {}
    const cfg = {
      LEVEL_GAP: cfgFull.LEVEL_GAP, CRIT_MULT: cfgFull.CRIT_MULT, CRIT_CHANCE: cfgFull.CRIT_CHANCE,
      ENEMY_DAMAGE: cfgFull.ENEMY_DAMAGE, GYM_DAMAGE: cfgFull.GYM_DAMAGE, GYM_HP_MULT: cfgFull.GYM_HP_MULT,
      GYM_TEAM_EXP: cfgFull.GYM_TEAM_EXP, ENEMY_HP_PER_ALLY: cfgFull.ENEMY_HP_PER_ALLY,
      HP_LEVEL_SCALE: cfgFull.HP_LEVEL_SCALE, HP_LEVEL_MAX: cfgFull.HP_LEVEL_MAX, HP_BOOST: cfgFull.HP_BOOST,
      SHINY_STAT_BONUS: cfgFull.SHINY_STAT_BONUS, TYPE_EFF_MAX: cfgFull.TYPE_EFF_MAX, TYPE_EFF_MIN: cfgFull.TYPE_EFF_MIN,
      MOVE_BLACKLIST: cfgFull.MOVE_BLACKLIST || [], MOVE_RECHARGE: cfgFull.MOVE_RECHARGE || [],
      MOVE_POWER_OVERRIDES: cfgFull.MOVE_POWER_OVERRIDES || {},
      SIGNATURE_POWER: cfgFull.SIGNATURE_POWER || {},
      POWER_IF: cfgFull.POWER_IF || {},
      POWER_HP: cfgFull.POWER_HP || {},
      POWER_HP_MEAN: cfgFull.POWER_HP_MEAN ?? .6,
      ARCEUS_FORM_STAT: cfgFull.ARCEUS_FORM_STAT ?? .01,
      ARCEUS_ALL_STAT: cfgFull.ARCEUS_ALL_STAT ?? .2,
      MULTI_HIT: cfgFull.MULTI_HIT || {}, MULTI_HIT_ODDS: cfgFull.MULTI_HIT_ODDS || [],
      MOVE_LEVELS: cfgFull.MOVE_LEVELS || [], MOVE_FLOOR_FROM: cfgFull.MOVE_FLOOR_FROM ?? 100,
      MOVE_GAP_MAX: cfgFull.MOVE_GAP_MAX ?? 20, MOVE_STEP: cfgFull.MOVE_STEP || [4, 5],
      TIME_EVOLUTIONS: cfgFull.TIME_EVOLUTIONS || {}, TIER_MIN: cfgFull.TIER_MIN || {},
      STATUS_FX: cfgFull.STATUS_FX || { STAT: { burn: ['atk', .75], poison: ['spa', .75], sleep: ['def', .75], freeze: ['spd', .75] }, DOT_TURNS: 5, PARA_TURNS: 3 },
      STALL_ROUNDS: cfgFull.STALL_ROUNDS ?? 8, MAX_ROUNDS: cfgFull.MAX_ROUNDS ?? 200,
      STATUS_MOVE_CHANCE: cfgFull.STATUS_MOVE_CHANCE ?? .3, FULL_PARA_CHANCE: cfgFull.FULL_PARA_CHANCE ?? .25,
      THAW_CHANCE: cfgFull.THAW_CHANCE ?? .2, CONFUSION_SELF_HIT: cfgFull.CONFUSION_SELF_HIT ?? .33,
      WILD_EVOLVED_LEVELS: cfgFull.WILD_EVOLVED_LEVELS ?? 0, BERRY_HEAL: cfgFull.BERRY_HEAL ?? .25,
      NIGHT_SLEEP: cfgFull.NIGHT_SLEEP ?? .35, DOUBLE_CHANCE: cfgFull.DOUBLE_CHANCE ?? .3, TRIPLE: cfgFull.TRIPLE || null,
      TRAINER_LEVEL_BONUS: cfgFull.TRAINER_LEVEL_BONUS || [0, 1], TRAINER_EVOLVED_CHANCE: cfgFull.TRAINER_EVOLVED_CHANCE ?? .75,
      TRAINER_ITEM_EVO_LEVEL: cfgFull.TRAINER_ITEM_EVO_LEVEL ?? 40,
      TYPE_POWER: cfgFull.TYPE_POWER || { strong: 3, weak: -3, immune: -5, exposed: -2, resists: 2 },
      XP_WINS_PER_LEVEL: cfgFull.XP_WINS_PER_LEVEL ?? 15, XP_ACTIVE_BONUS: cfgFull.XP_ACTIVE_BONUS ?? 1.1,
      XP_SCALE: cfgFull.XP_SCALE ?? 3, XP_BASE_REF: cfgFull.XP_BASE_REF ?? 60,
      XP_GROWTH_FROM: cfgFull.XP_GROWTH_FROM ?? 10, XP_GROWTH_EXTRA: cfgFull.XP_GROWTH_EXTRA ?? 1,
      ACC_CURVE: cfgFull.ACC_CURVE || [40, 150, 80],
      TEAM_SIZE: cfgFull.TEAM_SIZE, MAX_LEVEL: cfgFull.MAX_LEVEL, LEAGUE_CAP_MARGIN: cfgFull.LEAGUE_CAP_MARGIN,
      LEAGUE_DONE_CAP: cfgFull.LEAGUE_DONE_CAP, LEVEL_CAP_MARGIN: cfgFull.LEVEL_CAP_MARGIN,
      LEAGUE_BELOW: cfgFull.LEAGUE_TRAINERS?.below || [6, 5, 4, 3],
      BOSS_STATUS: cfgFull.BOSS_STATUS || null, ROAMING: cfgFull.ROAMING || null, TEAM_APART: cfgFull.TEAM_APART || [],
      LEGEND_ZONE: cfgFull.LEGEND_ZONE, ELITE: cfgFull.ELITE, RANK_STAT: cfgFull.UNDERGROUND?.RANK_STAT ?? 1,
      CAPTURE_BONUS: cfgFull.CAPTURE_BONUS, CAPTURE_MAX: cfgFull.CAPTURE_MAX,
      LEGENDARY_CAPTURE_RATE: cfgFull.LEGENDARY_CAPTURE_RATE,
      RAID: cfgFull.RAID || null, RAID_PITY: cfgFull.RAID?.PITY ?? 150, RAID_CATCH: cfgFull.RAID?.CATCH ?? null,
      BUFF_BERRIES: cfgFull.BUFF_BERRIES, OFFLINE_MAX_LEVELS: cfgFull.OFFLINE_MAX_LEVELS,
      MEGA_CHAPTER: cfgFull.MEGA_CHAPTER || { GEM: .03, SHINY: .1, POWER: .6, HP: 4, EVENT: .075, PITY: { FROM: 30, STEP: .005, SHINY_FROM: 10, SHINY_STEP: .01 } },
      MEGA_RAID: cfgFull.MEGA_RAID || { ON: true, PITY: { FROM: 250, STEP: .001 }, REWARDS: { 1: 'gem', 2: 'gem', 3: 'frame', 4: 'gem', 5: 'gem' } },
      WORLDBOSS: cfgFull.WORLDBOSS || WORLDBOSS_FALLBACK,
      TASTES: cfgFull.TASTES || null,
      SHINY_DEX: cfgFull.SHINY_DEX || { ON: true, MAX: .2, STEPS: 10 },
      UNDERGROUND: cfgFull.UNDERGROUND || { RANK_MAX: 5, RANK_STAT: 1.15 },
      STATUS_RESIST: cfgFull.STATUS_RESIST || { STEP: .6, FLOOR: .25, EDGE_LANDS: 6, ON: ['sleep', 'freeze', 'paralysis'] },
      NIGHT_DAMAGE: cfgFull.NIGHT_DAMAGE || { ghost: 1.1, dark: 1.1 },
      WEATHER: cfgFull.WEATHER || null,
      BOSS_ZONE_TOTAL: cfgFull.BOSS_ZONE_TOTAL ?? 1,
      HORDE: cfgFull.HORDE || { REGION: 'kalos', CHANCE: .025, SIZE: 5, LEVELS: [2, 4], HP: .8, RIPOSTE: .5, ONLY: [703] },
      DRAIN: cfgFull.DRAIN || {},
      BLOC_BOSS: cfgFull.BLOC_BOSS || BLOC_BOSS_FALLBACK,
      FRIENDS: cfgFull.FRIENDS || T_FRIENDS_FALLBACK,
      FRIEND_CLOUD: friendCloud,
      WORLD_TRADE: tMarketCfg(cfgFull.WORLD_TRADE),
      ONLINE_TRADE: cfgFull.ONLINE_TRADE || null
    };
    CFG.market = cfg.WORLD_TRADE;
    const data = { species, moves, chart, evo, cfg, statusMoves, statusCaps, legends };
    const learnAll = tBuildLearnAll(data);
    const engine = tMakeEngine(data, chart, learnAll);
    return { data, engine, learnAll, url };
  }

  function tMakeEngine(data, chart, learnAll) {
    const { species, moves, cfg } = data;
    const { movePower, moveAcc } = learnAll;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const REGION_RANGE = { kanto: [1, 151], johto: [152, 251], hoenn: [252, 386], sinnoh: [387, 493], unova: [494, 649], kalos: [650, 721] };
    const ON_STATUS = cfg.STATUS_RESIST?.ON || ['sleep', 'freeze', 'paralysis'];
    const STATUS_IMMUNE = { burn: ['fire'], poison: ['poison', 'steel'], freeze: ['ice'], paralysis: [], sleep: [], confusion: [] };
    const SIGNATURE_STATUS = new Set(['spore', 'sacred-fire', 'nuzzle', 'zap-cannon', 'inferno', 'dynamic-punch']);
    const state = { ctx: null, save: null };
    let rnd = Math.random;
    const seededRng = seed => {
      let s = ((seed >>> 0) % 2147483647) || 1;
      return () => { s = s * 16807 % 2147483647; return s / 2147483647; };
    };
    const formsByBase = new Map();
    for (const sp of Object.values(species)) {
      if (sp && sp.formBase != null && sp.formBase !== sp.id) {
        if (!formsByBase.has(sp.formBase)) formsByBase.set(sp.formBase, []);
        formsByBase.get(sp.formBase).push(sp.id);
      }
    }
    const baseSpeciesId = id => {
      const sp = species[id];
      if (sp?.formBase) return sp.formBase;
      if (id > 721) {
        if (id === 90025 || id === 90225) return 25;
        if (id >= 20100 && id < 20200) return 201;
        const b = Math.floor(id / 100);
        return b > 0 && b <= 721 ? b : id;
      }
      return id;
    };
    const regionOfDexId = id => {
      const n = baseSpeciesId(id);
      for (const [k, range] of Object.entries(REGION_RANGE)) if (n >= range[0] && n <= range[1]) return k;
      return null;
    };
    const isMegaSpecies = id => !!(species[id]?.mega || species[id]?.formBase && /-mega(?:-|$)/.test(species[id]?.slug || ''));
    const isNight = () => {
      const h = new Date().getHours();
      return h >= 20 || h < 8;
    };
    const ctxOf = () => state.ctx || {};
    const setContext = ctx => { state.ctx = ctx || null; };
    let arceusBonusMemo = null;
    const setSave = save => {
      state.save = save || null;
      arceusBonusMemo = null;
    };
    const getSave = () => {
      if (state.save) return state.save;
      try { return typeof readSave === 'function' ? (readSave() || {}) : {}; } catch (e) { return {}; }
    };
    const isArceusId = id => +id === 493 || +(species[id] && species[id].formBase) === 493;
    const arceusFormForType = type => {
      const key = String(type == null ? '' : type).toLowerCase();
      if (!key || key === 'normal') return 493;
      for (const sp of Object.values(species)) {
        if (sp && +sp.formBase === 493 && (sp.plate === key || (Array.isArray(sp.types) && sp.types.includes(key)))) return sp.id;
      }
      return null;
    };
    const arceusBonusValue = () => {
      if (arceusBonusMemo != null) return arceusBonusMemo;
      const seen = new Set();
      for (const m of tAllOwnedMons(getSave())) {
        if (!m || !isArceusId(m.id)) continue;
        if (clamp(Math.floor(+m.rank || 0), 0, 5) >= 5) seen.add(+m.id);
      }
      const total = 18;
      const count = Math.min(total, seen.size);
      arceusBonusMemo = count >= total
        ? +(cfg.ARCEUS_ALL_STAT ?? .2)
        : count * +(cfg.ARCEUS_FORM_STAT ?? .01);
      return arceusBonusMemo;
    };
    const arceusBonus = mon => {
      if (!mon || mon.foe || !isArceusId(mon.id)) return 0;
      return arceusBonusValue();
    };
    const isMine = mon => {
      if (!mon) return false;
      const save = getSave();
      const mons = tAllOwnedMons(save);
      if (mon.uid && mons.some(m => m && m.uid === mon.uid)) return true;
      if (mon.src && mons.some(m => m && m.uid === mon.src)) return true;
      return false;
    };
    const lvl = mon => {
      if (!mon) return 1;
      if (mon.foe) return mon.level;
      const ctx = ctxOf();
      const cap = ctx.levelCap != null ? ctx.levelCap : (ctx.zone && ctx.zone.level != null ? ctx.zone.level : null);
      return cap != null ? Math.min(mon.level, cap) : mon.level;
    };
    const rankOf = mon => clamp(Math.floor(+(mon && mon.rank) || 0), 0, 5);
    const fightRank = mon => {
      const r = rankOf(mon);
      if (!mon || mon.foe) return r;
      const tier = ctxOf().eliteTier || 0;
      if (!tier) return r;
      return r > tier ? tier + (r - tier) * (cfg.ELITE?.OVER ?? .1) : r;
    };
    const shinyDexIds = region => {
      const range = REGION_RANGE[region];
      if (!range) return [];
      const quest = new Set((cfg.ONLINE_TRADE?.QUEST || []).map(Number));
      const out = [];
      for (let id = range[0]; id <= range[1]; id++) {
        const sp = species[id];
        if (!sp || sp.legendary || sp.mythical || quest.has(id)) continue;
        out.push(id);
      }
      return out;
    };
    const regionShinyDex = region => {
      const Q = cfg.SHINY_DEX || {};
      if (!Q.ON) return 0;
      const ids = shinyDexIds(region);
      if (!ids.length) return 0;
      const save = getSave();
      const dex = (save && save.dex) || {};
      let n = 0;
      for (const id of ids) {
        let ok = !!(dex[id] && dex[id].shiny);
        if (!ok) {
          const forms = formsByBase.get(id) || [];
          ok = forms.some(fid => dex[fid] && dex[fid].shiny);
        }
        if (ok) n++;
      }
      const step = Math.min(10, Math.floor(n * 10 / ids.length));
      const per = (Q.MAX ?? .2) / 10;
      return step * per;
    };
    const shinyStat = mon => {
      if (!mon || !mon.shiny) return 0;
      if ((cfg.SHINY_DEX || {}).ON && isMine(mon)) return regionShinyDex(regionOfDexId(mon.id));
      // 游戏规则：sb >= 0 时优先使用 sb/100（如闪光 Boss 的 ELITE.CHROMA.STAT=15），否则回退默认闪光加成。
      if (mon.sb != null && +mon.sb >= 0) return (+mon.sb) / 100;
      return cfg.SHINY_STAT_BONUS ?? .1;
    };
    const Ms = mon => shinyStat(mon);
    const statMultOf = mon => {
      let m = 1;
      if (mon.statMult != null) m *= (+mon.statMult || 1);
      if (mon.rank != null) m *= Math.pow(cfg.UNDERGROUND?.RANK_STAT ?? 1.15, fightRank(mon));
      if (mon.shiny) m *= 1 + Ms(mon);
      return m;
    };
    const tasteMul = (taste, stat) => {
      const T = cfg.TASTES;
      if (!taste || typeof taste !== 'object' || !T || !['atk', 'def', 'spa', 'spd', 'spe'].includes(stat)) return 1;
      const max = T.MAX || 25;
      const b = clamp(Number(taste.up && taste.up[stat]) || 0, 0, max) / max;
      const eff = (T.CAP ?? .2) * ((1 - (T.LIN ?? .4)) * (1 - (1 - b) * (1 - b)) + (T.LIN ?? .4) * b);
      return 1 + eff - (stat === taste.h ? (T.DIS0 ?? .2) : 0);
    };
    let battleCache = null;
    const learnBaseCache = new Map();
    const statsOf = (mon, raw = false) => {
      if (!mon) return null;
      if (!raw && battleCache && typeof mon === 'object') {
        const hit = battleCache.stats.get(mon);
        if (hit) return hit;
      }
      const sp = species[mon.id];
      if (!sp) return null;
      const l = raw ? mon.level : lvl(mon);
      const sm = Math.pow(cfg.UNDERGROUND?.RANK_STAT ?? 1.15, raw ? rankOf(mon) : fightRank(mon));
      const shinyMul = 1 + Ms(mon);
      const extra = +mon.statMult || 1;
      const baseMult = shinyMul * extra * sm * (raw ? 1 : 1 + arceusBonus(mon));
      const out = {};
      out.hp = Math.floor((Math.floor(2 * sp.stats.hp * l / 100) + l + 10) * baseMult);
      for (const k of ['atk', 'def', 'spa', 'spd', 'spe']) {
        out[k] = Math.floor((Math.floor(2 * sp.stats[k] * l / 100) + 5) * baseMult * tasteMul(mon.taste, k));
      }
      if (!raw && battleCache && typeof mon === 'object') battleCache.stats.set(mon, out);
      return out;
    };
    const levelScale = l => Math.min(cfg.HP_LEVEL_MAX ?? 2.5, 1 + (cfg.HP_LEVEL_SCALE ?? 1.5) * l / 100);
    const xt = () => {
      const ctx = ctxOf();
      if (ctx.advZone != null) return ctx.advZone ? 1 : 1.1;
      return ctx.zone && !ctx.zone.mch ? 1 : 1.1;
    };
    const maxHp = mon => {
      if (mon && typeof mon === 'object' && battleCache) {
        const hit = battleCache.hp.get(mon);
        if (hit != null) return hit;
      }
      const st = statsOf(mon);
      if (!st) return 0;
      const v = Math.floor(st.hp * levelScale(lvl(mon)) * xt() * (+mon.hpMult || 1));
      if (mon && typeof mon === 'object' && battleCache) battleCache.hp.set(mon, v);
      return v;
    };
    const curHp = mon => {
      const mx = maxHp(mon);
      return mon.hp == null ? mx : Math.min(mon.hp, mx);
    };
    const weatherMult = type => {
      const ctx = ctxOf();
      let m = 1;
      if (ctx.weatherDamage && ctx.weatherDamage[type] != null) m *= ctx.weatherDamage[type];
      else if (ctx.weather) {
        const w = (cfg.WEATHER && cfg.WEATHER.TYPES && cfg.WEATHER.TYPES[ctx.weather]) || null;
        if (w && w.damage && w.damage[type] != null) m *= w.damage[type];
      }
      if ((ctx.night != null ? ctx.night : isNight())) {
        const nd = cfg.NIGHT_DAMAGE || {};
        if (nd[type] != null) m *= nd[type];
      }
      return m;
    };
    const typeEffRaw = (atkType, defTypes) => (defTypes || []).reduce((m, t) => m * ((chart[atkType] && chart[atkType][t] != null) ? chart[atkType][t] : 1), 1);
    const gs = (atkType, defTypes, raw = false) => {
      const m = typeEffRaw(atkType, defTypes);
      return raw ? m : clamp(m, 0, 4);
    };
    const statusFx = (mon, stat) => {
      if (!mon || !mon.status) return 1;
      const all = cfg.STATUS_FX || {};
      const ent = all.STAT ? all.STAT[mon.status] : all[mon.status];
      if (Array.isArray(ent)) return ent[0] === stat ? ent[1] : 1;
      if (ent && ent.stat === stat) return ent.mult;
      return 1;
    };
    const hpFrac = mon => clamp(curHp(mon) / Math.max(1, maxHp(mon)), 0, 1);
    // 与游戏 _n/en 一致：条件威力与 HP 相关威力按基础威力乘比例返还。
    const powerFactor = (key, att, def) => {
      const th = cfg.POWER_HP?.[key];
      if (th) {
        const base = movePower(key, att);
        if (base <= 0) return 1;
        if (th.low) {
          const p = Math.floor(48 * hpFrac(att));
          const hit = th.low.find(([lim]) => p <= lim);
          return (hit ? hit[1] : th.low[th.low.length - 1][1]) / base;
        }
        return Math.max(1 / base, hpFrac(th.foe ? def : att));
      }
      const cond = cfg.POWER_IF?.[key];
      if (!cond) return 1;
      const on = cond.foe ? cond.foe.includes(def.status)
        : cond.self ? cond.self.includes(att.status)
        : curHp(def) * 2 <= maxHp(def);
      if (!on) return 1;
      return cond.fullAtk ? 2 / statusFx(att, 'atk') : 2;
    };
    const minPower = key => (cfg.MULTI_HIT && cfg.MULTI_HIT[key] === '2-5')
      ? 2 * (moves[key]?.power || 0)
      : movePower(key);
    const hitPowers = key => {
      const o = cfg.MULTI_HIT?.[key];
      if (o == null) return null;
      if (Array.isArray(o)) return [...o];
      const base = moves[key]?.power || 0;
      if (o === '2-5') {
        let n = 2;
        let r = rnd();
        const odds = cfg.MULTI_HIT_ODDS || [0.35, 0.35, 0.15, 0.15];
        for (let i = 0; i < odds.length && (r -= odds[i]) > 0; i++) n = i + 3;
        return Array(n).fill(base);
      }
      return Array(o).fill(base);
    };
    const moveObj = (key, mon, forcePower) => {
      const m = moves[key] || {};
      return {
        key, name: m.name || key, type: m.type || 'normal', cat: m.cat || 'phys',
        power: forcePower != null ? forcePower : movePower(key, mon),
        acc: moveAcc(key, mon)
      };
    };
    const STRUGGLE = () => {
      if (moves.struggle) {
        const s = moveObj('struggle');
        s.typeless = true;
        return s;
      }
      return { key: 'struggle', name: 'Struggle', type: 'normal', cat: 'phys', power: 50, acc: 100, typeless: true };
    };
    const learnset = mon => learnAll.learnAll[mon.id] || [];
    const learnOf = mon => {
      const all = learnset(mon);
      const ban = mon && mon.ban;
      let list = null;
      if (Array.isArray(ban) && ban.length) list = ban;
      else if (ban && typeof ban === 'object') list = Object.keys(ban).filter(k => ban[k]);
      if (!list || !list.length) {
        let cached = learnBaseCache.get(mon.id);
        if (!cached) { cached = all; learnBaseCache.set(mon.id, cached); }
        return cached;
      }
      const filtered = all.filter(([, key]) => !list.includes(key));
      return filtered.some(([lv, key]) => lv <= mon.level && movePower(key, mon) > 0) ? filtered : all;
    };
    const black = key => (cfg.MOVE_BLACKLIST || []).includes(key);
    const defaultMove = (mon) => {
      const sp = species[mon.id];
      if (!sp) return STRUGGLE();
      let bestKey = null, bestVal = -1, last = null;
      for (const [lv, key] of learnOf(mon)) {
        if (lv > mon.level) continue;
        last = key;
        if (black(key)) continue;
        const m = moves[key];
        if (!m) continue;
        const p = movePower(key, mon);
        if (p <= 0) continue;
        const atk = sp.stats[m.cat === 'spec' ? 'spa' : 'atk'];
        const val = p * moveAcc(key, mon) / 100 * (sp.types.includes(m.type) ? 1.5 : 1) * atk;
        if (val > bestVal) { bestVal = val; bestKey = key; }
      }
      if (!bestKey && !last) return STRUGGLE();
      return moveObj(bestKey || last, mon, bestKey ? undefined : 0);
    };
    const bestMoveAgainst = (mon, defTypes) => {
      const sp = species[mon.id];
      if (!sp) return STRUGGLE();
      let best = null, bestVal = -1;
      for (const [lv, key] of learnOf(mon)) {
        if (lv > mon.level || black(key)) continue;
        const m = moves[key];
        if (!m) continue;
        const p = movePower(key, mon);
        if (p <= 0) continue;
        let eff = 1;
        for (const t of (defTypes || [])) eff *= chart[m.type]?.[t] ?? 1;
        const atk = sp.stats[m.cat === 'spec' ? 'spa' : 'atk'];
        const val = p * moveAcc(key, mon) / 100 * (sp.types.includes(m.type) ? 1.5 : 1) * eff * atk;
        if (val > bestVal) { bestVal = val; best = key; }
      }
      return (!best || bestVal <= 0) ? defaultMove(mon) : moveObj(best, mon);
    };
    const bestMove = (mon, defTypes) => bestMoveAgainst(mon, defTypes);
    const capOfStatus = key => {
      const SC = data.statusCaps || { signature: 75, damaging: 30, status: 75 };
      if (SIGNATURE_STATUS.has(key)) return SC.signature;
      return (moves[key]?.power || 0) > 0 ? SC.damaging : SC.status;
    };
    const statusEffectOf = key => {
      const base = data.statusMoves?.[key];
      if (!base) return null;
      const status = base[0] === 'tri' ? ['burn', 'paralysis', 'freeze'][Math.floor(rnd() * 3)] : base[0];
      return { status, chance: Math.min(base[1], capOfStatus(key)) };
    };
    const statusCanGet = (mon, status) => {
      if (status === 'confusion') return !mon.confused;
      if (mon.status) return false;
      if ((status === 'sleep' || status === 'freeze') && mon.lockCd > 0) return false;
      const types = species[mon.id]?.types || [];
      return !(STATUS_IMMUNE[status] || []).some(t => types.includes(t));
    };
    const statusInflict = (mon, status) => {
      if (status === 'confusion') { mon.confused = 2 + Math.floor(rnd() * 4); return; }
      mon.status = status;
      delete mon.lost; delete mon.bit; delete mon.stCap;
      if (status === 'sleep') mon.sleep = 1 + Math.floor(rnd() * 3);
    };
    const statusClear = mon => {
      delete mon.status; delete mon.sleep; delete mon.confused; delete mon.bit; delete mon.lost; delete mon.stCap;
    };
    const Go = mon => {
      delete mon.status; delete mon.sleep; delete mon.lost; delete mon.stCap;
      if (mon.rageMax != null) mon.lockCd = (cfg.BOSS_STATUS?.LOCK_CD ?? 2) + 1;
    };
    const resistStep = n => Math.max(cfg.STATUS_RESIST?.FLOOR ?? .25, Math.pow(cfg.STATUS_RESIST?.STEP ?? .6, n));
    const avgDecay = () => {
      const n = cfg.STATUS_RESIST?.EDGE_LANDS ?? 6;
      let s = 0;
      for (let i = 0; i < n; i++) s += resistStep(i);
      return s / n;
    };
    const statusResist = (target, source, status) => {
      let m = target?.elite ? (cfg.ELITE?.RESIST?.[target.elite] ?? 1) : 1;
      if (ON_STATUS.includes(status)) {
        if (source) m *= resistStep(source.sr?.[target.uid] || 0);
        else m *= avgDecay();
      }
      return m;
    };
    const fadeCap = (status, n) => {
      const arr = cfg.BOSS_STATUS?.FADE?.[status];
      return arr && arr.length ? arr[Math.min(n, arr.length) - 1] : null;
    };
    const statusTick = (source, target, status) => {
      if (!ON_STATUS.includes(status)) return;
      source.sr ||= {};
      const n = source.sr[target.uid] = (source.sr[target.uid] || 0) + 1;
      const cap = fadeCap(status, n);
      if (target.rageMax != null && cap != null) {
        target.stCap = cap;
        if (status === 'sleep') target.sleep = 1 + Math.floor(rnd() * cap);
      }
    };
    const paraTurns = mon => mon.stCap ?? cfg.STATUS_FX?.PARA_TURNS ?? 3;
    const bossTickDiv = mon => mon.elite
      ? (cfg.ELITE?.HURT?.[mon.elite] ?? cfg.BOSS_STATUS?.HURT ?? 60)
      : (cfg.BOSS_STATUS?.HURT ?? 60);
    const Rn = (att, def, mv, eff, crit, roll) => {
      const lvA = lvl(att), lvD = lvl(def);
      const sa = statsOf(att), sd = statsOf(def);
      const phys = mv.cat !== 'spec';
      const atk = phys ? sa.atk * statusFx(att, 'atk') : sa.spa * statusFx(att, 'spa');
      const dfn = phys ? sd.def * statusFx(def, 'def') : sd.spd * statusFx(def, 'spd');
      const types = species[att.id]?.types || [];
      const stab = mv.typeless ? 1 : (types.includes(mv.type) ? 1.5 : 1);
      const wm = mv.typeless ? 1 : weatherMult(mv.type);
      const base = (2 * lvA / 5 + 2) * mv.power * powerFactor(mv.key, att, def) * atk / Math.max(1, dfn) / 50 + 2;
      const gap = Math.pow(cfg.LEVEL_GAP ?? 1.06, lvA - lvD);
      const dmg = base * (stab * wm) * eff * gap * (crit ? (cfg.CRIT_MULT ?? 1.5) : 1) * roll;
      return Math.max(1, Math.floor(dmg));
    };
    const IsHit = c => { c.damage = c.hits.reduce((a, h) => a + h.d, 0); c.crit = c.hits.some(h => h.crit); };
    const vs = (hit, mult) => {
      if (!hit.damage) return hit;
      if (!hit.hits) {
        hit.damage = Math.max(1, Math.round(hit.damage * mult));
        return hit;
      }
      for (const h of hit.hits) h.d = Math.max(1, Math.round(h.d * mult));
      IsHit(hit);
      return hit;
    };
    const gn = (hit, target) => {
      if (!hit.hits || !hit.damage) return hit;
      let hp = curHp(target);
      hit.from = hp;
      let n = 0;
      while (n < hit.hits.length && hp > 0) hp -= hit.hits[n++].d;
      hit.hits.length = n;
      IsHit(hit);
      return hit;
    };
    const _n = (mon, dmg) => {
      let hp = Math.max(0, curHp(mon) - dmg);
      // 精英阿尔宙斯的三阶段：血量到达 1/3、2/3 阶段线时切换形态，切换前不会死亡。
      if (dmg > 0 && mon.trioForms && mon.ph != null && mon.ph < mon.trioForms.length - 1) {
        const mx = maxHp(mon);
        const line = Math.max(1, Math.round(mx * (1 - (mon.ph + 1) / mon.trioForms.length)));
        if (hp <= line) {
          hp = line;
          mon.ph++;
          mon.id = mon.trioForms[mon.ph];
          mon.types = species[mon.id]?.types || mon.types;
          if (battleCache) {
            battleCache.stats.delete(mon);
            battleCache.hp.delete(mon);
          }
        }
      }
      mon.hp = hp;
      if (dmg > 0 && mon.mask) { delete mon.mask; mon.unmasked = true; }
      return mon.hp;
    };
    const missSet = new WeakSet();
    const hs = (actor, target, mv = null, weak = actor) => {
      if (!mv && actor.id === 132 && target.id !== 132) actor = { ...actor, id: target.id };
      const move = mv || Rt(actor, target);
      const res = { move, damage: 0, miss: false, crit: false, eff: 1, nothing: false };
      if (!move || move.power <= 0) { res.nothing = true; return res; }
      if (weak && missSet.has(weak)) missSet.delete(weak);
      else if (rnd() * 100 > move.acc) {
        if (weak) missSet.add(weak);
        res.miss = true;
        return res;
      }
      const defTypes = species[target.id]?.types || [];
      const eff = move.typeless ? 1 : gs(move.type, defTypes);
      res.eff = eff;
      if (eff === 0) return res;
      const critC = cfg.CRIT_CHANCE ?? 1 / 24;
      const roll = () => .85 + rnd() * .15;
      const powers = move.typeless ? null : hitPowers(move.key);
      if (powers) {
        res.hits = powers.map(p => {
          const crit = rnd() < critC;
          return { d: Rn(actor, target, { ...move, power: p }, eff, crit, roll()), crit };
        });
        IsHit(res);
      } else {
        res.crit = rnd() < critC;
        res.damage = Rn(actor, target, move, eff, res.crit, roll());
      }
      return res;
    };
    const Rt = (actor, targetOrTargets) => {
      const targets = Array.isArray(targetOrTargets) ? targetOrTargets.filter(Boolean) : (targetOrTargets ? [targetOrTargets] : []);
      const sp = species[actor.id];
      if (!sp) return STRUGGLE();
      const types = sp.types || [];
      const sa = statsOf(actor);
      const defs = targets.map(t => {
        const st = statsOf(t);
        return {
          types: species[t.id]?.types || [],
          def: st.def * statusFx(t, 'def'),
          spd: st.spd * statusFx(t, 'spd')
        };
      });
      let best = null, bestVal = 0, any = false;
      for (const [lv, key] of learnOf(actor)) {
        if (lv > actor.level || black(key)) continue;
        const m = moves[key];
        if (!m) continue;
        const p = movePower(key, actor);
        if (p <= 0) continue;
        any = true;
        const phys = m.cat === 'phys';
        const atk = phys ? sa.atk * statusFx(actor, 'atk') : sa.spa * statusFx(actor, 'spa');
        const stab = types.includes(m.type) ? 1.5 : 1;
        const wm = weatherMult(m.type);
        const acc = moveAcc(key, actor) / 100 * stab * wm;
        let val = 0;
        for (let di = 0; di < defs.length; di++) {
          const d = defs[di], tgt = targets[di];
          const df = Math.max(1, phys ? d.def : d.spd);
          val += ((2 * lvl(actor) / 5 + 2) * p * powerFactor(key, actor, tgt) * atk / df / 50 + 2) * acc * gs(m.type, d.types);
        }
        if (val > bestVal) { bestVal = val; best = key; }
      }
      if (!best) return any ? STRUGGLE() : bestMoveAgainst(actor, targets[0] ? (species[targets[0].id]?.types || []) : []);
      return moveObj(best, actor);
    };
    const dn = battle => {
      if (battle.kind === 'gym') return (cfg.GYM_DAMAGE ?? 1.3) * (battle.gym?.power || 1) * (battle.power || 1);
      return ((cfg.ENEMY_DAMAGE && cfg.ENEMY_DAMAGE[battle.kind] != null) ? cfg.ENEMY_DAMAGE[battle.kind] : 1) * (battle.power || 1);
    };
    const On = (battle, actor, target, isAlly) => {
      const att = actor.id === 132 && target.id !== 132 ? { ...actor, id: target.id } : actor;
      const hp = curHp(target);
      const defTypes = species[target.id]?.types || [];
      const mult = isAlly ? 1 : dn(battle);
      let best = null;
      for (const [lv, key] of learnOf(att)) {
        if (lv > att.level || black(key)) continue;
        const m = moves[key];
        if (!m) continue;
        const p = movePower(key, att);
        if (p <= 0) continue;
        const eff = gs(m.type, defTypes);
        if (eff === 0) continue;
        const mv = moveObj(key, att);
        const minDmg = Rn(att, target, { ...mv, power: minPower(key) }, eff, false, .85);
        const realMin = isAlly ? minDmg : Math.max(1, Math.round(minDmg * mult));
        if (realMin < hp) continue;
        if (!best || mv.acc > best.acc || (mv.acc === best.acc && p > best.power)) best = mv;
      }
      return best ? { att, mv: best } : null;
    };
    const cr = (actor, target) => {
      const defTypes = species[target.id]?.types || [];
      let out = null;
      for (const [lv, key] of learnOf(actor)) {
        if (lv > actor.level || movePower(key) > 0) continue;
        const st = data.statusMoves?.[key];
        const m = moves[key];
        if (!st || !m) continue;
        if (statusCanGet(target, st[0]) && gs(m.type, defTypes, true) !== 0) {
          out = { key, status: st[0], chance: Math.min(m.acc || st[1], capOfStatus(key)) };
        }
      }
      return out;
    };
    const pickTarget = (actor, targets) => {
      if (!targets.length) return null;
      if (targets.length === 1) return targets[0];
      let best = targets[0], bestVal = -1;
      for (const t of targets) {
        const types = species[t.id]?.types || [];
        const mv = Rt(actor.id === 132 && t.id !== 132 ? { ...actor, id: t.id } : actor, t);
        const val = Math.max(0, mv.power) * (mv.typeless ? 1 : gs(mv.type, types)) / Math.max(1, t.hp) * (.95 + rnd() * .1);
        if (val > bestVal) { bestVal = val; best = t; }
      }
      return best;
    };
    const po = (actor, hit, hpBefore) => {
      const sa = cfg.DRAIN?.[hit.move?.key];
      if (!sa || !hit.damage || curHp(actor) <= 0) return;
      const capped = Math.min(hit.damage, hpBefore);
      if (!capped) return;
      const heal = Math.min(maxHp(actor) - curHp(actor), Math.max(1, Math.ceil(maxHp(actor) * sa)));
      if (heal > 0) actor.hp = curHp(actor) + heal;
    };
    const Ar = (battle, actor, target, isAlly) => {
      const kill = On(battle, actor, target, isAlly);
      const stMove = !kill && cr(actor, target);
      const ghost = actor.id === 132 && target.id !== 132 ? { ...actor, id: target.id } : actor;
      if (stMove && (rnd() < (cfg.STATUS_MOVE_CHANCE ?? .3) || Rt(ghost, target).typeless)) {
        const m = moves[stMove.key] || {};
        const ev = {
          type: 'attack', side: isAlly ? 'ally' : 'enemy', kind: battle.kind,
          uid: actor.uid, target: target.uid,
          move: { key: stMove.key, name: m.name || stMove.key, type: m.type || 'normal', power: 0, acc: stMove.chance },
          damage: 0, miss: false, crit: false, eff: 1, statusMove: true
        };
        const tTypes = species[target.id]?.types || [];
        if (gs(m.type || 'normal', tTypes, true) === 0) ev.eff = 0;
        else if (rnd() * 100 >= stMove.chance * statusResist(target, actor, stMove.status)) ev.miss = true;
        else {
          statusInflict(target, stMove.status);
          statusTick(actor, target, stMove.status);
          ev.inflict = stMove.status;
          battle.calm = 0;
        }
        ev.hp = curHp(target);
        ev.maxHp = maxHp(target);
        return [ev];
      }
      let hit;
      if (kill) hit = hs(kill.att, target, kill.mv, actor);
      else hit = hs(actor, target);
      if (!isAlly) vs(hit, dn(battle));
      if (hit.damage) battle.calm = 0;
      gn(hit, target);
      const hpBefore = curHp(target);
      _n(target, hit.damage);
      po(actor, hit, hpBefore);
      const cureCond = cfg.POWER_IF?.[hit.move?.key];
      if (cureCond?.cure && hit.damage && target.status && cureCond.foe?.includes(target.status) && curHp(target) > 0) {
        const cured = target.status;
        delete target.status; delete target.sleep; delete target.lost; delete target.stCap; delete target.bit;
        hit.cured = cured;
      }
      if (hit.damage && curHp(target) > 0) {
        if (target.status === 'freeze' && hit.move?.type === 'fire') { Go(target); hit.thaw = true; }
        const eff = statusEffectOf(hit.move?.key);
        if (eff && rnd() * 100 < eff.chance * statusResist(target, actor, eff.status) && statusCanGet(target, eff.status)) {
          statusInflict(target, eff.status);
          statusTick(actor, target, eff.status);
          hit.inflict = eff.status;
        }
      }
      return [Object.assign({
        type: 'attack', side: isAlly ? 'ally' : 'enemy', kind: battle.kind,
        uid: actor.uid, target: target.uid, hp: curHp(target), maxHp: maxHp(target)
      }, hit)];
    };
    const Eo = (mon, isAlly, battle) => {
      if (!mon) return { skip: false };
      if ((mon.status === 'sleep' || mon.status === 'freeze') && !isAlly && mon.rageMax != null) {
        const st = mon.status;
        const q = mon.lost || 0;
        const lock = Math.min(cfg.BOSS_STATUS?.LOCK_MAX ?? 2, mon.stCap != null ? mon.stCap : Infinity);
        const stay = q < lock && (st === 'sleep' ? q < (mon.sleep != null ? mon.sleep : Infinity) : rnd() >= (cfg.THAW_CHANCE ?? .2));
        if (stay) { mon.lost = q + 1; return { skip: true }; }
        Go(mon);
      } else if (mon.status === 'sleep') {
        if ((mon.sleep || 0) > 0) { mon.sleep--; return { skip: true }; }
        delete mon.status; delete mon.sleep;
      } else if (mon.status === 'freeze') {
        if (rnd() >= (cfg.THAW_CHANCE ?? .2)) return { skip: true };
        delete mon.status;
      } else if (mon.status === 'paralysis') {
        mon.bit = (mon.bit || 0) + 1;
        if (rnd() < (cfg.FULL_PARA_CHANCE ?? .25)) return { skip: true };
      }
      if (mon.confused) {
        mon.confused--;
        if (mon.confused <= 0) delete mon.confused;
        else if (rnd() < (cfg.CONFUSION_SELF_HIT ?? .33)) {
          const st = statsOf(mon);
          const dmg = Math.max(1, Math.floor((2 * lvl(mon) / 5 + 2) * 40 * st.atk / Math.max(1, st.def) / 50 + 2));
          _n(mon, dmg);
          if (battle) battle.calm = 0;
          return { skip: true, selfHit: true };
        }
      }
      return { skip: false };
    };
    const Ao = (battle, mon, isAlly) => {
      if (!mon) return;
      if (mon.status === 'paralysis') {
        const lim = paraTurns(mon);
        if (!lim || (mon.bit || 0) < lim) return;
        delete mon.status; delete mon.bit; delete mon.stCap;
        return;
      }
      if (mon.status !== 'burn' && mon.status !== 'poison') return;
      const boss = !isAlly && (battle.boss || mon.rageMax != null);
      const div = boss ? bossTickDiv(mon) : 8;
      const tick = Math.max(1, Math.floor(maxHp(mon) / div));
      battle.calm = 0;
      _n(mon, tick);
      const turns = boss ? (cfg.BOSS_STATUS?.DOT_TURNS ?? 4) : (cfg.STATUS_FX?.DOT_TURNS ?? 5);
      mon.bit = (mon.bit || 0) + 1;
      if (turns && mon.bit >= turns && curHp(mon) > 0) {
        delete mon.status; delete mon.bit;
      }
    };
    const wr = (boss, target, forced = null) => {
      const mtypes = species[boss.id]?.types || [];
      const ttypes = target ? (species[target.id]?.types || []) : [];
      if (forced && moves[forced] && !(target && gs(moves[forced].type, ttypes, true) === 0)) {
        return moveObj(forced, boss);
      }
      const sa = target ? Rt(boss, target) : null;
      const keys = [];
      for (const [lv, key] of learnOf(boss)) {
        if (lv > boss.level || black(key)) continue;
        const m = moves[key];
        if (!m || movePower(key, boss) <= 0) continue;
        if (sa && key === sa.key) continue;
        if (gs(m.type, ttypes, true) === 0) continue;
        keys.push(key);
      }
      const off = keys.filter(key => !mtypes.includes(moves[key].type));
      const pool = (off.length ? off : keys).sort((a, b) => movePower(a, boss) - movePower(b, boss));
      if (!pool.length) return sa || STRUGGLE();
      return moveObj(pool[0], boss);
    };
    const rr = (boss, target) => {
      const btypes = species[boss.id]?.types || [];
      const ttypes = species[target.id]?.types || [];
      const keys = [...new Set(learnOf(boss).filter(([lv, key]) => lv <= boss.level && !black(key) && moves[key] && movePower(key, boss) > 0 && btypes.includes(moves[key].type) && gs(moves[key].type, ttypes, true) !== 0).map(([, key]) => key))]
        .sort((a, b) => movePower(a, boss) - movePower(b, boss));
      if (!keys.length) return wr(boss, target);
      return moveObj(keys[(keys.length - 1) >> 1], boss);
    };
    const So = (battle, evs) => {
      const boss = battle.enemies.find(e => e.hp > 0 && e.rageMax != null);
      if (!boss) return;
      if (!evs.some(e => e && e.type === 'attack' && e.target === boss.uid && e.damage > 0)) return;
      if (boss.status === 'sleep' || boss.status === 'freeze') return;
      if (boss.status === 'paralysis' && rnd() < (cfg.BOSS_STATUS?.PARA_BLOCK ?? .2)) return;
      const LZ = cfg.LEGEND_ZONE || {};
      const ct = battle.zoneData || {};
      const allies = battle.allies.filter(a => a.hp > 0);
      if (!allies.length) return;
      // 与游戏一致：RAGE_TEAM 开启时按“当前存活队友数”分摊每次受击的怒气增量（减员越多涨得越快）。
      boss.rage = Math.min(boss.rageMax, (boss.rage || 0) + tLegendRageGain(cfg, allies.length));
      const full = boss.rage >= boss.rageMax;
      const baseMult = (cfg.ENEMY_DAMAGE?.static ?? 1) * (battle.power || 1);
      const strike = (target, mv, mult) => {
        const hit = hs(boss, target, mv);
        if (hit.damage) {
          vs(hit, mult);
          battle.calm = 0;
          gn(hit, target);
          _n(target, hit.damage);
        }
      };
      if (full) {
        boss.rage = 0;
        let burstKey = ct.burst;
        if (boss.trioForms && boss.trioTypes && boss.trioTypes[boss.ph]) {
          const formMove = 'judgment-' + boss.trioTypes[boss.ph];
          if (moves[formMove]) burstKey = formMove;
        }
        for (const t of allies) {
          const ttypes = species[t.id]?.types || [];
          const immune = burstKey && moves[burstKey] ? gs(moves[burstKey].type, ttypes, true) === 0 : false;
          const mv = (burstKey && !immune) ? wr(boss, t, burstKey) : Rt(boss, immune ? t : allies);
          strike(t, mv, baseMult * (LZ.BURST ?? 1));
        }
      } else {
        const t = allies[Math.floor(rnd() * allies.length)];
        const mv = (ct.counter || !battle.zoneId) ? wr(boss, t, ct.counter) : rr(boss, t);
        strike(t, mv, baseMult * (LZ.COUNTER ?? .3));
      }
    };
    const freshMon = (src, isFoe, idx) => {
      const m = { ...src };
      delete m.hp; delete m.status; delete m.sleep; delete m.bit; delete m.confused; delete m.lost; delete m.stCap; delete m.sr;
      m.foe = !!isFoe;
      if (m.uid == null) m.uid = (isFoe ? 'e' : 'a') + idx;
      else m.uid = String(m.uid);
      return m;
    };
    const wbPower = mon => {
      const sp = species[mon && mon.id];
      if (!sp || !sp.stats) return 0;
      const sm = (mon.shiny ? 1 + (cfg.SHINY_STAT_BONUS ?? .1) : 1) * Math.pow(cfg.UNDERGROUND?.RANK_STAT ?? 1.15, rankOf(mon));
      const l = +mon.level || 1;
      const one = k => Math.floor((Math.floor(2 * sp.stats[k] * l / 100) + 5) * sm);
      return Math.max(one('atk'), one('spa'));
    };
    // 阿尔宙斯战斗开始时的形态选择（与游戏 Ws/Aa 同思路：比较对当前敌人的输出与承伤，当前形态有 0.05 偏置）。
    const arceusFaces = mon => {
      const out = [], seen = new Set();
      const add = id => {
        const n = +id;
        if (!isArceusId(n) || seen.has(n)) return;
        seen.add(n); out.push(n);
      };
      if (mon && isArceusId(mon.id)) add(mon.id);
      const save = getSave();
      if (save && Array.isArray(save.mons)) {
        const away = tAwayUids(save);
        for (const m of save.mons) {
          if (!m || tIsBorrowedMon(m) || away.has(m.uid)) continue;
          if (!!m.shiny !== !!mon.shiny) continue;
          add(m.id);
        }
      }
      return out;
    };
    const arceusMoveScore = (att, def) => {
      const sp = species[att.id] || {};
      const stA = statsOf(att), stD = statsOf(def);
      const defTypes = species[def.id]?.types || [];
      let best = 0;
      for (const [lv, key] of learnOf(att)) {
        if (lv > att.level || black(key)) continue;
        const mv = moves[key];
        if (!mv || movePower(key, att) <= 0) continue;
        const eff = gs(mv.type, defTypes, true);
        if (eff === 0) continue;
        const stab = (sp.types || []).includes(mv.type) ? 1.5 : 1;
        const stat = mv.cat === 'spec' ? stA.spa : stA.atk;
        best = Math.max(best, movePower(key, att) * stab * eff * stat);
      }
      return best;
    };
    const arceusFormScore = (mon, id, enemies) => {
      const test = { ...mon, id, types: species[id]?.types || mon.types };
      const myHp = Math.max(1, maxHp(test));
      let score = 0;
      for (const e of enemies) {
        const out = arceusMoveScore(test, e);
        score += Math.log1p(out / Math.max(1, maxHp(e)));
        const inc = arceusMoveScore(e, test);
        score -= 1.5 * Math.log1p(inc / myHp);
      }
      return score;
    };
    const maybeSwitchArceus = (mon, enemies) => {
      if (!mon || !isArceusId(mon.id) || !enemies || !enemies.length) return;
      const ids = arceusFaces(mon);
      if (ids.length < 2) return;
      let best = mon.id, bestScore = arceusFormScore(mon, mon.id, enemies) + .05;
      for (const id of ids) {
        if (id === mon.id) continue;
        const sc = arceusFormScore(mon, id, enemies);
        if (sc > bestScore) { best = id; bestScore = sc; }
      }
      if (best !== mon.id) {
        mon.id = best;
        mon.types = species[best]?.types || mon.types;
        if (battleCache) {
          battleCache.stats.delete(mon);
          battleCache.hp.delete(mon);
        }
      }
    };
    const runOne = (team, setup, seed) => {
      const prevCtx = state.ctx;
      const prevSave = state.save;
      const prevRnd = rnd;
      const prevCache = battleCache;
      battleCache = { stats: new WeakMap(), hp: new WeakMap() };
      if (seed != null) rnd = seededRng(seed);
      const ctx = {
        advZone: setup.advZone,
        levelCap: setup.levelCap != null ? setup.levelCap : null,
        eliteTier: setup.eliteTier || 0,
        weather: setup.weather || null,
        weatherDamage: setup.weatherDamage || null,
        night: setup.night
      };
      setContext(ctx);
      if (setup.save !== undefined) setSave(setup.save);
      const battle = {
        kind: setup.kind || 'static',
        power: setup.power != null ? setup.power : 1,
        zoneId: setup.zoneId != null ? setup.zoneId : null,
        zoneData: setup.zoneData || null,
        boss: !!setup.boss,
        gym: setup.gym || null,
        calm: 0, turn: 0,
        allies: [], enemies: []
      };
      team.forEach((c, i) => {
        const src = c.proj || c.mon || c;
        const a = freshMon(src, false, i);
        a.__mine = true;
        a.level = a.level;
        const mx = maxHp(a);
        a.hp = mx;
        battle.allies.push(a);
      });
      const b = freshMon(setup.bossMon, true, 0);
      b.uid = b.uid != null ? String(b.uid) : 'boss';
      b.shiny = !!setup.bossMon.shiny;
      if (setup.eliteTier) { b.rank = setup.eliteTier; b.elite = setup.eliteTier; }
      if (setup.bossExtra) Object.assign(b, setup.bossExtra);
      if (setup.rageMax != null) { b.rageMax = setup.rageMax; b.rage = 0; }
      b.hpMult = setup.hpMult != null ? setup.hpMult : 1;
      let bossMax = maxHp(b);
      b.hp = bossMax;
      // 精英阿尔宙斯每周三种属性：每场随机顺序，按阶段切换形态。
      const trio = (setup.trioTypes || [])
        .map(t => String(t == null ? '' : t).toLowerCase())
        .filter(t => arceusFormForType(t) != null);
      const trioForms = [];
      for (const t of trio) {
        const id = arceusFormForType(t);
        if (id != null && !trioForms.includes(id)) trioForms.push(id);
      }
      if (trioForms.length === 3) {
        for (let i = trioForms.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [trioForms[i], trioForms[j]] = [trioForms[j], trioForms[i]];
        }
        b.trioForms = trioForms;
        b.trioTypes = trioForms.map(id => {
          const sp = species[id];
          const plate = sp && sp.plate ? sp.plate : (sp && sp.types && sp.types[0]);
          return plate || 'normal';
        });
        b.ph = 0;
        b.id = b.trioForms[0];
        b.types = species[b.id]?.types || b.types;
        battleCache.stats.delete(b);
        battleCache.hp.delete(b);
        bossMax = maxHp(b);
        b.hp = bossMax;
      }
      battle.enemies.push(b);
      for (const a of battle.allies) maybeSwitchArceus(a, battle.enemies);
      const aliveAllies = () => battle.allies.filter(a => a.hp > 0);
      const allyDead = () => aliveAllies().length === 0;
      let guard = 0;
      let result = null;
      try {
        while (!result) {
          if (b.hp <= 0) { result = { win: true, rounds: battle.turn, bossHp: 0, bossMax }; break; }
          if (allyDead()) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
          battle.turn++;
          if (b.lockCd > 0) b.lockCd--;
          battle.calm++;
          if (battle.calm > (cfg.STALL_ROUNDS ?? 8) || battle.turn > (cfg.MAX_ROUNDS ?? 200)) {
            const frac = arr => arr.reduce((s, m) => s + curHp(m), 0) / Math.max(1, arr.reduce((s, m) => s + maxHp(m), 0));
            const af = frac(aliveAllies());
            const ef = frac([b]);
            if (af > ef && !ctx.eliteTier) { result = { win: true, rounds: battle.turn, bossHp: 0, bossMax, stalled: true }; break; }
            if ((battle.kind === 'wild' || battle.kind === 'static') && !ctx.eliteTier) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
            result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, stalled: true };
            break;
          }
          const queue = [];
          for (const a of battle.allies) if (a.hp > 0) queue.push({ mon: a, ally: true });
          for (const e of battle.enemies) if (e.hp > 0) queue.push({ mon: e, ally: false });
          queue.sort((x, y) => {
            const sx = statsOf(x.mon).spe * (x.mon.status === 'paralysis' ? .25 : 1);
            const sy = statsOf(y.mon).spe * (y.mon.status === 'paralysis' ? .25 : 1);
            return sy - sx || rnd() - .5;
          });
          for (const act of queue) {
            if (b.hp <= 0) { result = { win: true, rounds: battle.turn, bossHp: 0, bossMax }; break; }
            if (allyDead()) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
            if (act.mon.hp <= 0) continue;
            const pre = Eo(act.mon, act.ally, battle);
            if (act.mon.hp <= 0) {
              if (!act.ally) { result = { win: true, rounds: battle.turn, bossHp: 0, bossMax }; break; }
              if (allyDead()) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
              continue;
            }
            if (!pre.skip) {
              if (act.ally) {
                const targets = battle.enemies.filter(e => e.hp > 0);
                if (!targets.length) break;
                const target = pickTarget(act.mon, targets);
                const evs = Ar(battle, act.mon, target, true);
                if (target.hp <= 0) { result = { win: true, rounds: battle.turn, bossHp: 0, bossMax }; break; }
                if (b.hp > 0 && (battle.zoneId != null || battle.boss) && act.mon.hp > 0) {
                  So(battle, evs);
                  if (allyDead()) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
                }
              } else {
                const targets = aliveAllies();
                if (!targets.length) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
                const target = targets[Math.floor(rnd() * targets.length)];
                Ar(battle, act.mon, target, false);
                if (allyDead()) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
              }
            }
            if (act.mon.hp > 0) {
              Ao(battle, act.mon, act.ally);
              if (act.mon.hp <= 0) {
                if (!act.ally) { result = { win: true, rounds: battle.turn, bossHp: 0, bossMax }; break; }
                if (allyDead()) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, fled: true }; break; }
              }
            }
          }
          if (result) break;
          if (++guard > 5000) { result = { win: false, rounds: battle.turn, bossHp: b.hp, bossMax, timeout: true }; break; }
        }
      } finally {
        state.ctx = prevCtx;
        state.save = prevSave;
        rnd = prevRnd;
        battleCache = prevCache;
      }
      return result;
    };
    // ===== 地下通道：1v1 连续战（可换人、营地回满、HP/异常状态跨节点保留） =====
    const underDamageEst = (att, def) => {
      const dt = species[def.id]?.types || [];
      const mv = bestMoveAgainst(att, dt);
      if (!mv || !mv.key) return 0;
      const m = moves[mv.key];
      const p = movePower(mv.key, att);
      if (!p) return 0;
      const eff = gs(m.type, dt, true);
      if (eff === 0) return 0;
      const sa = statsOf(att), sd = statsOf(def);
      const cat = m.cat === 'spec' ? 'spa' : 'atk';
      const dc = m.cat === 'spec' ? 'spd' : 'def';
      const l = lvl(att);
      let d = (2 * l / 5 + 2) * p * sa[cat] / Math.max(1, sd[dc]) / 50 + 2;
      d *= (species[att.id]?.types || []).includes(m.type) ? 1.5 : 1;
      d *= Math.min(4, Math.max(0, eff));
      d *= Math.pow(cfg.LEVEL_GAP ?? 1.06, l - lvl(def));
      d *= (moveAcc(mv.key, att) / 100) * .925;
      return Math.max(1, d);
    };
    const underPick = (arr, enemy) => {
      let best = null, bestScore = -Infinity;
      for (const a of arr) {
        if (!a || a.hp <= 0) continue;
        const dmgA = underDamageEst(a, enemy) || 1e-9;
        const dmgE = underDamageEst(enemy, a) || 1e-9;
        const turnsA = Math.max(1, maxHp(enemy)) / dmgA;
        const turnsE = Math.max(1, maxHp(a)) / dmgE;
        const score = Math.log2(Math.max(1e-9, turnsE) / Math.max(1e-9, turnsA));
        if (score > bestScore) { bestScore = score; best = a; }
      }
      return best || arr.find(a => a && a.hp > 0) || null;
    };
    const runUnderNodesGen = function* (team, nodes, opts = {}) {
      const prevCtx = state.ctx, prevSave = state.save, prevRnd = rnd;
      if (opts.seed != null) rnd = seededRng(opts.seed);
      const ctx = { advZone: false, levelCap: cfg.MAX_LEVEL || 100, eliteTier: 0, weather: null, weatherDamage: null, night: false };
      setContext(ctx);
      if (opts.save !== undefined) setSave(opts.save);
      const teamLevel = opts.level != null ? opts.level : (cfg.MAX_LEVEL || 100);
      const autoSwitch = opts.autoSwitch !== false;
      const allies = [];
      const startFloor = Math.max(1, +opts.startFloor || 1);
      let completed = 0;
      let active = null, fights = 0, defect = false;
      let curFloor = startFloor, tick = 0, lastPace = Date.now();
      const pace = function* () {
        if ((++tick & 3) !== 0) return;
        if (opts.shouldStop && opts.shouldStop()) {
          const e = new Error('cancelled');
          e.tUnderCancelled = true;
          throw e;
        }
        const now = Date.now();
        if (now - lastPace >= 12) { lastPace = now; yield { underFloor: curFloor }; }
      };
      const clearStatus = m => {
        delete m.status; delete m.sleep; delete m.bit; delete m.confused; delete m.lost; delete m.stCap; delete m.sr;
      };
      const healAll = () => { for (const a of allies) { clearStatus(a); a.hp = maxHp(a); } };
      const runFight = function* (enemyCfg) {
        fights++;
        const src = { ...(enemyCfg || {}) };
        const enemy = freshMon(src, true, fights);
        enemy.foe = true;
        enemy.uid = 'ue' + fights;
        enemy.__mine = false;
        delete enemy.shiny; delete enemy.taste; delete enemy.rageMax; delete enemy.rage;
        enemy.hpMult = 1;
        const mx = maxHp(enemy);
        enemy.hp = mx;
        let living = allies.filter(a => a.hp > 0);
        if (!living.length) return false;
        if (!active || active.hp <= 0) active = autoSwitch ? underPick(living, enemy) : living[0];
        const battle = { kind: 'trainer', power: 1, zoneId: null, zoneData: null, boss: false, gym: null, calm: 0, turn: 0, allies, enemies: [enemy] };
        for (const a of allies) if (a.hp > 0) maybeSwitchArceus(a, [enemy]);
        let guard = 0;
        while (enemy.hp > 0) {
          living = allies.filter(a => a.hp > 0);
          if (!living.length) return false;
          if (!active || active.hp <= 0) active = autoSwitch ? underPick(living, enemy) : living[0];
          if (++guard > 1500) return false;
          battle.turn++;
          const queue = [{ mon: active, ally: true }, { mon: enemy, ally: false }];
          queue.sort((x, y) => {
            const sx = statsOf(x.mon).spe * (x.mon.status === 'paralysis' ? .25 : 1);
            const sy = statsOf(y.mon).spe * (y.mon.status === 'paralysis' ? .25 : 1);
            return sy - sx || rnd() - .5;
          });
          for (const act of queue) {
            if (enemy.hp <= 0) break;
            if (!active || active.hp <= 0) break;
            if (act.mon.hp <= 0) continue;
            const pre = Eo(act.mon, act.ally, battle);
            if (act.mon.hp <= 0) continue;
            if (!pre.skip) {
              if (act.ally) {
                Ar(battle, act.mon, enemy, true);
              } else if (active.hp > 0) {
                Ar(battle, act.mon, active, false);
              }
            }
            if (act.mon.hp > 0) Ao(battle, act.mon, act.ally);
          }
          yield* pace();
        }
        return true;
      };
      try {
        team.forEach((c, i) => {
          const src = c.proj || c.mon || c;
          const a = freshMon({ ...src, level: teamLevel, foe: false, uid: String(src.uid != null ? src.uid : 'u' + i) }, false, i);
          a.uid = String(src.uid != null ? src.uid : 'u' + i);
          a.__mine = true;
          a.hp = maxHp(a);
          allies.push(a);
        });
        for (const node of nodes || []) {
          if (opts.shouldStop && opts.shouldStop()) {
            const e = new Error('cancelled');
            e.tUnderCancelled = true;
            throw e;
          }
          curFloor = node.floor || curFloor;
          if (node.type === 'heal') { healAll(); if (node.last) completed = node.floor; continue; }
          const g = runFight(node.enemy);
          let rr = g.next();
          while (!rr.done) { if (rr.value) yield rr.value; rr = g.next(); }
          const ok = rr.value;
          if (!ok) { defect = true; break; }
          if (node.last) completed = node.floor;
        }
        if (!defect && nodes && nodes.length && nodes[nodes.length - 1].last) completed = nodes[nodes.length - 1].floor;
      } finally {
        state.ctx = prevCtx;
        state.save = prevSave;
        rnd = prevRnd;
      }
      return { floors: completed, battles: fights, teamSize: allies.length };
    };
    const runUnderNodes = (team, nodes, opts = {}) => {
      const g = runUnderNodesGen(team, nodes, opts);
      let r = g.next();
      while (!r.done) r = g.next();
      return r.value;
    };
    return {
      setContext, setSave, getState: () => state, lvl, rankOf, fightRank, statsOf, maxHp, curHp,
      typeEff: gs, typeEffRaw, gs, movePower, powerFactor, moveAcc, minPower, hitPowers,
      learnOf, learnset: learnset, bestMove, bestMoveAgainst, Rt, hs, statusCanGet, statusEffectOf,
      statusResist, weatherMult, shinyStat, regionShinyDex, runOne, defaultMove, wbPower, runUnderNodes, runUnderNodesGen,
      isArceusId, arceusFormForType, arceusBonus
    };
  }

  /* ---------------- 配队候选与模拟 ---------------- */
  const tNativeRegion = region => region === 'kanto2' ? 'johto' : (region || 'kanto');
  const tIsLegendary = candidate => !!(candidate.species.legendary || candidate.species.mythical);
  const tEventSpeciesKey = (candidate, elite = false) => {
    const sp = candidate.species;
    if (sp.mega) return 'mega';
    if (sp.singleBattleSpecies) {
      // 阿尔宙斯所有形态视为同一只，但异色另算（普通与异色可各上 1 只）。
      if (+sp.singleBattleSpecies === 493) return (candidate.proj.shiny ? 'shiny:' : 'normal:') + 'family:493';
      return 'family:' + sp.singleBattleSpecies;
    }
    return (elite ? 'species:' : candidate.proj.shiny ? 'shiny:' : 'normal:') + sp.id;
  };
  function tIncompatiblePair(a, b, data) {
    return (data.cfg.TEAM_APART || []).some(([id, others]) =>
      (a.mon.id === id && others.includes(b.mon.id)) || (b.mon.id === id && others.includes(a.mon.id)));
  }
  function tCanAddEventMember(team, candidate, tier, data) {
    // 活动选队页规则：普通模式每队最多 1 只好友借出的宝可梦（地下列表另有 tUnderTeamBorrowOk 校验）。
    const isLent = c => !!(c && (c.borrowed || (c.mon && tIsBorrowedMon(c.mon))));
    if (isLent(candidate) && (team || []).some(isLent)) return false;
    // 游戏规则：所有形态都算作同一只阿尔宙斯（异色另算），同异色不能同时上阵，地下/冒险一致。
    if (tIsArceusId(data, candidate.mon && candidate.mon.id) && (team || []).some(m => m && m.mon
      && tIsArceusId(data, m.mon.id) && !!m.mon.shiny === !!candidate.mon.shiny)) return false;
    if (tier && tIsLegendary(candidate) && team.filter(tIsLegendary).length >= (data.cfg.ELITE?.LEGENDS ?? 1)) return false;
    const key = tEventSpeciesKey(candidate, !!tier);
    return team.every(member => member.mon.uid !== candidate.mon.uid
      && tEventSpeciesKey(member, !!tier) !== key && !tIncompatiblePair(member, candidate, data));
  }
  function tCanAddTeamMembers(team, tier, data) {
    if (!Array.isArray(team)) return false;
    const acc = [];
    for (const c of team) {
      if (!c || !c.mon || !c.species || !tCanAddEventMember(acc, c, tier, data)) return false;
      acc.push(c);
    }
    return true;
  }
  function tIsBorrowedMon(m) {
    if (!m) return false;
    return !!(m.lent || String(m.uid == null ? '' : m.uid).startsWith('f:'));
  }
  // 好友借出宝可梦当天占用状态：与游戏 FriendLend 读取同一份存档字段 save.fl。
  // 游戏规则（Europe/Paris 零点重置）：
  // - fl.used[f:<好友uid>:<序号>] 表示这只借出宝可梦今天已被使用（传说战/团体战/地下派遣等任何模式都会写入）；
  // - 同一好友当天被使用 >= 3 只后，该好友其余借出宝可梦也会被游戏锁定（无法再借）。
  // 返回 used(Set)、byFriend(Map<好友uid, 已用数量>)、blocked(uid) 判定函数。
  function tFriendLendUsage(save, nowMs) {
    const fl = (save && save.fl) || {};
    const today = parisDate(nowMs == null ? Date.now() : nowMs);
    const used = new Set();
    const byFriend = new Map();
    if (fl.day === today && fl.used && typeof fl.used === 'object') {
      for (const raw of Object.keys(fl.used)) {
        if (!fl.used[raw]) continue;
        const uid = String(raw);
        used.add(uid);
        const m = uid.match(/^f:(.+):([^:]+)$/);
        if (m) byFriend.set(m[1], (byFriend.get(m[1]) || 0) + 1);
      }
    }
    const friendOf = uid => {
      const m = String(uid == null ? '' : uid).match(/^f:(.+):([^:]+)$/);
      return m ? m[1] : null;
    };
    const blocked = uid => {
      const u = String(uid == null ? '' : uid);
      if (!u.startsWith('f:')) return false;
      if (used.has(u)) return true;
      const fid = friendOf(u);
      return !!(fid != null && (byFriend.get(fid) || 0) >= 3);
    };
    return { today, used, byFriend, friendOf, blocked };
  }
  function tRecallNote(save, uid) {
    if (!save) return '';
    const u = String(uid);
    if ((save.pension?.mons || []).some(p => p?.mon && String(p.mon.uid) === u)) return '寄放屋（需取回）';
    if ((save.under?.slots || []).some(slot => (slot.mons || []).some(m => String(m.uid) === u))) return '地下挖掘（需收回）';
    if ((save.under?.mons || []).some(m => m && String(m.uid) === u)) return '地下挖掘（需收回）';
    return '';
  }
  function tAwayUids(save) {
    const out = new Set();
    // 寄放屋与地下挖掘中的宝可梦可以取回后参战，不再从候选中排除（仅在界面上标注）。
    for (const m of save.mktOut || []) if (m) out.add(m.uid);
    if (save.tradeOut?.mon) out.add(save.tradeOut.mon.uid);
    if (save.tradeIn?.mon) out.add(save.tradeIn.mon.uid);
    if (save.link?.stash?.team) for (const u of save.link.stash.team) out.add(u);
    return out;
  }
  function tCanJoinTeam(save, mon) {
    const link = save.link;
    if (!link) return true;
    const reg = mon.reg || 'kanto';
    return link.side === 'from' ? reg !== link.to : reg === link.to;
  }
  function tAllOwnedMons(save) {
    const out = [], seen = new Set();
    const add = m => {
      if (!m || m.id == null || tIsBorrowedMon(m)) return;
      const k = m.uid != null && m.uid !== '' ? 'u:' + String(m.uid) : null;
      if (k) { if (seen.has(k)) return; seen.add(k); }
      out.push(m);
    };
    for (const m of (save?.mons || [])) add(m);
    for (const p of (save?.pension?.mons || [])) add(p && p.mon);
    for (const slot of (save?.under?.slots || [])) for (const m of (slot?.mons || [])) add(m);
    for (const m of (save?.under?.mons || [])) add(m);
    return out;
  }
  function tCurrentCandidates(save, fullHeal, eventCap, allow, data, eng) {
    const away = tAwayUids(save);
    return tAllOwnedMons(save).filter(m => !away.has(m.uid) && data.species[m.id] && allow(m)).map(original => {
      const mon = { ...original };
      if (fullHeal) { delete mon.status; delete mon.bit; delete mon.sleep; delete mon.sleepLeft; delete mon.confused; }
      // 配队统一按战斗等级上限（100）计算，等级不足的宝可梦标记“需练级”，等阶不变
      const level = eventCap == null ? mon.level : eventCap;
      const actualLevel = mon.level;
      const needTrain = level > actualLevel;
      const sp = data.species[mon.id];
      const proj = { ...mon, level, types: sp.types };
      const hp = eng.maxHp(proj);
      const hpCur = fullHeal ? hp : (mon.hp == null ? hp : clamp(mon.hp, 0, hp));
      return { mon, base: proj, proj, species: sp, hp, hpCur, actualLevel, needTrain, awayNote: fullHeal ? tRecallNote(save, original.uid) : '' };
    });
  }
  function tEventCandidates(save, cap, zoneRegion, data, eng) {
    if (!save) return [];
    const link = save.link;
    const allow = mon => !zoneRegion || !link || (tNativeRegion(zoneRegion) === tNativeRegion(link.to))
      === (tNativeRegion(mon.reg) === tNativeRegion(link.to));
    return tCurrentCandidates({ ...save, link: null }, true, cap, allow, data, eng);
  }
  // 手动配置的模拟宝可梦：按当前难度等级上限生成候选，不依赖存档，不写回游戏。
  function tManualCandidate(spec, data, eng, cap) {
    if (!spec) return null;
    const id = Number(spec.id);
    const sp = data && data.species && data.species[id];
    if (!sp || !spec.uid) return null;
    const maxLevel = (data.cfg && data.cfg.MAX_LEVEL) || 100;
    const level = Math.max(1, Math.min(Number(cap == null ? maxLevel : cap) || maxLevel, maxLevel));
    const mon = { uid: String(spec.uid), id, level, rank: tRankOf(spec), shiny: !!spec.shiny, manual: true };
    const proj = { ...mon, level, types: sp.types };
    const hp = eng && typeof eng.maxHp === 'function' ? eng.maxHp(proj) : 1;
    return { mon, base: proj, proj, species: sp, hp, hpCur: hp, actualLevel: level, needTrain: false, awayNote: '', manual: true };
  }
  function tPruneVirtualTo(T) {
    if (!T || !T.virtual || typeof T.virtual !== 'object') return;
    const keep = new Set((Array.isArray(T.custom) ? T.custom : []).map(String));
    for (const uid of Object.keys(T.virtual)) if (!keep.has(String(uid))) delete T.virtual[uid];
  }
  // 低进化链形态可跳过搜索；超进化不算普通进化，超进化前的最终形态必须保留
  function tIsLowEvo(id, data) {
    const sp = data.species?.[id];
    if (!sp || sp.mega) return false;
    const evo = data.evo?.[id];
    if (Array.isArray(evo)) return evo.some(e => e && e.to && data.species?.[e.to] && !data.species[e.to].mega);
    return false;
  }
  function tFilterSearchCands(cands, data, startUids) {
    const keep = new Set((startUids || []).map(String));
    return (cands || []).filter(c => keep.has(String(c.mon.uid)) || (c.mon && tIsBorrowedMon(c.mon)) || !!(c.manual || (c.mon && c.mon.manual)) || !tIsLowEvo(c.mon.id, data));
  }
  const tLegendLevel = (zone, tier, data) => tier ? data.cfg.MAX_LEVEL : (zone.level ?? data.cfg.MAX_LEVEL);

  const tStatusCap = (key, data) => {
    const sure = key === 'spore' || key === 'sacred-fire' || key === 'nuzzle' || key === 'zap-cannon' || key === 'inferno' || key === 'dynamic-punch';
    const damaging = (data.moves[key]?.power || 0) > 0;
    const caps = data.statusCaps;
    return caps ? (sure ? caps.signature : damaging ? caps.damaging : caps.status)
      : (sure ? 100 : damaging ? 30 : Math.min(data.moves[key]?.acc ?? 100, 70));
  };
  const tEffRaw = (atkType, defTypes, data) => (defTypes || []).reduce((m, t) => m * (data.chart[atkType]?.[t] ?? 1), 1);
  const T_STATUS_IMMUNE = { burn: ['fire'], poison: ['poison', 'steel'], freeze: ['ice'], paralysis: [], sleep: [], confusion: [] };
  const tCanStatus = (def, status) => !(T_STATUS_IMMUNE[status] || []).some(t => (def.types || []).includes(t));

  function tLegendAura(team, data) {
    const cfg = data.cfg;
    const k = cfg.LEGEND_ZONE?.AURA || 0;
    if (!k || !team || !team.length) return 1;
    const maxLevel = cfg.MAX_LEVEL || 100;
    const avg = team.reduce((sum, c) => {
      const p = c.proj || c.mon || c;
      if (p.shiny) return sum + 1;
      const rank = tRankOf(c.mon || p);
      return sum + Math.max(1, Math.min(p.level, maxLevel) / maxLevel * Math.pow(cfg.UNDERGROUND?.RANK_STAT ?? cfg.RANK_STAT ?? 1.15, rank));
    }, 0) / team.length;
    return Math.pow(avg, k);
  }
  function tEliteKnobs(zone, tier, chromaOn, data) {
    const cfg = data.cfg;
    const E = cfg.ELITE || {};
    const foeId = zone.foe ?? zone.boss ?? zone.id;
    const inline = zone.elite?.[foeId]?.[tier] || zone.elite?.[tier]
      || data.legends?.elite?.[foeId]?.[tier] || data.legends?.elite?.[zone.id]?.[tier] || {};
    const adjTable = data.legends?.eliteAdj || {};
    const adj = (adjTable[foeId] || adjTable[zone.id] || adjTable[zone.chromaOf] || [])[tier - 1] || [1, 1];
    const chTable = data.legends?.eliteChroma || {};
    const ch = chromaOn ? (chTable[foeId] || chTable[zone.id] || chTable[zone.chromaOf] || [1, 1]) : [1, 1];
    return {
      hp: inline.hp ?? (E.BASE?.hp ?? 6) * adj[0] * ch[0] * (E.HP?.[tier] ?? 1),
      power: inline.power ?? (E.BASE?.power ?? 1) * adj[1] * ch[1] * (E.POWER?.[tier] ?? 1)
    };
  }
  function tLegendSetup(zone, tier, team, eng, data, save) {
    const cfg = data.cfg;
    const isWeather = !!zone.weatherRaid;
    const isWbCap = !!zone.wbCapture;
    let eliteTier = Math.max(0, Math.round(+tier || 0));
    let chroma = false;
    let mcap = false;
    let realTier = eliteTier;
    if (isWbCap) {
      realTier = Math.max(0, Math.min(6, realTier));
      if (realTier === 6) { realTier = 5; chroma = true; }
    } else if (realTier === 6) { realTier = 5; chroma = true; }
    else if (realTier === 7) { realTier = 1; mcap = true; }
    else if (realTier > 5) realTier = 5;
    const isElite = realTier > 0;
    const zroam = !!(zone.roam || zone.roaming);
    const ownedRoam = zroam && tOwnsRoamLegend(save, zone, data);
    const isRoamWild = zroam && !isElite && !ownedRoam;
    const level = isWeather ? 100 : (isElite ? (cfg.MAX_LEVEL || 100) : (zone.level || cfg.MAX_LEVEL || 100));
    let bossId = zone.foe ?? zone.boss ?? zone.id;
    if (!isWeather && !isElite && Array.isArray(zone.forms) && zone.forms.length) {
      const weekMs = Date.parse((weekKeyOf(Date.now()) || '2026-01-06') + 'T00:00:00Z');
      const wi = Math.floor((isFinite(weekMs) ? weekMs : 0) / 604800000);
      bossId = zone.forms[((wi % zone.forms.length) + zone.forms.length) % zone.forms.length];
    }
    const sp = data.species[bossId] || data.species[zone.id];
    if (!sp) return null;
    const bossMon = { id: bossId, level, shiny: !!zone.shiny || chroma };
    // 游戏会为闪光（chroma）Boss 显式写入 sb=ELITE.CHROMA.STAT*100（当前为 15% 全属性加成）。
    if (chroma && cfg.ELITE?.CHROMA?.STAT != null && +cfg.ELITE.CHROMA.STAT >= 0) bossMon.sb = (+cfg.ELITE.CHROMA.STAT) * 100;
    if (isElite) { bossMon.rank = realTier; bossMon.elite = realTier; }
    const aura = (isElite || zroam) ? 1 : tLegendAura(team, data);
    // 阿尔宙斯精英：优先使用存档记录的每周三属性与 hpx（与游戏 WorldBoss.trioHp 一致）。
    const wbTrioExplicit = isWbCap ? (() => {
      const out = [];
      for (const raw of (Array.isArray(zone.arceusTypes) ? zone.arceusTypes : [])) {
        const key = String(raw == null ? '' : raw).toLowerCase();
        if (key && !out.includes(key) && (data.chart?.[key] != null || key === 'normal')) out.push(key);
      }
      if (out.length < 3) for (const key of tArceusWeeklyTypes(save)) {
        if (key && !out.includes(key) && (data.chart?.[key] != null || key === 'normal')) out.push(key);
      }
      return out.length === 3 ? out.slice(0, 3) : null;
    })() : null;
    let hpPower, powerKnob;
    if (isElite) {
      if (isWbCap) {
        const E = cfg.ELITE || {};
        const adjTable = data.legends?.eliteAdj || {};
        const adj = (adjTable[493] || adjTable[zone.chromaOf] || [])[realTier - 1] || [1, 1];
        const chTable = data.legends?.eliteChroma || {};
        const ch = chroma ? (chTable[493] || chTable[zone.chromaOf] || [1, 1]) : [1, 1];
        const tt = [1.6, 1.41, 1.25, 1.11, 1, 1];
        const pe = [.505, .618, .767, .877, .96, .885];
        if (wbTrioExplicit) {
          // 游戏 ct：Et.wb && trio() 时精英按 hpx[1]/hpx[3]，闪光捕捉（chroma）按 hpx[0]/hpx[2] 与 pe[5]。
          const rawHpx = (save?.wb?.fight?.hpx || save?.wb?.second?.hpx);
          const hpx = Array.isArray(rawHpx) && rawHpx.length >= 4
            ? rawHpx.slice(0, 4).map(v => +v || 0) : [1.28, 1.64, 1.18, 1.27];
          if (chroma) {
            hpPower = (hpx[0] || 1.28) * tt[5];
            powerKnob = (E.BASE?.power ?? 1) * (hpx[2] || 1.18) * pe[5];
          } else {
            hpPower = (hpx[1] || 1.64) * tt[Math.min(4, realTier - 1)];
            powerKnob = (E.BASE?.power ?? 1) * (hpx[3] || 1.27) * pe[Math.min(4, realTier - 1)];
          }
        } else {
          const idx = chroma ? 5 : Math.min(4, realTier - 1);
          hpPower = (E.BASE?.hp ?? 2.7) * adj[0] * (chroma ? ch[0] : 1) * (E.HP?.[realTier] ?? 1) * tt[idx];
          powerKnob = (E.BASE?.power ?? 1) * adj[1] * (chroma ? ch[1] : 1) * (E.POWER?.[realTier] ?? 1) * pe[idx];
        }
      } else {
        const kn = tEliteKnobs(zone, realTier, chroma, data);
        hpPower = kn.hp;
        powerKnob = kn.power;
      }
    } else if (isRoamWild) {
      hpPower = cfg.LEGEND_ZONE?.ROAM_HP ?? 4;
      powerKnob = cfg.LEGEND_ZONE?.ROAM_POWER ?? .6;
    } else {
      const fk = zone.formKnobs?.[zone.id] || null;
      const baseHp = fk?.hp ?? zone.hp ?? cfg.LEGEND_ZONE?.HP ?? 3;
      const basePower = fk?.power ?? zone.power ?? cfg.LEGEND_ZONE?.POWER ?? .5;
      hpPower = baseHp * aura;
      powerKnob = basePower * aura * aura;
    }
    const teamSize = cfg.TEAM_SIZE || 6;
    const slotsFactor = teamSize >= 6 ? 1 + (cfg.ENEMY_HP_PER_ALLY ?? .7) * (teamSize - 1) : 1;
    const hpMult = slotsFactor * hpPower;
    let weather = null;
    if (isWeather) weather = zone.when || null;
    else if (zone.weather !== undefined) weather = zone.weather;
    const weatherType = weather && cfg.WEATHER?.TYPES?.[weather];
    // 与游戏一致：区域自带 weatherDamage 时优先使用（如超级超梦 X/Y 的精神场域、超级蒂安希的沙暴），
    // 否则回退到天气类型表（天气超级团体战等只有天气键、没有区域覆盖的场景）。
    const weatherDamage = zone.weatherDamage || weatherType?.damage || null;
    const zoneData = isWbCap
      ? (data.legends?.wbZone || null)
      : (data.legends?.zones?.find(z => z.id === zone.id)
        || (data.legends?.roamZones || []).find(z => z.id === zone.id)
        || (data.legends?.megaZones || []).find(z => z.id === zone.id) || null);
    // 与游戏夜晚加成规则一致（WEATHER.nightHere）：
    // - 传说区区域自带 night 标记、when==='night' 或 moon（满月/新月）时，该区域战斗始终享受夜晚加成（不论当前本地时间）；
    // - 其他传说区 / 超级团体战 / 天气战 / 世界 Boss 战斗不享受夜晚加成；
    // - 仅未捕获游走传说的野生遭遇按设备本地时间判夜。
    let night = false;
    if (isRoamWild) night = localIsNight(Date.now());
    else if (zoneData && (zoneData.night || zoneData.when === 'night' || zoneData.moon)) night = true;
    const setup = {
      kind: (isWeather || isRoamWild) ? 'wild' : 'static',
      zoneId: (isWeather || isRoamWild) ? null : zone.id,
      zoneData: (isWeather || isRoamWild) ? null : zoneData,
      advZone: !(isWeather || isRoamWild),
      levelCap: level,
      eliteTier: realTier,
      power: powerKnob,
      hpMult,
      boss: true,
      bossMon,
      rageMax: cfg.LEGEND_ZONE?.RAGE ?? 8,
      weather,
      weatherDamage,
      night,
      roamWild: isRoamWild,
      save: save || null
    };
    if (isWbCap) {
      const z493 = data.legends?.wbZone
        || { id: 493, wb: true, arena: 'sinnoh-arceus-sommet', hp: 3.9, power: .48, region: 'sinnoh', dex: [387, 493], zone: 'Salle Originelle', bg: 'mountain', weather: null, level: 100, burst: 'judgment' };
      setup.zoneId = 493;
      setup.zoneData = z493;
      setup.advZone = true;
      setup.rageMax = cfg.LEGEND_ZONE?.RAGE ?? 8;
      setup.levelCap = 100;
      setup.weather = null;
      setup.weatherDamage = null;
      if (isElite) {
        setup.eliteTier = realTier;
        setup.power = powerKnob;
        setup.hpMult = slotsFactor * hpPower;
        setup.trioTypes = wbTrioExplicit;
      } else {
        setup.eliteTier = 0;
        setup.power = (zone.power ?? z493.power ?? .48) * aura * aura;
        setup.hpMult = slotsFactor * (zone.hp ?? z493.hp ?? 3.9) * aura;
      }
    }
    if (isElite) setup.eliteTier = realTier;
    eng.setSave(save || null);
    eng.setContext({ advZone: setup.advZone, levelCap: setup.levelCap, eliteTier: realTier, weather: setup.weather, weatherDamage: setup.weatherDamage, night: setup.night });
    const bossForHp = { ...bossMon, foe: true, hpMult: setup.hpMult, rank: bossMon.rank || 0, elite: realTier, __mine: false };
    const bossMax = eng.maxHp(bossForHp);
    eng.setContext(null);
    const statusRules = cfg.BOSS_STATUS && {
      resist: isElite ? (cfg.ELITE?.RESIST?.[realTier] ?? 1) : 1,
      tick: Math.max(1, Math.floor(bossMax / (isElite ? (cfg.ELITE?.HURT?.[realTier] ?? cfg.BOSS_STATUS.HURT) : (cfg.BOSS_STATUS.HURT ?? 60)))),
      dotTurns: cfg.BOSS_STATUS.DOT_TURNS ?? 4,
      paraTurns: cfg.STATUS_FX?.PARA_TURNS ?? 3,
      block: cfg.BOSS_STATUS.PARA_BLOCK ?? .2,
      setup: cfg.STATUS_MOVE_CHANCE ?? .3
    };
    const boss = {
      zone, mon: bossMon, types: sp.types, level, maxHp: bossMax, hp: bossMax,
      powerKnob: setup.power, hpPower: setup.hpMult, aura, statusRules, data, tier: realTier, inputTier: eliteTier,
      eliteTier: realTier, chroma, mcap, isWeather, isWbCap, isRoamWild, weather, setup
    };
    return boss;
  }
  // 与游戏一致：RAGE_TEAM 开启时，每次受到有效攻击的怒气增量 = TEAM_SIZE / max(1, min(TEAM_SIZE, 存活队友数))；
  // 旧版游戏按开战时固定队伍数计算（满队=+1），当前版本减员后怒气增长加快。
  function tLegendRageGain(cfg, aliveCount) {
    const teamSize = (cfg && cfg.TEAM_SIZE) || 6;
    const lz = (cfg && cfg.LEGEND_ZONE) || {};
    const denom = lz.RAGE_TEAM ? Math.max(1, Math.min(teamSize, +aliveCount || 0)) : teamSize;
    return teamSize / denom;
  }
  function tLegendBoss(zone, tier, team, eng, data, damageCache, save) {
    return tLegendSetup(zone, tier, team, eng, data, save || null);
  }
  function tLegendStatusChance(key, boss, pure = false) {
    const data = boss.data;
    const st = data.statusMoves?.[key];
    if (!st) return 0;
    const chance = Math.min(st[1], (pure ? data.statusCaps?.signature : data.statusCaps?.status) ?? st[1]);
    const resist = boss.statusRules?.resist ?? 1;
    return chance / 100 * resist;
  }
  function tLegendTurnStats(team, boss, eng) {
    return team.map(c => {
      const proj = c.proj || c.mon || c;
      return { c, proj, score: 0 };
    });
  }
  function tExpectedLegendRound(team, rules) { return 1; }
  function tLegendFightOnce(team, boss, eng, stats, random) {
    return eng.runOne(team, boss.setup);
  }
  const tYield = () => new Promise(resolve => setTimeout(resolve, 0));
  function tLegendCaptureProb(zone, tier, setup, data, save) {
    const cfg = data.cfg;
    const sp = data.species[setup.mon?.id] || data.species[setup.bossMon?.id] || data.species[zone.id];
    const buffEntry = save?.buffs?.capture;
    const buff = buffEntry && buffEntry.until > Date.now()
      ? (cfg.BUFF_BERRIES?.[buffEntry.key]?.mult ?? 1) : 1;
    if (setup.isWbCap || zone.wbCapture) {
      if ((+tier || 0) === 6) return cfg.ELITE?.CHROMA?.CATCH ?? 0.01;
      if ((+tier || 0) > 0) return null;
      return cfg.WORLDBOSS?.CATCH ?? WORLDBOSS_FALLBACK.CATCH ?? 0.01;
    }
    if ((+tier || 0) === 7 || (+tier || 0) === 6) {
      const base = cfg.ELITE?.CHROMA?.CATCH ?? 0.01;
      const pity = cfg.MEGA_RAID?.PITY;
      if (!pity) return base;
      const key = (+tier) === 6 ? 'cx' : 'mc';
      const tries = save?.elite?.[zone.id]?.[key]?.tries || 0;
      return Math.min(1, base + Math.max(0, tries - (pity.FROM ?? 250) + 1) * (pity.STEP ?? .001));
    }
    if (tier > 0 || setup.isWeather) return null;
    if (setup.isRoamWild || setup.setup?.roamWild || ((zone.roam || zone.roaming) && setup.setup?.kind === 'wild')) return (cfg.ROAMING?.CATCH ?? 0.04) * buff;
    const rate = sp
      ? ((sp.legendary || sp.mythical) ? (cfg.LEGENDARY_CAPTURE_RATE ?? 3) : (sp.captureRate ?? 45) * (cfg.CAPTURE_BONUS ?? .6)) / 255
      : 0;
    return Math.min((cfg.CAPTURE_MAX ?? .6) * buff, rate * buff);
  }
  function tLegendOdds(zone, tier, team, eng, data, save, runs = 300, seeds = null) {
    const setup = tLegendSetup(zone, tier, team, eng, data, save);
    if (!setup || !team.length) return null;
    let wins = 0, roundsSum = 0;
    const n = Math.max(1, Math.round(runs || 1));
    for (let i = 0; i < n; i++) {
      const r = eng.runOne(team, setup.setup, seeds ? seeds[i % seeds.length] : undefined);
      if (r.win) { wins++; roundsSum += r.rounds; }
    }
    const pShinyCatch = ((+tier || 0) === 5 && (setup.isWbCap || zone.wbCapture))
      ? (data.cfg?.ELITE?.CHROMA?.CATCH ?? 0.01) : null;
    return {
      wins, runs: n, winChance: wins / n,
      rounds: wins ? Math.round(roundsSum / wins * 10) / 10 : 0,
      pCatch: tLegendCaptureProb(zone, tier, setup, data, save),
      pShinyCatch
    };
  }
  async function tLegendOddsAsync(zone, tier, team, eng, data, save, runs = 300, seeds = null) {
    const setup = tLegendSetup(zone, tier, team, eng, data, save);
    if (!setup || !team.length) return null;
    let wins = 0, roundsSum = 0;
    const n = Math.max(1, Math.round(runs || 1));
    for (let i = 0; i < n; i++) {
      if (i && i % 20 === 0) await tYield();
      const r = eng.runOne(team, setup.setup, seeds ? seeds[i % seeds.length] : undefined);
      if (r.win) { wins++; roundsSum += r.rounds; }
    }
    const pShinyCatch = ((+tier || 0) === 5 && (setup.isWbCap || zone.wbCapture))
      ? (data.cfg?.ELITE?.CHROMA?.CATCH ?? 0.01) : null;
    return {
      wins, runs: n, winChance: wins / n,
      rounds: wins ? Math.round(roundsSum / wins * 10) / 10 : 0,
      pCatch: tLegendCaptureProb(zone, tier, setup, data, save),
      pShinyCatch
    };
  }
  function tSimulateLegend(team, boss, eng, profiles) {
    const r = eng.runOne(team, boss.setup);
    return { win: r.win, roundsKill: r.rounds, roundsDie: r.rounds, dealt: boss.hp - r.bossHp, rounds: r.rounds, raw: r };
  }
  function tEvaluateLegendTeam(team, zone, tier, eng, data, preset, damageCache, profiles, save) {
    if (!team || !team.length) return -1;
    const setup = tLegendSetup(zone, tier, team, eng, data, save || null);
    if (!setup) return 0;
    const runs = 10;
    let wins = 0, roundsSum = 0, bossHpSum = 0;
    for (let i = 0; i < runs; i++) {
      const r = eng.runOne(team, setup.setup);
      if (r.win) { wins++; roundsSum += r.rounds; }
      bossHpSum += r.bossMax ? r.bossHp / r.bossMax : 1;
    }
    const wr = wins / runs;
    const rounds = wins ? roundsSum / wins : 0;
    const dealt = 1 - bossHpSum / runs;
    if (!wr) return dealt * 0.8 + (preset === 'defense' ? 0.1 : 0);
    if (preset === 'offense') return 2 + 1 / Math.max(1, rounds);
    if (preset === 'defense') return 2 + Math.min(1, 1 / Math.max(1, rounds));
    return 2 + (200 - rounds) / 200 - (1 - wr) * 2;
  }
  /* ---------------- 推荐搜索（真实引擎 + 配对随机数） ---------------- */
  function tMakeBattleSeeds(tag, n) {
    // 注意：战斗随机数使用 Park-Miller 递推。如果这里再用同一条递推序列生成种子，
    // 第 i 场战斗的随机序列恰好是第 i-1 场整体后移一次，几百场战斗高度相关、批次胜率失真。
    // 因此每个种子按 tag + 序号单独哈希，保证各场对战相互独立。
    const base = String(tag || 'seed'), out = [];
    for (let i = 0; i < n; i++) out.push((tBlocHash(base + '#' + i) % 2147483647) || 1);
    return out;
  }
  function tSearchDriveSync(gen, onProgress) {
    let r, last = 0;
    while (!(r = gen.next()).done) {
      const v = r.value;
      if (v && v.text && onProgress && (v.force || Date.now() - last >= 120)) { onProgress(v); last = Date.now(); }
    }
    return r.value;
  }
  async function tSearchDriveAsync(gen, onProgress) {
    let r, lastYield = Date.now(), lastReport = 0;
    while (!(r = gen.next()).done) {
      const v = r.value, now = Date.now();
      if (v && v.text && onProgress && (v.force || now - lastReport >= 70)) { onProgress(v); lastReport = now; }
      if (now - lastYield >= 12) { await tYield(); lastYield = Date.now(); }
    }
    const v = r.value;
    if (v && v.team && onProgress) onProgress({ pct: 100, text: '完成', force: true });
    return v && v.team ? v.team : v;
  }
  function tStatusSupportInfo(c, bossId, bossTypes, setup0, eng, data) {
    const proj = c.proj || c.mon;
    const target = { id: bossId, types: bossTypes, level: setup0.level || 100, foe: true };
    const cfg = data.cfg || {};
    // 与引擎状态判定保持同一套折扣：精英抗性 × 重复命中衰减
    const eliteResist = setup0.statusRules?.resist ?? 1;
    const srCfg = cfg.STATUS_RESIST || {};
    const resistStep = n => Math.max(srCfg.FLOOR ?? .25, Math.pow(srCfg.STEP ?? .6, n));
    const edgeN = srCfg.EDGE_LANDS ?? 6;
    let decaySum = 0;
    for (let i = 0; i < edgeN; i++) decaySum += resistStep(i);
    const avgDecay = edgeN > 0 ? decaySum / edgeN : 1;
    const onStatus = srCfg.ON || ['sleep', 'freeze', 'paralysis'];
    const statusMul = s => eliteResist * (onStatus.includes(s) ? avgDecay : 1);
    const moveChance = setup0.statusRules?.setup ?? cfg.STATUS_MOVE_CHANCE ?? .3;
    const pure = [], sec = [];
    const seen = new Set();
    for (const [lv, key] of eng.learnOf(proj)) {
      if (lv > proj.level) continue;
      const m = data.moves[key];
      const base = data.statusMoves?.[key];
      if (!m || !base) continue;
      const p = eng.movePower(key, proj);
      if (p > 0) continue; // 输出招附带的次级状态由伤害排序覆盖；这里标出纯状态招
      if (eng.typeEffRaw(m.type, bossTypes) === 0) continue;
      const list = base[0] === 'tri' ? ['burn', 'paralysis', 'freeze'] : [base[0]];
      for (const s of list) {
        if (!eng.statusCanGet(target, s)) continue;
        const id = key + ':' + s;
        if (seen.has(id)) continue;
        seen.add(id);
        const acc = Math.min(m.acc || base[1], data.statusCaps?.signature ?? base[1]) / 100;
        const chance = acc * moveChance * statusMul(s);
        pure.push({ key, status: s, chance });
      }
    }
    // 伤害招的次级状态作为辅助能力的补充标记
    for (const [lv, key] of eng.learnOf(proj)) {
      if (lv > proj.level) continue;
      const m = data.moves[key];
      const base = data.statusMoves?.[key];
      if (!m || !base) continue;
      const p = eng.movePower(key, proj);
      if (p <= 0) continue;
      if (eng.typeEffRaw(m.type, bossTypes) === 0) continue;
      const list = base[0] === 'tri' ? ['burn', 'paralysis', 'freeze'] : [base[0]];
      for (const s of list) {
        if (!eng.statusCanGet(target, s)) continue;
        const id = key + ':' + s;
        if (seen.has(id)) continue;
        seen.add(id);
        const acc = Math.min(100, m.acc ?? 100) / 100;
        const chance = Math.min(base[1], data.statusCaps?.status ?? base[1]) / 100 * acc * statusMul(s);
        sec.push({ key, status: s, chance });
      }
    }
    // 睡眠/冰冻会让 Boss 整回合无法行动（也不涨怒气），实际价值远高于其触发概率本身，静态评分适当提高权重。
    const weight = { sleep: 2.2, freeze: 2.4, paralysis: 1.2, burn: .9, poison: .8, confusion: .7 };
    let support = 0;
    for (const x of pure) support = Math.max(support, (weight[x.status] || .5) * x.chance * 1.6);
    for (const x of sec) support = Math.max(support, (weight[x.status] || .5) * x.chance * .5);
    if (pure.length > 1) support += .12;
    if (sec.length > 1) support += .03;
    return { pure, sec, support };
  }

  function* tBattleSearchGen(opts) {
    const { kind = 'legend', zone, tier = 0, eng, data, save, size = 6, cands, startUids = [], baselineUids = [], onProgress } = opts;
    const t0 = Date.now();
    const budget = Math.max(1500, +opts.budgetMs || 9500);
    const timeUp = ratio => (Date.now() - t0) > budget * (ratio == null ? 1 : ratio);
    const progress = (pct, text, force) => ({ pct: Math.min(99, Math.max(0, Math.round(pct))), text, force: !!force });
    const list = tFilterSearchCands(cands || [], data, startUids);
    if (!list.length) return { team: [] };
    const setup0 = tLegendSetup(zone, tier, list.slice(0, size), eng, data, save);
    if (!setup0) return { team: [] };
    const bossTypes = setup0.types;
    const bossId = setup0.mon.id;
    const tagBase = (kind || 'legend') + ':' + (zone.id ?? 0) + ':' + tier + ':' + bossId;
    const evalTeam = (team, seeds) => {
      const n = seeds.length;
      if (!team.length) return { team, score: 0, wins: 0, n, winRate: 0, rounds: 200, dealt: 0 };
      const setup = tLegendSetup(zone, tier, team, eng, data, save);
      if (!setup) return { team, score: 0, wins: 0, n, winRate: 0, rounds: 200, dealt: 0 };
      let wins = 0, roundSum = 0, remainSum = 0;
      for (let i = 0; i < n; i++) {
        const r = eng.runOne(team, setup.setup, seeds[i]);
        if (r.win) { wins++; roundSum += r.rounds; }
        remainSum += r.bossMax ? r.bossHp / r.bossMax : 1;
      }
      const wr = wins / n, rounds = wins ? roundSum / wins : 200, dealt = 1 - remainSum / n;
      const rb = wins ? (1 - Math.min(200, rounds) / 200) : 0;
      // 小样本筛选阶段把胜率折算成权重更高的分数，避免单场随机波动和残血进度压过真实胜率；大样本以胜率为主
      const score = n >= 10 ? wr * 2 + dealt + rb * .05 : wr * 4 + dealt + rb * .02;
      return { team, score, wins, n, winRate: wr, rounds, dealt };
    };

    // 1) 计算候选静态数据与辅助能力，去重并建立元信息
    const metaByUid = new Map();
    let bossStats = null;
    try {
      bossStats = eng.statsOf({ ...setup0.mon, foe: true, __mine: false, rank: setup0.mon.rank || 0, hpMult: setup0.setup?.hpMult || 1 });
    } catch (e) { bossStats = null; }
    const bst = bossStats || { def: 1, spd: 1 };
    const weatherMul = mv => {
      let m = 1;
      if (setup0.weatherDamage && setup0.weatherDamage[mv.type] != null) m *= setup0.weatherDamage[mv.type];
      const night = setup0.night;
      if (night && data.cfg?.NIGHT_DAMAGE && data.cfg.NIGHT_DAMAGE[mv.type] != null) m *= data.cfg.NIGHT_DAMAGE[mv.type];
      return m;
    };
    for (const c of list) {
      const p = c.proj || c.mon;
      const sp = data.species?.[p.id];
      if (!sp) continue;
      const st = eng.statsOf(p) || {};
      const mv = eng.bestMoveAgainst(p, bossTypes) || { power: 0, type: 'normal', cat: 'phys', acc: 100 };
      let damage = 0;
      if (mv.power > 0) {
        const cat = mv.cat === 'spec' ? 'spa' : 'atk';
        const atk = st[cat] || 0, def = (mv.cat === 'spec' ? bst.spd : bst.def) || 1;
        const lv = Math.min(100, p.level || 100);
        const eff = eng.typeEff(mv.type, bossTypes);
        const stab = (sp.types || []).includes(mv.type) ? 1.5 : 1;
        const base = (2 * lv / 5 + 2) * mv.power * atk / Math.max(1, def) / 50 + 2;
        damage = base * stab * Math.max(0, eff) * (mv.acc ?? 100) / 100 * weatherMul(mv);
      }
      const supp = tStatusSupportInfo(c, bossId, bossTypes, setup0, eng, data);
      const hp = eng.maxHp(p) || 1;
      const spe = st.spe || 0;
      const bulk = hp * ((st.def || 0) + (st.spd || 0) + (st.hp || 0) * 0.01);
      // 抗打能力：按 Boss 对这只宝可梦的最强招式估算能被击中几次（属性免疫/抵抗会显著提高）
      let wall = 1;
      try {
        const bossCalc = { ...setup0.mon, foe: true, __mine: false, rank: setup0.mon.rank || 0, elite: setup0.mon.elite, hpMult: setup0.setup?.hpMult || 1 };
        const bossMv = eng.bestMoveAgainst(bossCalc, sp.types || []);
        if (bossMv && bossMv.power > 0) {
          const cat = bossMv.cat === 'spec' ? 'spa' : 'atk';
          const atk = bst[cat] || 0, def = st[bossMv.cat === 'spec' ? 'spd' : 'def'] || 1;
          const eff = eng.typeEff(bossMv.type, sp.types || []);
          const stab = (setup0.mon.types || []).includes(bossMv.type) ? 1.5 : 1;
          const lvB = Math.min(100, setup0.mon.level || 100);
          const base = (2 * lvB / 5 + 2) * bossMv.power * atk / Math.max(1, def) / 50 + 2;
          const hit = base * stab * Math.max(0, eff) * (bossMv.acc ?? 100) / 100 * weatherMul(bossMv);
          wall = hit > 0 ? Math.min(30, hp / hit) : 30;
        }
      } catch (e) { wall = 1; }
      metaByUid.set(String(c.mon.uid), { c, uid: String(c.mon.uid), damage, spe, bulk, hp, wall, pure: supp.pure, sec: supp.sec, support: supp.support });
    }
    const seenKey = new Set();
    const metaList = [];
    for (const m of [...metaByUid.values()].sort((a, b) => b.damage - a.damage || b.support - a.support || b.bulk - a.bulk)) {
      // 超进化不同形态都保留；精英/普通仍按原规则去重
      const key = m.c.species.mega ? 'mega:' + m.c.mon.id : tEventSpeciesKey(m.c, !!tier);
      if (seenKey.has(key)) continue;
      seenKey.add(key);
      metaList.push(m);
    }
    if (!metaList.length) return { team: [] };
    const byDamage = [...metaList].sort((a, b) => b.damage - a.damage || b.bulk - a.bulk);
    const pureSupport = metaList.filter(m => m.pure.length).sort((a, b) => b.support - a.support || b.damage - a.damage);
    const secSupport = metaList.filter(m => !m.pure.length && m.sec.length).sort((a, b) => b.support - a.support || b.damage - a.damage);
    const bySpeed = [...metaList].sort((a, b) => b.spe - a.spe || b.damage - a.damage);
    const byBulk = [...metaList].sort((a, b) => b.bulk - a.bulk || b.damage - a.damage);
    const byWall = [...metaList].sort((a, b) => b.wall - a.wall || b.damage - a.damage);
    // 会睡眠/冰冻的辅助手按抗打能力排序（例如幽灵+恶的 Spiritomb，属性抗性能让它稳定站场睡觉）；
    // 这类宝可梦伤害/纯辅助分不一定靠前，但实战常是过 Boss 的关键。
    const sleepWall = metaList
      .filter(m => m.pure.some(p => p.status === 'sleep' || p.status === 'freeze'))
      .sort((a, b) => b.wall - a.wall || b.damage - a.damage);
    const isMegaM = m => !!(m.c.species && m.c.species.mega);
    const isLegM = m => !!tIsLegendary(m.c);
    const isBorrowM = m => !!(m.c.borrowed || (m.c.mon && tIsBorrowedMon(m.c.mon)));

    const poolSet = new Set();
    const collectUids = uids => {
      const out = [];
      for (const u of (uids || [])) {
        const m = metaByUid.get(String(u));
        if (!m || out.length >= size) continue;
        if (out.some(x => String(x.c.mon.uid) === String(m.c.mon.uid))) continue;
        if (tCanAddEventMember(out.map(x => x.c), m.c, tier, data)) { out.push(m); poolSet.add(m); }
      }
      return out;
    };
    const startCands = collectUids(startUids);
    const baselineCands = collectUids(baselineUids);
    const canAdd = (team, m) => {
      if (!m || !m.c) return false;
      if (team.some(x => String(x.c.mon.uid) === m.uid)) return false;
      return tCanAddEventMember(team.map(x => x.c), m.c, tier, data);
    };
    const fillByDamage = initial => {
      const team = initial.slice();
      for (const m of byDamage) {
        if (team.length >= size) break;
        if (canAdd(team, m)) team.push(m);
      }
      return team.length === size ? team : null;
    };
    const uidKey = team => team.map(m => m.uid).join(',');
    const startMap = new Map();
    const addStart = (team, tag) => {
      if (!team || team.length !== size) return;
      const chk = [];
      for (const m of team) {
        if (!canAdd(chk, m)) return;
        chk.push(m);
      }
      const k = uidKey(chk);
      if (!startMap.has(k)) startMap.set(k, chk);
    };
    // 起点：静态输出最高、辅助、速度、耐久、传说、当前/自定义阵容
    addStart(fillByDamage([]), 'static');
    {
      const s = [];
      const m = pureSupport.find(x => canAdd(s, x));
      if (m) s.push(m);
      if (s.length) addStart(fillByDamage(s), 'support');
    }
    if (bySpeed.length) addStart(fillByDamage([bySpeed[0]]), 'speed');
    if (byBulk.length) addStart(fillByDamage([byBulk[0]]), 'bulk');
    if (byWall.length) addStart(fillByDamage([byWall[0]]), 'wall');
    if (!tier) {
      const leg = byDamage.find(x => isLegM(x) && !isMegaM(x));
      if (leg) addStart(fillByDamage([leg]), 'legend');
    }
    if (startCands.length) {
      const cs = fillByDamage(startCands);
      if (cs) addStart(cs, 'custom');
    }
    if (baselineCands.length === size) addStart(baselineCands, 'baseline');
    const starts = [...startMap.values()];
    if (!starts.length) return { team: [] };
    yield progress(2, '评估初始阵容…', true);
    const startSeeds = tMakeBattleSeeds(tagBase + ':start', 12);
    const tStartMs = Date.now();
    const startScored = starts.map(s => ({ team: s, res: evalTeam(s.map(m => m.c), startSeeds) }));
    const msPB = Math.max(0.15, (Date.now() - tStartMs) / Math.max(1, starts.length * startSeeds.length));
    startScored.sort((a, b) => b.res.score - a.res.score);
    const bestStart = startScored[0].team;

    // 2) 候选池：按角色（伤害/超进化/传说/辅助/速度/耐久/借出）交替取，避免大池被纯伤害候选占满，
    //    再按实测单场耗时和剩余预算裁剪，保证有限预算内能完成多轮筛选与验证。
    const borrowRanked = [...metaList].filter(isBorrowM).sort((a, b) => (b.damage + b.support * 20) - (a.damage + a.support * 20));
    const roleLists = [
      byWall.slice(0, 10),
      sleepWall.slice(0, 4),
      byDamage.filter(isMegaM).slice(0, 4),
      byDamage.filter(m => !isMegaM(m) && (tier ? !isLegM(m) : true)).slice(0, 6),
      pureSupport.slice(0, 3),
      tier ? byDamage.filter(m => isLegM(m) && !isMegaM(m)).slice(0, 3) : [],
      secSupport.slice(0, 2),
      bySpeed.slice(0, 2),
      byBulk.slice(0, 2),
      borrowRanked.slice(0, 3)
    ];
    const poolOrder = [];
    const poolSeen = new Set();
    const pushPool = m => { if (m && !poolSeen.has(m)) { poolSeen.add(m); poolOrder.push(m); } };
    for (const m of [...startCands, ...baselineCands]) pushPool(m);
    for (const list of roleLists) for (const m of list) pushPool(m);
    const smallPool = metaList.length <= 24;
    const slow = msPB > 5;
    const S = smallPool ? 2 : (slow ? 4 : 6);
    const V = smallPool ? 16 : (slow ? 16 : 32);
    const K = smallPool ? 4 : 2;
    const optBudget = Math.max(400, budget * 0.78 - (Date.now() - t0));
    const maxPool = smallPool ? poolOrder.length
      : Math.max(20, Math.min(poolOrder.length, Math.min(34, Math.floor(optBudget * 0.5 / Math.max(0.05, msPB * S * size * 1.4)))));
    const searchPool = poolOrder.slice(0, maxPool);
    for (const m of [...startCands, ...baselineCands]) if (searchPool.indexOf(m) < 0) searchPool.push(m);

    const pathStarts = [];
    const addPath = t => { if (t && t.length === size && !pathStarts.some(x => uidKey(x) === uidKey(t))) pathStarts.push(t); };
    addPath(bestStart);
    for (const sc of startScored) { if (pathStarts.length >= 2) break; addPath(sc.team); }
    if (baselineCands.length === size) addPath(baselineCands);
    const works = pathStarts.map(t => ({ team: t.slice() }));
    const lastSnap = new Map();

    // 3) 全局坐标下降：小样本筛选 → 独立样本复核 → 二次确认
    const deadline = 0.78;
    let lastPct = 2;
    const report = (pct, text, force) => {
      pct = Math.max(lastPct, Math.min(95, pct));
      lastPct = pct;
      return progress(pct, text, force);
    };
    for (let wi = 0; wi < works.length; wi++) {
      const state = works[wi];
      for (let pi = 0; pi < 4; pi++) {
        if (timeUp(deadline)) break;
        if (pi > 0) lastSnap.set(wi, state.team.slice());
        let work = state.team;
        let changedAny = false;
        for (let slot = 0; slot < work.length; slot++) {
          if (timeUp(deadline)) break;
          const others = work.filter((_, i) => i !== slot);
          const sSeeds = tMakeBattleSeeds(tagBase + ':p' + pi + ':s:' + slot, S);
          const curS = evalTeam(work.map(x => x.c), sSeeds);
          const top = [];
          let nChecked = 0;
          for (const m of searchPool) {
            if (!canAdd(others, m)) continue;
            if (work.some(x => x.uid === m.uid)) continue;
            if (timeUp(deadline)) break;
            const trial = others.slice();
            trial.splice(slot, 0, m);
            const res = evalTeam(trial.map(x => x.c), sSeeds);
            res.team = trial;
            if (res.score > curS.score + 1e-9) {
              if (top.length < K || res.score > top[top.length - 1].score) {
                top.push(res);
                top.sort((a, b) => b.score - a.score);
                if (top.length > K) top.pop();
              }
            }
            nChecked++;
            if (!(nChecked % 16)) yield report(3 + 76 * ((Date.now() - t0) / budget), '全局换人优化 第' + (pi + 1) + '轮 ' + (slot + 1) + '/' + work.length, false);
          }
          if (!top.length) continue;
          const vSeeds = tMakeBattleSeeds(tagBase + ':p' + pi + ':v1:' + slot, V);
          const curV = evalTeam(work.map(x => x.c), vSeeds);
          let bestCand = null, bestRes = null;
          for (const t of top) {
            if (timeUp(deadline)) break;
            const res = evalTeam(t.team.map(x => x.c), vSeeds);
            if (res.score > curV.score + 1e-9 && (!bestRes || res.score > bestRes.score)) { bestRes = res; bestCand = t.team; }
          }
          if (bestCand) {
            const cSeeds = tMakeBattleSeeds(tagBase + ':p' + pi + ':v2:' + slot, V);
            const a = evalTeam(work.map(x => x.c), cSeeds);
            const b = evalTeam(bestCand.map(x => x.c), cSeeds);
            if (b.score > a.score + 1e-9) { work = bestCand.slice(); changedAny = true; }
          }
          yield report(3 + 76 * ((Date.now() - t0) / budget), '全局换人优化 第' + (pi + 1) + '轮 ' + (slot + 1) + '/' + work.length, false);
        }
        state.team = work;
        if (!changedAny) break;
      }
    }

    // 4) 超进化占位专项检查：一队只能有一只超进化，逐槽小样本筛选容易被噪声挡住，用独立种子专门比较各超进化候选
    for (let wi = 0; wi < works.length; wi++) {
      if (timeUp(0.84)) break;
      const state = works[wi];
      const work = state.team;
      const megaIdx = work.findIndex(m => isMegaM(m));
      const megaCands = searchPool.filter(m => isMegaM(m) && !work.some(x => x.uid === m.uid));
      if (megaIdx >= 0 && megaCands.length) {
        const others = work.filter((_, i) => i !== megaIdx);
        const xSeeds = tMakeBattleSeeds(tagBase + ':xm1:' + wi, Math.max(12, V));
        const curX = evalTeam(work.map(x => x.c), xSeeds);
        let bestX = null, bestXR = null;
        for (const m of megaCands) {
          if (timeUp(0.88)) break;
          if (!canAdd(others, m)) continue;
          const trial = others.slice();
          trial.splice(megaIdx, 0, m);
          const res = evalTeam(trial.map(x => x.c), xSeeds);
          if (res.score > curX.score + 1e-9 && (!bestXR || res.score > bestXR.score)) { bestX = trial; bestXR = res; }
        }
        if (bestX) {
          const cSeeds = tMakeBattleSeeds(tagBase + ':xm2:' + wi, Math.max(12, V));
          const a = evalTeam(work.map(x => x.c), cSeeds);
          const b = evalTeam(bestX.map(x => x.c), cSeeds);
          if (b.score > a.score + 1e-9) state.team = bestX.slice();
        }
        yield report(88, '超进化占位检查…', false);
      }
    }

    // 5) 最终用同一批独立大样本复核；时间紧张时按剩余预算收敛种子数
    const finalists = [];
    const addFinal = team => {
      if (!team || team.length !== size || !team.every(m => m && m.c)) return;
      const k = uidKey(team);
      if (!finalists.some(f => uidKey(f) === k)) finalists.push(team.slice());
    };
    for (const st of works) addFinal(st.team);
    addFinal(bestStart);
    addFinal(starts[0]);
    if (startCands.length === size) addFinal(startCands);
    if (baselineCands.length === size) addFinal(baselineCands);
    for (const t of lastSnap.values()) addFinal(t);
    const remainMs = Math.max(0, budget * 0.97 - (Date.now() - t0));
    const fSeedsN = Math.max(24, Math.min(100, Math.floor(remainMs / (msPB * 1.25 * Math.max(1, finalists.length)))));
    const sFinal = tMakeBattleSeeds(tagBase + ':final', fSeedsN);
    let bestTeam = works[0].team, bestAdj = -Infinity;
    const baseKey = baselineCands.length === size ? uidKey(baselineCands) : '';
    const startKey = startCands.length === size ? uidKey(startCands) : '';
    for (const t of finalists) {
      const res = evalTeam(t.map(m => m.c), sFinal);
      const key = uidKey(t);
      // 基准/当前阵容带小幅保护分，避免被小样本噪声下的“略好”解替换
      const adj = res.score + ((key && (key === baseKey || key === startKey)) ? 0.03 : 0);
      if (adj > bestAdj) { bestAdj = adj; bestTeam = t; }
    }
    yield progress(99, '整理结果…', true);
    return { team: bestTeam.map(m => m.c) };
  }
  function tSearchLegendTeam(cands, zone, tier, eng, data, preset = 'balanced', size = 6, save = null, opts = null) {
    const o = opts || {};
    const gen = tBattleSearchGen({
      kind: 'legend', zone, tier, eng, data, save, size, cands,
      startUids: o.startUids || [], baselineUids: o.baselineUids || [], budgetMs: o.budgetMs, onProgress: o.onProgress
    });
    const result = tSearchDriveSync(gen, o.onProgress);
    return result && result.team ? result.team : (Array.isArray(result) ? result : []);
  }
  async function tSearchLegendTeamAsync(cands, zone, tier, eng, data, preset = 'balanced', size = 6, save = null, opts = null) {
    const o = opts || {};
    const gen = tBattleSearchGen({
      kind: 'legend', zone, tier, eng, data, save, size, cands,
      startUids: o.startUids || [], baselineUids: o.baselineUids || [], budgetMs: o.budgetMs, onProgress: o.onProgress
    });
    const result = await tSearchDriveAsync(gen, o.onProgress);
    return result && result.team ? result.team : (Array.isArray(result) ? result : []);
  }


  /* ---------------- 其他战斗模式：世界Boss / 传说超级团体战 / 天气超级团体战 ---------------- */
  function tWbZone() { return { id: 493, wb: true, historyKey: 'wb', level: 100, region: null }; }
  function tMegaZone(data, id) {
    const list = data?.legends?.megaZones || [];
    return list.find(z => z.id === +id) || null;
  }
  function tWeatherRaids() { return STONE_RAIDS.filter(r => r.when); }
  function tWeatherZoneByKey(key) {
    const r = STONE_RAIDS.find(x => x.key === key);
    if (!r) return null;
    return {
      id: r.mega, mega: true, weatherRaid: true, weatherKey: r.key, key: r.key, name: r.mon, baseName: r.mon,
      reg: r.reg, region: r.reg, chapter: r.chapter, chapterZh: r.chapterZh, at: r.at, atZh: r.atZh,
      when: r.when, level: 100, power: r.power, hp: r.hp, historyKey: 'mch:' + r.key
    };
  }
  function tWeatherZone(data, key) { return tWeatherZoneByKey(key); }
  function tWeatherActiveAt(key, nowMs, data) {
    const evt = data?.cfg?.MEGA_CHAPTER?.EVENT ?? .075;
    const slot = Math.floor((nowMs == null ? Date.now() : nowMs) / 3600000);
    let n = 0;
    while (n < 48 && chance('mraid:' + key, slot - n) < evt) n++;
    return n > 0 && n % 2 === 1;
  }

  function parisDayStart(ms) {
    const target = parisDate(ms);
    let a = Date.parse(target + 'T00:00:00Z') - 14 * 3600000;
    let b = Date.parse(target + 'T00:00:00Z') + 14 * 3600000;
    while (b - a > 1000) {
      const mid = Math.floor((a + b) / 2);
      if (parisDate(mid) < target) a = mid + 1; else b = mid;
    }
    return b;
  }
  // 世界 Boss 每周五 18:00(巴黎) 开启，持续 3 天可攻击 + 24h 捕获期
  function tWorldBossState(ms) {
    ms = ms == null ? Date.now() : ms;
    const W = WORLDBOSS_FALLBACK;
    const target = parisDate(ms);
    const dow = parisWeekday(ms);
    const back = (dow - 5 + 7) % 7;
    const fridayDate = new Date(Date.parse(target + 'T12:00:00Z') - back * 86400000).toISOString().slice(0, 10);
    let start = parisDayStart(Date.parse(fridayDate + 'T12:00:00Z')) + 18 * 3600000;
    if (start > ms) {
      const prev = new Date(Date.parse(fridayDate + 'T12:00:00Z') - 7 * 86400000).toISOString().slice(0, 10);
      start = parisDayStart(Date.parse(prev + 'T12:00:00Z')) + 18 * 3600000;
    }
    const shieldEnd = start + W.SHIELD_DAYS * 86400000;
    const captureEnd = shieldEnd + W.CAPTURE_H * 3600000;
    if (ms < shieldEnd) return { phase: 'shield', day: Math.min(W.SHIELD_DAYS - 1, Math.floor((ms - start) / 86400000)), start, shieldEnd, captureEnd, weekKey: fridayDate, next: start + 7 * 86400000 };
    if (ms < captureEnd) return { phase: 'capture', day: W.SHIELD_DAYS, start, shieldEnd, captureEnd, weekKey: fridayDate, next: start + 7 * 86400000 };
    return { phase: 'calm', day: null, start, shieldEnd, captureEnd, weekKey: fridayDate, next: start + 7 * 86400000 };
  }
  function tWbRestingUids(save, nowMs) {
    const wb = save && save.wb;
    if (!wb || !wb.used) return new Set();
    const st = tWorldBossState(nowMs);
    if (st.phase !== 'shield' || (wb.day != null && wb.day !== st.day)) return new Set();
    return new Set(Object.keys(wb.used).map(String));
  }
  function tWbPower(c, eng) {
    const mon = (c && (c.mon || c.proj)) || c;
    if (!mon) return 0;
    if (eng && typeof eng.wbPower === 'function') return eng.wbPower(mon);
    const st = eng && eng.statsOf(mon);
    return st ? Math.max(st.atk, st.spa) : 0;
  }
  function tWbDuration(sumPower, data) {
    const W = data?.cfg?.WORLDBOSS || WORLDBOSS_FALLBACK;
    if (!sumPower) return 0;
    return Math.min(W.MAX_S, Math.max(W.MIN_S, W.RUN_S * Math.pow(sumPower / W.REF, W.RUN_EXP)));
  }
  function tWbPlan(team, data, eng, boost = 1, rand = 1) {
    const W = data?.cfg?.WORLDBOSS || WORLDBOSS_FALLBACK;
    const sum = team.reduce((s, c) => s + tWbPower(c, eng), 0);
    const dur = tWbDuration(sum, data);
    const spread = 1 + W.SPREAD * (2 * rand - 1);
    const rows = team.map(c => {
      const p = tWbPower(c, eng);
      return { uid: c.mon.uid, id: c.mon.id, power: p, dmg: Math.round(p * W.DPS * dur * spread * boost) };
    });
    return { kind: 'wb', boost, dur, dmg: rows.reduce((s, r) => s + r.dmg, 0), rows, maxRuns: W.PER_DAY, bars: W.BARS };
  }
  function tSearchWbTeam(cands, data, eng, size = 6) {
    const ranked = tFilterSearchCands(cands, data).sort((a, b) => tWbPower(b, eng) - tWbPower(a, eng) || b.proj.level - a.proj.level);
    const chosen = [];
    for (const c of ranked) {
      if (chosen.length >= size) break;
      if (tCanAddEventMember(chosen, c, 0, data)) chosen.push(c);
    }
    return chosen;
  }
  function tWbCandidates(save, data, eng, nowMs) {
    if (!save) return [];
    const rest = tWbRestingUids(save, nowMs);
    return tEventCandidates(save, data.cfg.MAX_LEVEL || 100, null, data, eng).filter(c => !rest.has(String(c.mon.uid)));
  }

  /* ---------------- 阿尔宙斯捕捉战 ---------------- */
  function tIsArceusId(data, id) {
    if (+id === 493) return true;
    const sp = data?.species?.[id];
    return !!(sp && +sp.formBase === 493);
  }
  function tArceusWeeklyTypes(save) {
    const wb = save && save.wb;
    if (!wb || typeof wb !== 'object') return [];
    for (const cand of [wb.fight && wb.fight.types, wb.second && wb.second.types]) {
      if (!Array.isArray(cand)) continue;
      const out = [];
      for (const t of cand) {
        const key = String(t == null ? '' : t).toLowerCase();
        if (key && !out.includes(key)) out.push(key);
      }
      if (out.length) return out.slice(0, 3);
    }
    return [];
  }
  function tWbCaptureZone(tier = 0, types = null, data = null) {
    const fallback = { id: 493, wb: true, arena: 'sinnoh-arceus-sommet', hp: 3.9, power: .48, region: 'sinnoh', dex: [387, 493], zone: 'Salle Originelle', bg: 'mountain', weather: null, level: 100, burst: 'judgment' };
    const z = (data && data.legends && data.legends.wbZone) || fallback;
    const t = Math.max(0, Math.min(6, Math.round(+tier || 0)));
    const valid = new Set(Object.keys((data && data.chart) || {}));
    const list = [];
    for (const raw of (Array.isArray(types) ? types : [])) {
      const key = String(raw == null ? '' : raw).toLowerCase();
      if (!key || (valid.size && !valid.has(key)) || list.includes(key)) continue;
      list.push(key);
      if (list.length >= 3) break;
    }
    return { ...fallback, ...z, wb: true, wbCapture: true, wbCaptureTier: t, arceusTypes: list, historyKey: 'zone:493', level: 100 };
  }

  /* ---------------- 宝可方块首领 ---------------- */
  function tBlocHash(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function tBlocRng(seed) {
    let d = (seed >>> 0) % 2147483647 || 1;
    return function () { d = d * 16807 % 2147483647; return d / 2147483647; };
  }
  function tBlocConfig(data) {
    return (data && data.cfg && data.cfg.BLOC_BOSS) || BLOC_BOSS_FALLBACK;
  }
  function tBlocSteps(data, taste) {
    const B = tBlocConfig(data);
    const multiTaste = (B.MULTI && B.MULTI.TASTE) || 'all';
    return taste === multiTaste ? ((B.MULTI && B.MULTI.STEPS) || []) : (B.STEPS || []);
  }
  function tBlocStepName(data, taste, idx) {
    const steps = tBlocSteps(data, taste);
    const st = steps[idx] || {};
    return '第' + (idx + 1) + '阶段' + (st.lv ? ' Lv.' + st.lv : '');
  }
  function tBlocToday(nowMs, data) {
    nowMs = nowMs == null ? Date.now() : nowMs;
    const B = tBlocConfig(data);
    const day = parisDate(nowMs);
    const keys = BLOC_TASTE_KEYS;
    const multiTaste = (B.MULTI && B.MULTI.TASTE) || 'all';
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem('pokecatch.dayfile') || 'null'); } catch (e) {}
    const b = raw && raw.bloc;
    if (b && b.day === day && (B.BOSSES || []).includes(+b.boss) && (keys.includes(b.taste) || b.taste === multiTaste)) {
      return { day, boss: +b.boss, taste: b.taste, source: 'dayfile' };
    }
    let local = false;
    try { local = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); } catch (e) {}
    if (local) {
      const rng = tBlocRng(tBlocHash('bloc|' + day));
      const dow = new Date(day + 'T12:00:00Z').getUTCDay();
      const boss = B.BOSSES[Math.floor(rng() * B.BOSSES.length)];
      const taste = (dow === 0 || dow === 6) ? multiTaste : keys[Math.floor(rng() * keys.length)];
      return { day, boss, taste, source: 'local' };
    }
    return null;
  }
  function tBlocZone(info) {
    if (!info) return { id: 0, bloc: true, historyKey: 'bloc', level: 100, region: null };
    return { id: info.boss, bloc: true, historyKey: 'bloc', level: 100, region: null, bossId: info.boss, taste: info.taste, day: info.day };
  }
  function tBlocRawEff(data, atkType, defTypes) {
    let m = 1;
    for (const t of defTypes || []) m *= (data.chart[atkType] && data.chart[atkType][t] != null) ? data.chart[atkType][t] : 1;
    return m;
  }
  function tBlocBaseDmg(level, power, atk, def) {
    return Math.floor(Math.floor(Math.floor(2 * level / 5 + 2) * power * atk / Math.max(1, def)) / 50) + 2;
  }
  function tBlocBossAt(data, bossId, step, taste) {
    const B = tBlocConfig(data);
    const steps = tBlocSteps(data, taste);
    const w = steps[Math.max(0, Math.min(steps.length - 1, step))] || {};
    const sp = data.species[bossId];
    const A = Math.pow(data.cfg.RANK_STAT ?? 1, w.r || 0);
    const sum = Object.values(sp.stats).reduce((s, v) => s + v, 0) || 1;
    const Q = (B.BST || 560) / sum;
    const lv = w.lv || 50;
    const multiTaste = (B.MULTI && B.MULTI.TASTE) || 'all';
    const likeKey = taste === multiTaste ? null : taste;
    const stat = k => Math.floor((Math.floor(2 * sp.stats[k] * Q * lv / 100) + 5) * A * (k === likeKey ? 1 + (B.LIKE ?? 0.2) : 1));
    const hp = Math.round(Math.floor((Math.floor(2 * sp.stats.hp * Q * lv / 100) + lv + 10) * A) * (B.HP_K ?? 200) * (w.hp ?? 1));
    return { level: lv, types: sp.types, hp, stats: { hp, atk: stat('atk'), def: stat('def'), spa: stat('spa'), spd: stat('spd'), spe: stat('spe') }, w };
  }
  function tBlocLoot(data, today, upto) {
    const B = tBlocConfig(data);
    const steps = tBlocSteps(data, today.taste);
    const flavor = (data.cfg.TASTES && data.cfg.TASTES.FLAVORS) || { atk: 'spicy', def: 'sour', spa: 'dry', spd: 'bitter', spe: 'sweet' };
    const itemOf = k => 'taste-' + (flavor[k] || ({ atk: 'spicy', def: 'sour', spa: 'dry', spd: 'bitter', spe: 'sweet' }[k]));
    const multiTaste = (B.MULTI && B.MULTI.TASTE) || 'all';
    const all = today.taste === multiTaste;
    const out = {};
    const add = (k, n) => { if (n) out[k] = (out[k] || 0) + n; };
    let base = 0;
    if (all) base = tBlocHash('blocall|' + today.day) % 5;
    let cumG = 0;
    for (let w = 1; w <= upto && w < steps.length; w++) {
      const st = steps[w] || {};
      if (st.g) {
        if (!all) add(itemOf(today.taste), st.g);
        else for (let a = 0; a < st.g; a++) add(itemOf(BLOC_TASTE_KEYS[(base + cumG + a) % 5]), 1);
      }
      cumG += st.g || 0;
      if (st.rb) add('mystery-candy', st.rb);
    }
    let got = 0, rb = 0;
    for (let w = 1; w <= upto && w < steps.length; w++) { got += steps[w].g || 0; rb += steps[w].rb || 0; }
    return { got, rb, items: out };
  }
  function tWithBlocCtx(eng, save, fn) {
    const st = eng.getState ? eng.getState() : null;
    const prevCtx = st ? st.ctx : null;
    const prevSave = st ? st.save : null;
    if (eng.setSave) eng.setSave(save || {});
    if (eng.setContext) eng.setContext({ advZone: false, levelCap: 100, eliteTier: 0, weather: null, weatherDamage: null, night: false });
    try { return fn(); } finally {
      if (eng.setContext) eng.setContext(prevCtx);
      if (eng.setSave) eng.setSave(prevSave);
    }
  }
  /* ---------------- 地下通道配队 ---------------- */
  const T_UNDER_THEME_ZH = {
    flooded: '水淹', volcanic: '火山', crystal: '水晶', dark: '幽暗', ancient: '远古', galleries: '回廊',
    lush: '繁茂', industrial: '工业', frozen: '冰封', ossuary: '骸骨', hideout: '据点', meteor: '陨石'
  };
  const T_UNDER_THEME_TYPES_ZH = { water: '水', grass: '草', electric: '电', fire: '火', rock: '岩', ground: '地', ice: '冰', psychic: '超', steel: '钢', ghost: '鬼', dark: '恶', poison: '毒', dragon: '龙', fighting: '格斗', fairy: '妖', normal: '一般', bug: '虫', flying: '飞' };
  const T_UNDER_GEODE_ZH = ['普通', '少见', '稀有', '传说', '至尊'];
  function tUnderThemeZh(key) { return T_UNDER_THEME_ZH[key] || key; }
  function tUnderThemeTypesZh(types) { return (types || []).map(t => T_UNDER_THEME_TYPES_ZH[t] || t).join('/'); }
  function tUnderThemes(data) {
    const U = (data && data.cfg && data.cfg.UNDERGROUND) || {};
    return (U.THEMES || []).map(th => ({ ...th, zh: tUnderThemeZh(th.key), typesZh: tUnderThemeTypesZh(th.types) }));
  }
  function tUnderRankInfo(U, floor) {
    const F = U.FOE_RANKS || { FROM: 100, EVERY: 50, AFTER: .01 };
    if (floor < F.FROM) return null;
    const max = U.RANK_MAX || 5;
    const x = (floor - F.FROM) / Math.max(1, F.EVERY || 50);
    if (x >= max) return { low: max, high: max, p: 1 };
    const low = Math.floor(x);
    return { low, high: low + 1, p: x % 1 };
  }
  function tUnderLevel(U, floor) { return Math.min(100, Math.round((U.LV0 ?? 30) + (floor - 1) * (U.STEP ?? .7))); }
  function tUnderStatMult(U, floor) {
    const F = U.FOE_RANKS || { FROM: 100, EVERY: 50, AFTER: .01 };
    return 1 + Math.max(0, floor - (F.FROM + (U.RANK_MAX || 5) * (F.EVERY || 50))) * (F.AFTER || .01);
  }
  function tUnderBand(U, floor) {
    const L = U.LOOT || {};
    let b = 0;
    (L.BANDS || [1]).forEach((x, i) => { if (floor >= x) b = i; });
    return b;
  }
  const tUnderLowEvoCache = new Map();
  function tUnderIsFamilyFinal(id, data) {
    const key = String(id);
    const hit = tUnderLowEvoCache.get(key);
    if (hit && hit.data === data) return hit.val;
    const sp = data.species && data.species[id];
    let val = false;
    if (!sp) val = true;
    else if (sp.mega) val = true;
    else val = !tIsLowEvo(id, data);
    tUnderLowEvoCache.set(key, { data, val });
    return val;
  }
  const T_UNDER_REGIONS = [
    { key: 'kanto', dex0: 1, dex1: 151, league: 13, badge: 'Maître' },
    { key: 'johto', dex0: 152, dex1: 251, league: 29, badge: 'Maître Johto' },
    { key: 'hoenn', dex0: 252, dex1: 386, league: 47, badge: 'Maître Hoenn' },
    { key: 'sinnoh', dex0: 387, dex1: 493, league: 64, badge: 'Maître Sinnoh' },
    { key: 'unova', dex0: 494, dex1: 649, league: 82, badge: 'Maître Unys' },
    { key: 'kalos', dex0: 650, dex1: 721, league: 100, badge: 'Maître Kalos' }
  ];
  function tUnderRegionDone(save, reg) {
    const adv = (save && save.adv) || {};
    if ((adv.unlocked || 0) > reg.league) return true;
    if (Array.isArray(adv.badges) && adv.badges.includes(reg.badge)) return true;
    const pl = adv.paidLeaders || {};
    const pre = reg.league + ':';
    for (const k in pl) if (pl[k] && k.indexOf(pre) === 0) return true;
    return false;
  }
  function tUnderWildMaxDex(save) {
    let max = 151;
    for (const reg of T_UNDER_REGIONS) if (tUnderRegionDone(save, reg)) max = Math.max(max, reg.dex1);
    return max;
  }
  function tUnderPools(data, theme, save) {
    const U = data.cfg.UNDERGROUND || {};
    const IN = new Set(theme.types || []);
    const isCommon = sp => sp && !sp.legendary && !sp.mythical && !sp.baby && !sp.unique;
    const finalIn = (sp, hi) => {
      if (sp && sp.mega) return true;
      const evo = (data.evo || {})[sp && sp.id];
      if (!Array.isArray(evo)) return true;
      return !evo.some(e => e && e.to && +e.to <= hi && data.species && data.species[e.to] && !data.species[e.to].mega);
    };
    const maxDex = tUnderWildMaxDex(save || readSave());
    const wild = [], guard = [];
    for (const [k, sp] of Object.entries(data.species || {})) {
      const id = Number(sp && sp.id != null ? sp.id : k);
      if (!(id >= 1 && id <= maxDex) || !isCommon(sp) || !(sp.types || []).some(t => IN.has(t))) continue;
      if (id <= maxDex && finalIn(sp, maxDex)) wild.push(id);
      if (id >= 387 && id <= 493 && finalIn(sp, 493)) guard.push({ id, sp });
    }
    const bst = sp => ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].reduce((s, k) => s + ((sp.stats && sp.stats[k]) || 0), 0);
    guard.sort((a, b) => bst(b.sp) - bst(a.sp) || a.id - b.id);
    const gp = guard.slice(0, U.GUARD_POOL || 10).map(x => x.id);
    const guardPool = gp.length ? gp : wild;
    return { wild: wild.length ? wild : guardPool, guard: guardPool };
  }
  function tUnderBuildNodes(data, themeKey, startFloor, seedKey, save) {
    const U = data.cfg.UNDERGROUND || {};
    const themes = tUnderThemes(data);
    const theme = themes.find(t => t.key === themeKey) || themes[0];
    const pools = tUnderPools(data, theme, save || readSave());
    const rng = tBlocRng(tBlocHash(String(seedKey || ('under|' + themeKey))) || 1);
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    const FLOORS = U.FLOORS || 1000;
    const start = Math.max(1, +startFloor || 1);
    const nodes = [];
    for (let floor = start; floor <= FLOORS; floor++) {
      const hs = tUnderRankInfo(U, floor);
      const rollRank = () => hs ? ((hs.p >= 1 || hs.low === hs.high || rng() < hs.p) ? hs.high : hs.low) : 0;
      const level = tUnderLevel(U, floor);
      const sm = tUnderStatMult(U, floor);
      const first = nodes.length;
      const addFight = (id, rank, statMult, guard) => {
        nodes.push({ type: 'trainer', floor, guard: !!guard, enemy: { id, level, rank, statMult }, last: false });
      };
      addFight(pick(pools.wild), rollRank(), sm, false);
      const ef = U.EXTRA_FIGHTS;
      if (ef && floor > ef.FROM) {
        const gn = (ef.MAX || 0) * Math.min(1, (floor - ef.FROM) / Math.max(1, ef.TO - ef.FROM));
        const cnt = Math.floor(gn) + ((gn % 1) && rng() < (gn % 1) ? 1 : 0);
        for (let k = 0; k < cnt; k++) addFight(pick(pools.wild), rollRank(), sm, false);
      }
      if (rng() < (U.CAMP ?? .17)) nodes.push({ type: 'heal', floor, guard: false, last: false });
      const GE = U.GUARD_EVERY || 10;
      if (GE && floor % GE === 0) {
        nodes.push({ type: 'heal', floor, guard: false, last: false });
        const grank = hs ? hs.high : 0;
        addFight(pick(pools.guard), grank, sm * (U.GUARD_MULT ?? 2), true);
      }
      if (nodes.length > first) nodes[nodes.length - 1].last = true;
    }
    return nodes;
  }
  function tUnderExpectedLoot(data, themeKey, start, reached, friendBonus) {
    const U = data.cfg.UNDERGROUND || {};
    const L = U.LOOT || {};
    const fb = Math.max(0, Math.min(.5, +friendBonus || 0));
    const out = { money: 0, shards: 0, geodes: [0, 0, 0, 0, 0], items: 0, itemCounts: {}, fossils: 0, plates: 0 };
    const reach = Math.min(U.FLOORS || 1000, Math.floor(+reached || 0));
    const st = Math.max(1, +start || 1);
    if (!(reach >= st)) return out;
    const bonus = (+(U.START_BONUS || {})[st] || 1) * (U.LOOT_MULT || 1);
    const GM = L.GUARD_MULT || 3;
    const GE = U.GUARD_EVERY || 10;
    const allItems = L.ITEMS || [];
    const addRolls = (band, guard, rolls) => {
      if (!(rolls > 0)) return;
      const pool = allItems.filter(it => it.w && it.w[band] > 0 && (!guard || it.guard));
      const total = pool.reduce((s, it) => s + it.w[band], 0);
      if (!(total > 0)) return;
      for (const it of pool) {
        const cnt = rolls * it.w[band] / total;
        if (it.kind === 'money') out.money += cnt * (L.MONEY ? L.MONEY[band] : 0) * (guard ? GM : 1);
        else if (it.kind === 'shards') out.shards += cnt * (L.SHARDS ? L.SHARDS[band] : 0) * (guard ? GM : 1);
        else if (it.kind === 'geode') out.geodes[it.tier] += cnt;
        else if (it.kind === 'fossil') out.fossils += cnt;
        else if (it.kind === 'plate') out.plates += cnt;
        else { out.items += cnt; out.itemCounts[it.id] = (out.itemCounts[it.id] || 0) + cnt; }
      }
    };
    for (let f = st; f <= reach; f++) {
      const b = tUnderBand(U, f);
      out.money += (L.FIGHT ? L.FIGHT[b] : 0) * bonus;
      const guard = !!(GE && f % GE === 0);
      if (guard) out.shards += (L.GUARD_SHARDS ? L.GUARD_SHARDS[b] : 0) * bonus;
      addRolls(b, false, (L.WALL_ROLLS || 2) * bonus);
      if (guard) addRolls(b, true, (L.GUARD_ROLLS || 2) * bonus);
    }
    if (fb > 0) {
      const mul = 1 + fb;
      out.money *= mul; out.shards *= mul; out.items *= mul;
      for (const k in out.itemCounts) out.itemCounts[k] *= mul;
    }
    return out;
  }
  function tUnderSlotInfo(slot, data, U, nowMs) {
    if (!slot || typeof slot !== 'object') return null;
    const stepMs = +(U && U.STEP_MS) || 60000;
    const res = slot.res && typeof slot.res === 'object' ? slot.res : {};
    const at = Array.isArray(res.at) ? res.at.map(Number).filter(Number.isFinite) : [];
    const start = +slot.start || 0;
    if (!start) return null;
    const lastAt = at.length ? at[at.length - 1] : 0;
    const fallbackSteps = Math.max(+res.end || 0, lastAt, +res.steps || 0);
    const end = +slot.end || (start + (fallbackSteps + 1) * stepMs);
    const recalledAt = slot.recalled != null ? +slot.recalled : null;
    const done = recalledAt != null || nowMs >= end;
    let floor = 0;
    if (at.length) {
      const t = recalledAt != null ? recalledAt : Math.min(nowMs, end);
      const step = (t - start) / stepMs;
      while (floor < at.length && at[floor] <= step) floor++;
    }
    if (recalledAt == null && nowMs >= end) floor = (+res.floors || at.length);
    return {
      bay: slot.bay != null ? +slot.bay : null, theme: slot.theme, from: +slot.from || 1,
      mons: Array.isArray(slot.mons) ? slot.mons : [], start, end, done, recalled: recalledAt != null, recalledAt,
      floor, maxFloor: +res.floors || at.length || 0,
      nextAt: (!done && floor < at.length) ? start + at[floor] * stepMs : null
    };
  }
  function tUnderSlotTime(ms, nowMs) {
    const d = new Date(+ms), n = new Date(+nowMs), p = x => String(x).padStart(2, '0');
    const sameDay = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    return (sameDay ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function tUnderRemainText(ms) {
    if (ms <= 0) return '';
    const m = Math.ceil(ms / 60000);
    if (m < 1) return '不到 1 分钟';
    const h = Math.floor(m / 60), mm = m % 60;
    if (h >= 24) return Math.floor(h / 24) + ' 天 ' + (h % 24) + ' 小时';
    return (h ? h + ' 小时 ' : '') + (mm ? mm + ' 分钟' : (h ? '' : '1 分钟'));
  }
  function tUnderInfo(save, data, nowMs) {
    const U = data.cfg.UNDERGROUND || { PER_DAY: 8, PER_BOUGHT: [], SLOTS: 1, START_FLOORS: [], START_BONUS: {} };
    const under = (save && save.under) || {};
    const now = nowMs == null ? Date.now() : nowMs;
    const today = parisDate(now);
    const same = under.day === today;
    const used = new Set(Object.keys((same && under.used && typeof under.used === 'object') ? under.used : {}).map(String));
    const extra = Math.max(0, +under.extra || 0);
    const bought = Math.min(extra, (U.PER_BOUGHT || []).length);
    const perDay = (+U.PER_DAY || 8) + (U.PER_BOUGHT || []).slice(0, bought).reduce((s, n) => s + (+n || 0), 0);
    const sent = same ? (+under.sent || 0) : 0;
    const slots = Array.isArray(under.slots) ? under.slots : [];
    const slotsMax = Math.max((+U.SLOTS || 1) + bought, slots.length);
    const slotUids = new Set();
    for (const s of slots) for (const m of (s && s.mons) || []) if (m && m.uid != null) slotUids.add(String(m.uid));
    const known = [];
    const nxt = under.next && typeof under.next === 'object' ? under.next : {};
    const bays = [];
    for (let bay = 0; bay < slotsMax; bay++) {
      const active = slots.find(s => (+(s.bay ?? 0)) === bay) || null;
      const nextTheme = nxt[bay] ? String(nxt[bay]) : null;
      const activeTheme = active && active.theme ? String(active.theme) : null;
      const shown = active ? activeTheme : nextTheme;
      if (shown) known.push(shown);
      bays.push({
        bay,
        active: !!active,
        activeTheme,
        nextTheme,
        theme: active ? null : nextTheme, // 空闲槽当前可派遣地形；占用中为 null
        afterTheme: active ? nextTheme : null, // 当前派遣回收后该槽位的下一场地形
        end: active ? (+active.end || 0) : 0,
        unknown: !active && !nextTheme
      });
    }
    const best = +under.best || 0;
    const startOptions = [1, ...((U.START_FLOORS || []).filter(f => best >= f))];
    const slotInfos = slots.map(s => tUnderSlotInfo(s, data, U, now)).filter(Boolean)
      .sort((a, b) => (a.bay == null ? 99 : a.bay) - (b.bay == null ? 99 : b.bay) || a.end - b.end);
    return { U, under, today, nowMs: now, sameDay: same, used, slotUids, perDay, sent, left: Math.max(0, perDay - sent), slots, slotInfos, slotsMax, bays, knownThemes: known, best, startOptions };
  }
  function tUnderCandidates(save, data, eng, info) {
    if (!save) return [];
    const maxLevel = data.cfg.MAX_LEVEL || 100;
    const all = tEventCandidates(save, maxLevel, null, data, eng);
    return all.filter(c => {
      const u = String(c.mon.uid);
      if (info.used.has(u) || info.slotUids.has(u)) return false;
      return !tIsLowEvo(c.mon.id, data);
    });
  }
  function tLoadUnderFriendPref() {
    try { return localStorage.getItem(T_UNDER_FRIEND_PREF_KEY) === '1'; } catch (e) { return false; }
  }
  function tSaveUnderFriendPref(on) {
    try { localStorage.setItem(T_UNDER_FRIEND_PREF_KEY, on ? '1' : '0'); } catch (e) {}
  }
  function tFriendBaseName(friend) {
    const n = String((friend && friend.name) || '').split('#')[0].trim();
    return n || '好友';
  }
  function tFriendPoints(friend, save) {
    const f = friend || {};
    let pts = +f.pts || 0;
    if (f.since) {
      const fl = (save && save.fl) || {};
      const fp = fl.fp && f.uid != null ? fl.fp[f.uid] : null;
      if (Array.isArray(fp) && fp.length > 1 && fp[1] === f.since) pts += +fp[0] || 0;
      if (Array.isArray(f.fpIn) && f.fpIn.length > 1 && f.fpIn[1] === f.since) pts += +f.fpIn[0] || 0;
    }
    return Math.max(0, pts);
  }
  function tFriendLootLevel(points, data) {
    const cfg = (data && data.cfg && data.cfg.FRIENDS) || T_FRIENDS_FALLBACK;
    const levels = Array.isArray(cfg.LEVELS) ? cfg.LEVELS : T_FRIENDS_FALLBACK.LEVELS;
    return levels.filter(lv => (+points || 0) >= (+lv || 0)).length;
  }
  function tFriendLootBonus(friend, data, save) {
    const cfg = (data && data.cfg && data.cfg.FRIENDS) || T_FRIENDS_FALLBACK;
    const loot = Array.isArray(cfg.LOOT) ? cfg.LOOT : T_FRIENDS_FALLBACK.LOOT;
    // 从游戏好友借出页面读取时拿不到精确好感点数，但页面按友情等级分组，直接使用该等级。
    const domLv = friend && friend.lootLevel != null && Number.isFinite(+friend.lootLevel)
      ? Math.max(0, Math.min(4, +friend.lootLevel | 0)) : null;
    const lv = domLv != null ? domLv : tFriendLootLevel(tFriendPoints(friend, save), data);
    return lv ? (+loot[lv - 1] || 0) : 0;
  }
  function tFriendProjectRef(cloudUrl) {
    try {
      return new URL(cloudUrl || T_FRIEND_CLOUD_FALLBACK.url).hostname.split('.')[0];
    } catch (e) { return 'qglircqqrtgdvxawisoz'; }
  }
  function tFriendSessionKey(cloudUrl) {
    return 'sb-' + tFriendProjectRef(cloudUrl) + '-auth-token';
  }
  function tJwtPayload(token) {
    try {
      const parts = String(token || '').split('.');
      if (parts.length !== 3) return null;
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '='.repeat((4 - b64.length % 4) % 4);
      const txt = typeof atob === 'function' ? atob(pad) : Buffer.from(pad, 'base64').toString('utf8');
      return JSON.parse(txt);
    } catch (e) { return null; }
  }
  function tStoredSession(raw) {
    if (!raw) return null;
    let j = JSON.parse(raw);
    if (Array.isArray(j)) j = j[0];
    if (j && !j.access_token && j.session) j = j.session;
    if (j && !j.access_token && j.currentSession) j = j.currentSession;
    if (!j || typeof j.access_token !== 'string' || !j.access_token || j.access_token === 'undefined') return null;
    return j;
  }
  function tFriendAuthInfo(cloudUrl) {
    const ref = tFriendProjectRef(cloudUrl);
    const exactKey = 'sb-' + ref + '-auth-token';
    let keys = [exactKey];
    try {
      for (const k of Object.keys(localStorage)) {
        if (k !== exactKey && /^sb-.*-auth-token$/.test(k)) keys.push(k);
      }
    } catch (e) {}
    let expired = false, foundKey = '', tokenParts = 0;
    for (const key of keys) {
      let s = null;
      try { s = tStoredSession(localStorage.getItem(key)); } catch (e) { s = null; }
      if (!s) continue;
      const parts = String(s.access_token).split('.').length;
      const payload = tJwtPayload(s.access_token);
      // 其他 Supabase 项目的会话不用于本项目；只有精确 key 或 issuer 明确的会话才算。
      if (key !== exactKey && payload && payload.iss && !String(payload.iss).includes(ref)) continue;
      tokenParts = parts;
      const exp = (payload && +payload.exp) || +s.expires_at || 0;
      if (exp && exp * 1000 <= Date.now() + 15000) { expired = true; foundKey = key; continue; }
      return { session: s, key, expired: false, reason: 'ok', tokenParts: parts };
    }
    return { session: null, key: foundKey, expired, reason: expired ? 'expired' : (foundKey ? 'invalid' : 'missing'), tokenParts };
  }
  function tReadFriendSession(cloudUrl) {
    return tFriendAuthInfo(cloudUrl).session;
  }
  async function tFetchFriendList(cloud, fetchImpl) {
    const cfg = cloud || (TEAM_CORE && TEAM_CORE.data && TEAM_CORE.data.cfg && TEAM_CORE.data.cfg.FRIEND_CLOUD) || T_FRIEND_CLOUD_FALLBACK;
    const auth = tFriendAuthInfo(cfg.url);
    const session = auth.session;
    if (!session) {
      const why = auth.reason === 'expired'
        ? '游戏的登录凭据已过期'
        : (auth.reason === 'invalid' ? '浏览器里的登录凭据格式异常' : '浏览器里没有游戏登录会话');
      throw new Error('未找到有效的游戏登录状态（' + why + '），请先在游戏内登录后再试');
    }
    const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!doFetch) throw new Error('当前环境不支持网络请求');
    let res;
    try {
      res = await doFetch(String(cfg.url).replace(/\/+$/, '') + '/rest/v1/rpc/friends_list', {
        method: 'POST',
        headers: {
          apikey: cfg.key,
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: '{}'
      });
    } catch (e) {
      throw new Error('读取好友列表失败：网络请求异常（' + ((e && e.message) || e) + '）');
    }
    let body = null;
    try { body = await res.json(); } catch (e) {}
    if (!res.ok) {
      const msg = body && (body.message || body.msg || body.error_description || body.error || body.hint);
      const detail = '（HTTP ' + res.status + (msg ? '：' + String(msg).slice(0, 120) : '') + '）';
      if (/^region$/i.test(String(msg || ''))) throw new Error('游戏在线功能在当前地区不可用' + detail);
      if (/jwt|token|expired/i.test(String(msg || ''))) throw new Error('游戏登录已失效，请刷新游戏重新登录后再试' + detail);
      if (res.status === 401 || res.status === 403) throw new Error('好友列表请求被服务器拒绝' + detail + '；如果游戏内仍显示已登录，请刷新游戏页面或重新登录后再试');
      throw new Error('读取好友列表失败' + detail);
    }
    let list = body;
    if (body && !Array.isArray(body)) {
      if (Array.isArray(body.data)) list = body.data;
      else if (Array.isArray(body.list)) list = body.list;
    }
    if (!Array.isArray(list)) throw new Error('好友列表返回格式异常');
    return list;
  }
  // 不再自行请求好友接口：直接读取游戏选队页“好友借出的”标签当前渲染的列表。
  // 游戏页面结构（app.6a18c941ea.js）：#evt-pick.open > #evt-lend > .evt-lend-grid > .pc-cell[data-uid="f:<friendUid>:<u>"]
  // 每张卡片含 img[data-id]（种类）、.rk-n（等阶）、.lvl（等级/异色/锁定倒计时）、title（等级与好友名）。
  function tReadOpenFriendLend() {
    if (typeof document === 'undefined') return { ok: false, needOpen: true, error: '当前环境无法读取游戏页面。' };
    const picker = document.querySelector('#evt-pick.open');
    if (!picker) return { ok: false, needOpen: true, error: '没有检测到打开的游戏配队页。请先在游戏里打开选队窗口并切到“好友借出的”标签。' };
    const lend = picker.querySelector('#evt-lend');
    if (!lend || lend.hidden) return { ok: false, needOpen: true, error: '当前没有打开“好友借出的”标签。请在游戏选队窗口点“好友借出的”后再读取。' };
    const cards = Array.from(lend.querySelectorAll('.evt-lend-grid .pc-cell[data-uid], .pc-cell[data-uid]'));
    const seenCard = new Set();
    const roman = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
    const friendMap = new Map();
    let locked = 0, total = 0;
    for (const card of cards) {
      if (seenCard.has(card)) continue;
      seenCard.add(card);
      const uid = String(card.getAttribute('data-uid') || '').trim();
      const um = uid.match(/^f:(.+):([^:]+)$/);
      if (!um) continue;
      const fid = um[1], u = um[2];
      total++;
      if (card.classList.contains('evt-lock')) { locked++; continue; }
      const img = card.querySelector('img[data-id]') || card.querySelector('img[src*="/pokemon/"]');
      let id = img && img.hasAttribute('data-id') ? Number(img.getAttribute('data-id')) : 0;
      const src = img ? String(img.getAttribute('src') || '') : '';
      if (!(id > 0)) {
        const sm = src.match(/\/(?:shiny\/)?(\d+)\.png/);
        if (sm) id = Number(sm[1]);
      }
      if (!(id > 0)) continue;
      const title = String(card.getAttribute('title') || '');
      const lvM = title.match(/Lv\.?\s*(\d+)/i) || title.match(/Nv\.?\s*(\d+)/i);
      let level = lvM ? Number(lvM[1]) : 0;
      if (!(level > 0)) {
        const lvl = card.querySelector('.lvl:not(.evt-cd)');
        const nm = lvl && String(lvl.textContent || '').match(/(\d+)/);
        if (nm) level = Number(nm[1]);
      }
      if (!(level > 0)) continue;
      const shiny = !!card.querySelector('.shiny-mk, .shiny-ico') || /\/pokemon\/shiny\//.test(src);
      const rkEl = card.querySelector('.rk-n');
      const rank = rkEl ? (roman[String(rkEl.textContent || '').trim().toUpperCase()] || 1) : 1;
      let fname = '';
      const zhM = title.match(/·\s*(.+?)\s*借出\s*$/);
      const frM = title.match(/Prêté par\s+(.+?)\s*$/);
      if (zhM) fname = zhM[1].trim();
      else if (frM) fname = frM[1].trim();
      // 游戏按友情等级把好友分到不同的 .evt-lend-lv 分组，其后紧跟 .evt-lend-grid。
      let lootLevel = 0;
      const grid = card.closest ? card.closest('.evt-lend-grid') : null;
      const head = grid && grid.previousElementSibling && grid.previousElementSibling.classList.contains('evt-lend-lv')
        ? grid.previousElementSibling : null;
      if (head) {
        const fg = head.querySelector('.fg-g');
        if (fg && fg.classList.contains('l0')) lootLevel = 0;
        else {
          const inner = fg && fg.querySelector('span span');
          const n = inner ? Number(String(inner.textContent || '').trim()) : NaN;
          if (Number.isFinite(n) && n >= 0 && n <= 4) lootLevel = n;
        }
      }
      let fr = friendMap.get(fid);
      if (!fr) {
        fr = { uid: fid, status: 'accepted', name: fname || ('好友 ' + String(fid).slice(0, 6)), lend: [], lootLevel, fromDom: true };
        friendMap.set(fid, fr);
      } else {
        if ((!fr.name || /^好友 /.test(fr.name)) && fname) fr.name = fname;
        if (!fr.lootLevel && lootLevel) fr.lootLevel = lootLevel;
      }
      if (!fr.lend.some(x => x.u === u)) fr.lend.push({ u, id, level, shiny, rank });
    }
    const friends = [...friendMap.values()];
    const offers = friends.reduce((s, f) => s + f.lend.length, 0);
    if (!total) {
      const emptyEl = lend.querySelector('.pg-empty');
      const txt = String((emptyEl || lend).textContent || '').replace(/\s+/g, ' ').trim();
      if (/登录|Connecte/i.test(txt)) return { ok: false, needOpen: false, locked: 0, total: 0, offers: 0, error: '游戏尚未登录，好友借出列表为空；请先在游戏内登录。' };
      if (/没有借出|ne prêtent aucun/i.test(txt)) return { ok: false, needOpen: false, locked: 0, total: 0, offers: 0, error: '好友目前没有借出宝可梦。' };
      return { ok: false, needOpen: false, locked: 0, total: 0, offers: 0, error: txt ? '好友借出列表为空：' + txt : '“好友借出的”列表里没有可读取的宝可梦。' };
    }
    if (!offers) {
      return { ok: false, needOpen: false, locked, total, offers: 0, error: '好友借出的宝可梦当前都处于锁定或今日已借状态（共 ' + total + ' 只）。' };
    }
    return { ok: true, friends, total, locked, offers };
  }
  // 读取当前打开的选队页里好友借出的宝可梦：既包括已放入阵容的（#evt-team 中 uid 以 f: 开头），
  // 也包括“好友借出的”标签页里已渲染的可借卡片（#evt-lend）。返回 [{ uid, friendUid, u, id, level, shiny, rank, friendName }]。
  function tReadPickerLendInfos() {
    if (typeof document === 'undefined') return [];
    const picker = document.querySelector('#evt-pick.open');
    if (!picker) return [];
    const roman = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
    const out = new Map();
    const parse = el => {
      const uid = String(el.getAttribute('data-uid') || '').trim();
      const um = uid.match(/^f:(.+):([^:]+)$/);
      if (!um) return;
      if (el.classList && el.classList.contains('evt-lock')) return;
      const img = el.querySelector('img[data-id]') || el.querySelector('img[src*="/pokemon/"]');
      let id = img && img.hasAttribute('data-id') ? Number(img.getAttribute('data-id')) : 0;
      const src = img ? String(img.getAttribute('src') || '') : '';
      if (!(id > 0)) {
        const sm = src.match(/\/(?:shiny\/)?(\d+)\.png/);
        if (sm) id = Number(sm[1]);
      }
      if (!(id > 0)) return;
      const title = String(el.getAttribute('title') || '');
      const lvM = title.match(/Lv\.?\s*(\d+)/i) || title.match(/Nv\.?\s*(\d+)/i);
      let level = lvM ? Number(lvM[1]) : 0;
      if (!(level > 0)) {
        const lvl = el.querySelector('.lv, .lvl:not(.evt-cd)');
        const nm = lvl && String(lvl.textContent || '').match(/(\d+)/);
        if (nm) level = Number(nm[1]);
      }
      if (!(level > 0)) return;
      const shiny = !!el.querySelector('.shiny-mk, .shiny-ico') || /\/pokemon\/shiny\//.test(src);
      const rkEl = el.querySelector('.rk-n');
      const rank = rkEl ? (roman[String(rkEl.textContent || '').trim().toUpperCase()] || 0) : 0;
      let fname = '';
      const zhM = title.match(/·\s*(.+?)\s*借出\s*$/);
      const frM = title.match(/Prêté par\s+(.+?)\s*$/);
      if (zhM) fname = zhM[1].trim();
      else if (frM) fname = frM[1].trim();
      if (!fname) {
        const tag = el.querySelector('.evt-lent-tag');
        if (tag) {
          const tt = String(tag.textContent || '').replace(/\s+/g, ' ').trim();
          const m = tt.match(/Prêté par\s+(.+)$/) || tt.match(/^(.+?)\s*借出$/);
          if (m) fname = m[1].trim();
        }
      }
      const prev = out.get(uid);
      if (prev) {
        if (!prev.friendName && fname) prev.friendName = fname;
        if (!prev.rank && rank) prev.rank = rank;
        return;
      }
      out.set(uid, { uid, friendUid: um[1], u: um[2], id, level, shiny, rank, friendName: fname });
    };
    // 已放入阵容的好友宝可梦（不论当前在哪个标签页，都在 #evt-team 中）
    for (const el of Array.from(picker.querySelectorAll('#evt-team [data-uid^="f:"]'))) parse(el);
    // “好友借出的”标签里的可借卡片（已渲染时）
    for (const el of Array.from(picker.querySelectorAll('#evt-lend .pc-cell[data-uid^="f:"]'))) parse(el);
    return [...out.values()];
  }
  function tTeamLendCandidate(info, data, eng, cap) {
    if (!info || !data || !eng) return null;
    const sp = data.species && data.species[info.id];
    if (!sp) return null;
    const maxLevel = data.cfg.MAX_LEVEL || 100;
    const uid = 'f:' + String(info.friendUid) + ':' + String(info.u);
    const actualLevel = Math.max(1, Math.min(maxLevel, Number(info.level) || 1));
    const mon = { uid, id: info.id, level: actualLevel, xp: 0, shiny: !!info.shiny,
      lent: { from: String(info.friendUid), name: info.friendName || '', u: String(info.u) } };
    if (info.rank >= 1 && info.rank <= 5) mon.rank = info.rank | 0;
    const level = cap == null ? actualLevel : cap;
    const proj = { ...mon, level, types: sp.types };
    const hp = eng.maxHp(proj);
    return { mon, base: proj, proj, species: sp, hp, hpCur: hp, actualLevel, needTrain: false, awayNote: '',
      borrowed: true, friendUid: info.friendUid, friendName: info.friendName || '' };
  }
  // 配队页“好友助战”开启时：把从游戏选队窗口“好友借出的”标签读取到的可借列表，
  // 以及从阵容页读取到的好友借出宝可梦，合并为当前难度的借用候选（过滤当天已用/同好友额度已满）。
  function tTeamLendExtraCands(T, save, data, eng, cap) {
    const usage = tFriendLendUsage(save);
    const out = [], seen = new Set();
    const push = info => {
      if (!info) return;
      const uid = String(info.uid != null ? info.uid : '');
      if (!uid || seen.has(uid) || usage.blocked(uid)) return;
      const c = tTeamLendCandidate(info, data, eng, cap);
      if (c) { out.push(c); seen.add(uid); }
    };
    if (T.lendCands && typeof T.lendCands === 'object') for (const info of Object.values(T.lendCands)) push(info);
    if (T.underFriends && Array.isArray(T.underFriendsList)) {
      for (const fr of T.underFriendsList) {
        if (!fr || fr.status !== 'accepted' || fr.uid == null) continue;
        const fname = tFriendBaseName(fr);
        for (const b of (Array.isArray(fr.lend) ? fr.lend : [])) {
          if (!b || b.id == null || b.u == null) continue;
          push({ uid: 'f:' + String(fr.uid) + ':' + String(b.u), friendUid: fr.uid, u: b.u, id: b.id, level: b.level, shiny: b.shiny, rank: b.rank, friendName: fname });
        }
      }
    }
    return out;
  }
  function tUnderSpeciesRegion(data, id) {
    const sp = data && data.species && data.species[id];
    if (!sp) return null;
    const baseId = sp.formBase != null ? sp.formBase : sp.id;
    const baseSp = (data.species[baseId] || sp);
    const num = +(baseSp.num != null ? baseSp.num : (sp.num != null ? sp.num : baseId));
    const reg = T_UNDER_REGIONS.find(r => num >= r.dex0 && num <= r.dex1);
    return reg ? reg.key : null;
  }
  function tUnderFriendCandidates(save, data, eng, info, friends) {
    if (!Array.isArray(friends) || !save || !info) return [];
    const maxLevel = data.cfg.MAX_LEVEL || 100;
    const usage = tFriendLendUsage(save, info.nowMs || Date.now());
    const regDoneByKey = key => {
      const regObj = T_UNDER_REGIONS.find(r => r.key === key);
      return !!regObj && tUnderRegionDone(save, regObj);
    };
    const hereOk = regDoneByKey('sinnoh');
    const seen = new Set();
    const out = [];
    for (const fr of friends) {
      if (!fr || fr.status !== 'accepted' || fr.uid == null) continue;
      const offers = Array.isArray(fr.lend) ? fr.lend : [];
      if (!offers.length) continue;
      const fname = tFriendBaseName(fr);
      const fpts = tFriendPoints(fr, save);
      const fbonus = tFriendLootBonus(fr, data, save);
      for (const b of offers) {
        if (!b || b.id == null || b.u == null) continue;
        const sp = data.species[b.id];
        if (!sp || sp.legendary || sp.mythical) continue;
        const uid = 'f:' + String(fr.uid) + ':' + String(b.u);
        if (seen.has(uid) || info.used.has(uid) || info.slotUids.has(uid) || usage.blocked(uid)) continue;
        // 借用宝可梦不能由玩家进化，因此不套用自有候选的“低进化形态”搜索排除规则；
        // 只按游戏借用规则过滤：好友已接受、非传说/幻兽、地点与宝可梦原地区联盟已通关、当日未使用且未超过好友当日额度。
        const reg = tUnderSpeciesRegion(data, b.id);
        if (!hereOk || !reg || !regDoneByKey(reg)) continue;
        const level = Math.max(1, Math.min(maxLevel, b.level | 0));
        const mon = { uid, id: b.id, level, xp: 0, shiny: !!b.shiny, lent: { from: fr.uid, name: fr.name || '', u: b.u } };
        if (b.rank >= 1 && b.rank <= 5) mon.rank = b.rank | 0;
        if (b.taste) mon.taste = b.taste;
        const proj = { ...mon, level, types: sp.types };
        const hp = eng.maxHp(proj);
        out.push({ mon, base: proj, proj, species: sp, hp, hpCur: hp, actualLevel: level, needTrain: false, awayNote: '',
          borrowed: true, friendUid: fr.uid, friendName: fname, friendPoints: fpts, friendBonus: fbonus });
        seen.add(uid);
      }
    }
    return out;
  }
  function tUnderAllCandidates(save, data, eng, info, friends) {
    const own = tUnderCandidates(save, data, eng, info);
    const borrowed = Array.isArray(friends) ? tUnderFriendCandidates(save, data, eng, info, friends) : [];
    return own.concat(borrowed);
  }
  function tIsBorrowedCandidate(c) {
    return !!(c && (c.borrowed || (c.mon && c.mon.lent)));
  }
  function tUnderTeamBorrowOk(team) {
    return (team || []).filter(tIsBorrowedCandidate).length <= 1;
  }
  function tUnderTeamOk(team, data) {
    const members = (Array.isArray(team) ? team : []).map(c => {
      if (!c || !c.mon) return c;
      const species = c.species || (data && data.species && data.species[c.mon.id]);
      if (!species || c.species) return c;
      return { ...c, species, proj: c.proj || { shiny: !!c.mon.shiny, level: c.mon.level } };
    });
    return tUnderTeamMegaOk(members) && tUnderTeamBorrowOk(members) && tCanAddTeamMembers(members, 0, data);
  }
  // 与冒险/活动配队一致：每队最多 1 只超进化（含原初回归等 mega 形态）
  function tIsMegaCandidate(c) {
    return !!(c && c.species && c.species.mega);
  }
  function tUnderTeamMegaOk(team) {
    return (team || []).filter(tIsMegaCandidate).length <= 1;
  }
  // 每日地下通道：所有可派遣地形（不按剩余次数截断）：空闲槽当前地形优先，其次占用槽回收后的地形。
  // 每个槽位同一时间只能派一队，且派遣后该槽位的地形会立刻重新随机，所以不能给同一槽位排多队。
  function tUnderAllTargets(info) {
    const out = [], bays = Array.isArray(info && info.bays) ? info.bays : [];
    for (const b of bays) {
      if (!b.active && b.theme) out.push({ bay: b.bay, theme: b.theme, phase: 'now' });
    }
    const active = bays.filter(b => b.active && b.afterTheme)
      .sort((a, b) => (a.end || Infinity) - (b.end || Infinity) || a.bay - b.bay);
    for (const b of active) out.push({ bay: b.bay, theme: b.afterTheme, phase: 'future' });
    return out;
  }
  // 按剩余次数截断的默认目标列表（界面/兼容旧逻辑）；规划器会在所有可派遣地形中择优。
  function tUnderTargets(info) {
    const left = Math.max(0, +info.left || 0);
    return tUnderAllTargets(info).slice(0, left);
  }
  function tUnderProxyMatrix(data, eng, save, cands, themes) {
    const reps = {};
    const repOfType = type => {
      if (reps[type] !== undefined) return reps[type];
      let bestId = null, bestBst = -1;
      for (const [k, sp] of Object.entries(data.species || {})) {
        const id = Number(sp && sp.id != null ? sp.id : k);
        if (!(id >= 1 && id <= 721) || sp.legendary || sp.mythical || sp.baby || sp.unique) continue;
        if (!(sp.types || []).includes(type)) continue;
        const bst = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].reduce((s, kk) => s + ((sp.stats && sp.stats[kk]) || 0), 0);
        if (bst > bestBst) { bestBst = bst; bestId = id; }
      }
      reps[type] = bestId;
      return bestId;
    };
    const out = new Map();
    const engSt = eng.getState();
    const prevCtx = engSt.ctx, prevSave = engSt.save;
    eng.setSave(save);
    eng.setContext({ advZone: false, levelCap: data.cfg.MAX_LEVEL || 100, eliteTier: 0, weather: null, weatherDamage: null, night: false });
    try {
      for (const c of cands) {
        const mon = c.proj;
        const sa = eng.statsOf(mon);
        const row = {};
        for (const th of themes) {
          let sc = 0;
          for (const type of th.types) {
            const rid = repOfType(type);
            if (!rid) continue;
            const rep = { id: rid, level: 100, rank: 2, statMult: 1.5, foe: true, types: data.species[rid].types };
            const sr = eng.statsOf(rep);
            const mv = eng.Rt(mon, rep) || {};
            const emv = eng.Rt(rep, mon) || {};
            const off = Math.max(1, eng.gs(mv.type || 'normal', rep.types, true)) * ((mv.power || 40) * Math.max(sa.atk, sa.spa) / Math.max(1, sr.def));
            const def = Math.max(1, eng.gs(emv.type || 'normal', mon.types, true)) * ((emv.power || 40) * Math.max(sr.atk, sr.spa) / Math.max(1, sa.def));
            sc += Math.log2(Math.max(1e-6, off) / Math.max(1e-6, def));
          }
          row[th.key] = sc / Math.max(1, th.types.length);
        }
        out.set(String(c.mon.uid), row);
      }
    } finally {
      eng.setContext(prevCtx);
      eng.setSave(prevSave);
    }
    return out;
  }
  function* tPlanUndergroundGen(opts) {
    const { data, eng, save, info } = opts;
    const t0 = Date.now();
    const budgetMs = Math.max(2000, +opts.budgetMs || 16000);
    const runsSearch = Math.max(1, +opts.runsSearch || 3);
    const runsFinal = Math.max(runsSearch, +opts.runsFinal || 10);
    const themes = tUnderThemes(data);
    const allCands = tUnderAllCandidates(save, data, eng, info, opts.friendList);
    const start = Math.max(1, +opts.startFloor || 1);
    const themeByKey = new Map(themes.map(t => [t.key, t]));
    // 候选地形不按剩余次数截断：剩余次数不足时会在所有可派遣地形里择优，而不是固定取第一个槽位。
    const allTargets = tUnderAllTargets(info).filter(tg => themeByKey.has(tg.theme));
    const maxTeams = Math.max(0, Math.min(allTargets.length, Math.max(0, +info.left || 0), Math.floor(allCands.length / 3)));
    if (!maxTeams) {
      let error;
      if (info.left <= 0) error = '今日地下通道派遣次数已用完。';
      else if (!allTargets.length) error = '槽位地形尚未读取到。请先在游戏里打开一次地下通道页面，让每个槽位生成当前地形，再回来重新配队。';
      else error = '可派遣的宝可梦不足 3 只（自有候选已排除今日已用、探险中与低进化形态；好友候选需符合借用条件）。';
      return { teams: [], error, info, start, runsSearch, runsFinal, elapsed: 0 };
    }
    yield { pct: 1, text: '分析槽位地形与候选宝可梦…', force: true };
    const proxy = tUnderProxyMatrix(data, eng, save, allCands, themes);
    const maxOf = c => Math.max(...themes.map(th => proxy.get(String(c.mon.uid))?.[th.key] ?? -999));
    const ownCands = allCands.filter(c => !tIsBorrowedCandidate(c));
    const friendPool = allCands.filter(tIsBorrowedCandidate).sort((a, b) => maxOf(b) - maxOf(a));
    const friendQuota = Math.min(friendPool.length, Math.max(4, maxTeams));
    const per = Math.max(6, Math.min(12, Math.ceil((3 * maxTeams + 12) / Math.max(1, themes.length))));
    const ownSet = new Map();
    for (const th of themes) {
      const top = [...ownCands].sort((a, b) => (proxy.get(String(b.mon.uid))?.[th.key] ?? -999) - (proxy.get(String(a.mon.uid))?.[th.key] ?? -999));
      for (const c of top.slice(0, per)) ownSet.set(String(c.mon.uid), c);
    }
    const ownSorted = [...ownCands].sort((a, b) => maxOf(b) - maxOf(a));
    for (const c of ownSorted.slice(0, Math.min(ownCands.length, 3 * maxTeams + 18))) ownSet.set(String(c.mon.uid), c);
    let ownPool = [...ownSet.values()];
    // 每队最多 1 只借用，必须保留足够的自有候选，避免好友候选把自有候选挤出候选池。
    const minOwn = Math.min(ownCands.length, 3 * maxTeams + 6);
    const ownCap = Math.min(ownCands.length, Math.max(minOwn, 3 * maxTeams + 12));
    ownPool.sort((a, b) => maxOf(b) - maxOf(a));
    if (ownPool.length > ownCap) ownPool = ownPool.slice(0, ownCap);
    if (ownPool.length < minOwn) {
      const inOwn = new Set(ownPool.map(c => String(c.mon.uid)));
      for (const c of ownSorted) {
        if (ownPool.length >= minOwn) break;
        const u = String(c.mon.uid);
        if (!inOwn.has(u)) { ownPool.push(c); inOwn.add(u); }
      }
    }
    const borrowedKeep = friendPool.slice(0, friendQuota);
    let pool = ownPool.concat(borrowedKeep).sort((a, b) => maxOf(b) - maxOf(a));
    const nodeCache = new Map();
    const runCache = new Map();
    const evalCache = new Map();
    const autoSwitch = !save || save.autoSwitch !== false;
    const themeIdx = th => Math.max(0, themes.findIndex(t => t.key === th.key));
    const getNodes = (themeKey, r) => {
      const key = themeKey + '|' + start + '|' + r;
      if (!nodeCache.has(key)) nodeCache.set(key, tUnderBuildNodes(data, themeKey, start, 'under|' + themeKey + '|' + start + '|v1|' + r, save));
      return nodeCache.get(key);
    };
    const engSt = eng.getState();
    const prevSave0 = engSt.save;
    eng.setSave(save);
    let evalCount = 0;
    const teamBase = (team, themeKey) => {
      const uids = team.map(c => String(c.mon.uid));
      return themeKey + '|' + start + '|' + (autoSwitch ? uids.slice().sort().join(',') : uids.join(','));
    };
    const makeCancel = () => {
      const e = new Error('cancelled');
      e.tUnderCancelled = true;
      return e;
    };
    const checkCancel = () => {
      if (opts.shouldStop && opts.shouldStop()) throw makeCancel();
    };
    const nodeSeed = (themeKey, r) => 20261221 + r * 7919 + (themeIdx(themes.find(t => t.key === themeKey) || themes[0]) + 1) * 104729;
    const runOnceGen = function* (team, themeKey, r, prog) {
      checkCancel();
      const rkey = teamBase(team, themeKey) + '|r' + r;
      let floors = runCache.get(rkey);
      if (floors !== undefined)return floors;
      const nodes = getNodes(themeKey, r);
      const pr = prog || {};
      const g = eng.runUnderNodesGen(team, nodes, {
        seed: nodeSeed(themeKey, r),
        save, startFloor: start, level: data.cfg.MAX_LEVEL || 100, autoSwitch,
        shouldStop: opts.shouldStop, progPct: pr.pct
      });
      let rr = g.next();
      while (!rr.done) {
        const v = rr.value || {};
        yield { pct: pr.pct, text: (pr.text || '') + (v.underFloor ? ' · 当前 ' + v.underFloor + ' 层' : '') };
        rr = g.next();
      }
      floors = rr.value.floors;
      runCache.set(rkey, floors);
      return floors;
    };
    const aggregateTeam = (team, themeKey, arr) => {
      let sum = 0, mn = Infinity, mx = -Infinity;
      for (const floors of arr) {
        sum += floors;
        if (floors < mn) mn = floors;
        if (floors > mx) mx = floors;
      }
      const avg = arr.length ? sum / arr.length : 0;
      const friendBonus = team.reduce((m, c) => Math.max(m, +c.friendBonus || 0), 0);
      return { avg, min: mn === Infinity ? 0 : mn, max: mx === -Infinity ? 0 : mx, runs: arr.length, floorsArr: arr, loot: tUnderExpectedLoot(data, themeKey, start, avg, friendBonus) };
    };
    const toWorkerTeam = team => team.map(c => c.proj || c.mon || c);
    // 执行一批独立的 (队伍, 地形, 种子) 模拟任务，返回按顺序排列的到达层数。
    // 有可用 Worker 池时把整批交给 Worker 并行执行（每个任务只传种子与队伍，Worker 端用同一份代码生成节点与模拟）；
    // 没有 Worker 时在当前线程逐个执行，每次 runUnderNodesGen 内部按时间片 yield 进度。
    const planRunBatchGen = function* (tasks, pct0, pct1, text0) {
      checkCancel();
      if (!tasks.length) return [];
      if (opts.workerPool && opts.workerPool.active) {
        const got = yield {
          __underBatch: {
            tasks: tasks.map(t => ({ team: toWorkerTeam(t.team), themeKey: t.themeKey, r: t.r, seed: nodeSeed(t.themeKey, t.r), text: t.text })),
            pct0, pct1, text: text0 || tasks[0].text || '模拟中…'
          }
        };
        for (let k = 0; k < tasks.length; k++) runCache.set(teamBase(tasks[k].team, tasks[k].themeKey) + '|r' + tasks[k].r, got[k]);
        return got;
      }
      const out = [];
      for (let k = 0; k < tasks.length; k++) {
        const t = tasks[k];
        const pct = pct0 != null && pct1 != null ? Math.round(pct0 + (pct1 - pct0) * k / Math.max(1, tasks.length)) : pct0;
        const floors = yield* runOnceGen(t.team, t.themeKey, t.r, { pct, text: t.text || text0 || '' });
        out.push(floors);
      }
      return out;
    };
    const evalTeamGen = function* (team, themeKey, runs, progPct, progText, pctEnd) {
      checkCancel();
      const key = teamBase(team, themeKey) + '|runs' + runs;
      if (evalCache.has(key)) return evalCache.get(key);
      const arr = new Array(runs), tasks = [];
      for (let r = 0; r < runs; r++) {
        const rk = teamBase(team, themeKey) + '|r' + r;
        if (runCache.has(rk)) arr[r] = runCache.get(rk);
        else tasks.push({ team, themeKey, r, text: (progText || '') + '（第 ' + (r + 1) + '/' + runs + ' 次模拟）' });
      }
      if (tasks.length) {
        const got = yield* planRunBatchGen(tasks, progPct, pctEnd != null ? pctEnd : progPct, progText);
        for (let k = 0; k < tasks.length; k++) arr[tasks[k].r] = got[k];
      }
      const out = aggregateTeam(team, themeKey, arr);
      evalCache.set(key, out);
      return out;
    };
    // 一次评估多支队伍（候选比较/替换等）；Worker 模式下把所有缺失的 (队伍,种子) 合并成一个批次并行跑。
    const evalTeamsGen = function* (reqs, progPct, pctEnd, progText) {
      checkCancel();
      const evs = new Array(reqs.length);
      const open = [];
      for (let i = 0; i < reqs.length; i++) {
        const q = reqs[i];
        const key = teamBase(q.team, q.themeKey) + '|runs' + q.runs;
        if (evalCache.has(key)) { evs[i] = evalCache.get(key); continue; }
        const arr = new Array(q.runs);
        for (let r = 0; r < q.runs; r++) {
          const rk = teamBase(q.team, q.themeKey) + '|r' + r;
          if (runCache.has(rk)) arr[r] = runCache.get(rk);
        }
        open.push({ i, q, arr });
      }
      if (!open.length) return evs;
      if (opts.workerPool && opts.workerPool.active) {
        const tasks = [];
        for (const e of open) for (let r = 0; r < e.q.runs; r++) {
          if (e.arr[r] === undefined) tasks.push({
            team: e.q.team, themeKey: e.q.themeKey, r,
            text: (progText || '') + (e.q.label ? '（' + e.q.label : '（') + ' · 第 ' + (r + 1) + '/' + e.q.runs + ' 次模拟）'
          });
        }
        if (tasks.length) yield* planRunBatchGen(tasks, progPct, pctEnd != null ? pctEnd : progPct, progText);
        for (const e of open) {
          for (let r = 0; r < e.q.runs; r++) e.arr[r] = runCache.get(teamBase(e.q.team, e.q.themeKey) + '|r' + r);
          const out = aggregateTeam(e.q.team, e.q.themeKey, e.arr);
          evalCache.set(teamBase(e.q.team, e.q.themeKey) + '|runs' + e.q.runs, out);
          evs[e.i] = out;
        }
        return evs;
      }
      for (const e of open) {
        evs[e.i] = yield* evalTeamGen(e.q.team, e.q.themeKey, e.q.runs, progPct, (progText || '') + (e.q.label ? '（' + e.q.label + '）' : ''));
      }
      return evs;
    };
    try {
      const uidOf = c => String(c.mon.uid);
      const better = (a, b) => a.avg > b.avg + 1e-9 || (Math.abs(a.avg - b.avg) <= 1e-9 && a.loot.money > b.loot.money + 1e-6);
      // 可派遣地形多于当前名额时，先用属性相性快速组建每个地形的探路队伍并模拟 2 次，
      // 再在排名靠前的地形上做完整优化，避免为未选中的地形重复做完整贪心模拟。
      let selectedTargets = allTargets;
      if (allTargets.length > maxTeams) {
        yield { pct: 2, text: '比较 ' + allTargets.length + ' 个可派遣地形…', force: true };
        const probeReqs = [], probeTargets = [];
        for (let ti = 0; ti < allTargets.length; ti++) {
          const tg = allTargets[ti];
          const probeTeam = [], probeUsed = new Set();
          for (let step = 0; step < 3; step++) {
            const pick = pool.filter(c => !probeUsed.has(uidOf(c)) && tUnderTeamOk([...probeTeam, c], data))
              .sort((a, b) => (proxy.get(uidOf(b))?.[tg.theme] ?? -999) - (proxy.get(uidOf(a))?.[tg.theme] ?? -999))[0];
            if (!pick) break;
            probeTeam.push(pick); probeUsed.add(uidOf(pick));
          }
          if (probeTeam.length === 3 && tUnderTeamOk(probeTeam, data)) {
            probeReqs.push({ team: probeTeam, themeKey: tg.theme, runs: 2, label: '槽 ' + (tg.bay + 1) + ' ' + (tUnderThemeZh(tg.theme) || tg.theme) + ' · 地形 ' + (ti + 1) + '/' + allTargets.length });
            probeTargets.push(tg);
          }
        }
        const probeEvs = yield* evalTeamsGen(probeReqs, 2, 8, '比较 ' + allTargets.length + ' 个可派遣地形…');
        evalCount += probeReqs.length;
        const probes = probeTargets.map((tg, k) => ({ target: tg, ev: probeEvs[k] }));
        probes.sort((a, b) => {
          if (Math.abs(b.ev.avg - a.ev.avg) > 1e-9) return b.ev.avg - a.ev.avg;
          return (b.ev.loot.money - a.ev.loot.money) || (a.target.bay - b.target.bay);
        });
        const chosen = probes.slice(0, maxTeams).map(x => x.target);
        if (chosen.length < maxTeams) {
          const chosenBays = new Set(chosen.map(t => t.bay));
          for (const tg of allTargets) {
            if (chosen.length >= maxTeams) break;
            if (!chosenBays.has(tg.bay)) { chosen.push(tg); chosenBays.add(tg.bay); }
          }
        }
        if (chosen.length) {
          const chosenBays = new Set(chosen.map(t => t.bay));
          selectedTargets = allTargets.filter(tg => chosenBays.has(tg.bay));
        } else {
          selectedTargets = allTargets.slice(0, maxTeams);
        }
      }
      const themesPlan = selectedTargets.slice(0, maxTeams).map(tg => ({ ...tg, theme: themeByKey.get(tg.theme) }));
      const slots = themesPlan.map(th => ({ bay: th.bay, phase: th.phase, theme: th.theme, team: [], ev: null }));
      const used = new Set();
      // 好友借出额度：游戏按“同一好友当天已用数量 >= 3 只”锁定该好友其余借出（fl.used 当日有效），
      // 候选池保留该好友全部可用借出，选队时再限制跨队伍合计不超过剩余额度。
      const underUsage = tFriendLendUsage(save, (info && info.nowMs) || Date.now());
      const friendRemain = fid => Math.max(0, 3 - (underUsage.byFriend.get(String(fid)) || 0));
      const borrowOverQuota = teams => {
        const cnt = {};
        for (const team of teams) for (const c of (team || [])) {
          const fid = underUsage.friendOf(uidOf(c));
          if (fid == null) continue;
          cnt[fid] = (cnt[fid] || 0) + 1;
          if (cnt[fid] > friendRemain(fid)) return true;
        }
        return false;
      };
      const slotsWith = (idx, team) => slots.map((o, k) => k === idx ? team : (o.team || []));
      const topFor = (themeKey, n, fixedTeam = [], excludeIdx = -1) => {
        const fixed = (fixedTeam || []).filter((x, k) => k !== excludeIdx);
        return pool.filter(c => !used.has(uidOf(c)) && tUnderTeamOk([...fixed, c], data))
          .sort((a, b) => (proxy.get(uidOf(b))?.[themeKey] ?? -999) - (proxy.get(uidOf(a))?.[themeKey] ?? -999)).slice(0, n);
      };
      // 初始贪心
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        for (let step = 0; step < 3; step++) {
          const short = topFor(s.theme.key, 9, s.team);
          const cands = [];
          for (let ci = 0; ci < short.length; ci++) {
            const c = short[ci];
            if (used.has(uidOf(c))) continue;
            const candTeam = [...s.team, c];
            if (!tUnderTeamOk(candTeam, data)) continue;
            if (borrowOverQuota(slotsWith(i, candTeam))) continue;
            cands.push({ c, team: candTeam });
          }
          if (!cands.length) break;
          const pctG = Math.min(90, Math.round(3 + 60 * (i * 3 + step + 1) / Math.max(1, slots.length * 3)));
          const evs = yield* evalTeamsGen(cands.map((x, k) => ({ team: x.team, themeKey: s.theme.key, runs: runsSearch, label: '候选 ' + (k + 1) + '/' + cands.length })), pctG, pctG, '组建槽 ' + (s.bay + 1) + ' 队伍…');
          evalCount += cands.length;
          let bestC = null, bestRes = null;
          for (let k = 0; k < cands.length; k++) {
            const res = evs[k];
            if (!bestRes || better(res, bestRes)) { bestRes = res; bestC = cands[k].c; }
          }
          if (!bestC) break;
          s.team.push(bestC); used.add(uidOf(bestC)); s.ev = bestRes;
        }
      }
      // 兜底补齐：候选池受限时仍保证每个目标槽位尽量凑满 3 只。
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        while (s.team.length < 3) {
          const fallback = allCands
            .filter(c => !used.has(uidOf(c)))
            .sort((a, b) => (proxy.get(uidOf(b))?.[s.theme.key] ?? -999) - (proxy.get(uidOf(a))?.[s.theme.key] ?? -999));
          let picked = false;
          for (const c of fallback) {
            const candTeam = [...s.team, c];
            if (!tUnderTeamOk(candTeam, data)) continue;
            if (borrowOverQuota(slotsWith(i, candTeam))) continue;
            const pctF = Math.min(90, Math.round(3 + 60 * (i * 3 + s.team.length + 1) / Math.max(1, slots.length * 3)));
            const res = yield* evalTeamGen(candTeam, s.theme.key, runsSearch, pctF,
              '补齐槽 ' + (s.bay + 1) + ' 队伍…');
            evalCount++;
            s.team.push(c); used.add(uidOf(c)); s.ev = res;
            picked = true;
            break;
          }
          if (!picked) break;
        }
      }
      // 局部优化
      const deadline = t0 + budgetMs;
      const progressText = () => '优化中（已评估 ' + evalCount + ' 次）…';
      let improved = true, pass = 0;
      while (improved && pass < 6 && Date.now() < deadline) {
        improved = false; pass++;
        // 单点替换
        for (let i = 0; i < slots.length && Date.now() < deadline; i++) {
          const s = slots[i];
          for (let j = 0; j < s.team.length && Date.now() < deadline; j++) {
            const short = topFor(s.theme.key, 9, s.team, j);
            const cands = [];
            for (let ci = 0; ci < short.length; ci++) {
              const c = short[ci];
              if (s.team.some(x => uidOf(x) === uidOf(c))) continue;
              const candTeam = s.team.map((x, k) => k === j ? c : x);
              if (!tUnderTeamOk(candTeam, data)) continue;
              if (borrowOverQuota(slotsWith(i, candTeam))) continue;
              cands.push({ c, team: candTeam });
            }
            if (!cands.length) continue;
            if (Date.now() > deadline) break;
            const pctO = Math.min(94, Math.round(64 + 30 * Math.min(1, (Date.now() - t0) / budgetMs)));
            const evs = yield* evalTeamsGen(cands.map((x, k) => ({ team: x.team, themeKey: s.theme.key, runs: runsSearch, label: '候选 ' + (k + 1) + '/' + cands.length })), pctO, pctO, progressText() + ' · 替换槽 ' + (s.bay + 1) + ' 第 ' + (j + 1) + ' 只');
            evalCount += cands.length;
            let bestRes = s.ev, bestC = null;
            for (let k = 0; k < cands.length; k++) {
              if (better(evs[k], bestRes)) { bestRes = evs[k]; bestC = cands[k].c; }
            }
            if (bestC) {
              used.delete(uidOf(s.team[j])); used.add(uidOf(bestC));
              s.team[j] = bestC; s.ev = bestRes; improved = true;
            }
          }
        }
        // 跨队交换成员
        for (let i = 0; i < slots.length && Date.now() < deadline; i++) {
          for (let k = i + 1; k < slots.length && Date.now() < deadline; k++) {
            const A = slots[i], B = slots[k];
            for (let j = 0; j < A.team.length && Date.now() < deadline; j++) {
              for (let l = 0; l < B.team.length && Date.now() < deadline; l++) {
                const ta = A.team.map((x, idx) => idx === j ? B.team[l] : x);
                const tb = B.team.map((x, idx) => idx === l ? A.team[j] : x);
                if (!tUnderTeamOk(ta, data) || !tUnderTeamOk(tb, data)) continue;
                if (borrowOverQuota(slots.map((o, idx) => idx === i ? ta : idx === k ? tb : (o.team || [])))) continue;
                const pctX = Math.min(94, Math.round(64 + 30 * Math.min(1, (Date.now() - t0) / budgetMs)));
                const textX = progressText() + ' · 交换槽 ' + (A.bay + 1) + ' / 槽 ' + (B.bay + 1);
                const evs = yield* evalTeamsGen([
                  { team: ta, themeKey: A.theme.key, runs: runsSearch, label: '槽 ' + (A.bay + 1) + ' 第 ' + (j + 1) + ' 只' },
                  { team: tb, themeKey: B.theme.key, runs: runsSearch, label: '槽 ' + (B.bay + 1) + ' 第 ' + (l + 1) + ' 只' }
                ], pctX, pctX, textX);
                const ra = evs[0], rb = evs[1];
                evalCount++;
                const oldSum = A.ev.avg + B.ev.avg, newSum = ra.avg + rb.avg;
                const oldMoney = A.ev.loot.money + B.ev.loot.money, newMoney = ra.loot.money + rb.loot.money;
                if (newSum > oldSum + 1e-9 || (Math.abs(newSum - oldSum) <= 1e-9 && newMoney > oldMoney + 1e-6)) {
                  const tmp = A.team[j]; A.team[j] = B.team[l]; B.team[l] = tmp;
                  A.ev = ra; B.ev = rb; improved = true;
                }
              }
            }
          }
        }
      }
      // 最终复核：按完整 runsFinal 个种子模拟（不因耗时自动降质）；复用搜索阶段已缓存的同种子结果，
      // 未命中种子每次 yield 进度（含当前层数），令长任务可被取消、界面持续响应。
      const finalTeams = [];
      const reviewSlots = slots.filter(s => s.team.length === 3 && tUnderTeamOk(s.team, data));
      const reviewTasks = [];
      for (let i = 0; i < reviewSlots.length; i++) {
        const s = reviewSlots[i];
        for (let r = 0; r < runsFinal; r++) {
          const rk = teamBase(s.team, s.theme.key) + '|r' + r;
          if (!runCache.has(rk)) {
            reviewTasks.push({
              team: s.team, themeKey: s.theme.key, r,
              text: '复核第 ' + (i + 1) + '/' + reviewSlots.length + ' 队（第 ' + (r + 1) + '/' + runsFinal + ' 次模拟）…'
            });
          }
        }
      }
      if (reviewSlots.length) yield { pct: 96, text: '复核第 1/' + reviewSlots.length + ' 队（复用已有模拟，共 ' + reviewTasks.length + ' 次待补）…', force: true };
      if (reviewTasks.length) yield* planRunBatchGen(reviewTasks, 96, 99, '复核队伍…');
      for (const s of reviewSlots) {
        const arr = [];
        for (let r = 0; r < runsFinal; r++) arr.push(runCache.get(teamBase(s.team, s.theme.key) + '|r' + r));
        finalTeams.push({ ...s, ev: aggregateTeam(s.team, s.theme.key, arr) });
      }
      finalTeams.sort((a, b) => a.bay - b.bay || b.ev.avg - a.ev.avg);
      const totalFloors = finalTeams.reduce((s, x) => s + x.ev.avg, 0);
      const sumLoot = { money: 0, shards: 0, geodes: [0, 0, 0, 0, 0], items: 0, fossils: 0, plates: 0 };
      for (const x of finalTeams) {
        const l = x.ev.loot;
        sumLoot.money += l.money; sumLoot.shards += l.shards; sumLoot.items += l.items; sumLoot.fossils += l.fossils; sumLoot.plates += l.plates;
        for (let t = 0; t < 5; t++) sumLoot.geodes[t] += l.geodes[t];
      }
      return {
        teams: finalTeams.map(s => ({
          bay: s.bay, phase: s.phase, theme: s.theme, team: s.team, avg: s.ev.avg, min: s.ev.min, max: s.ev.max, runs: s.ev.runs, loot: s.ev.loot
        })),
        totalFloors, totalLoot: sumLoot, start, runsSearch, runsFinal, elapsed: Date.now() - t0, evalCount, info, candidates: allCands.length
      };
    } catch (e) {
      if (e && e.tUnderCancelled) {
        return {
          teams: [], totalFloors: 0,
          totalLoot: { money: 0, shards: 0, geodes: [0, 0, 0, 0, 0], items: 0, fossils: 0, plates: 0 },
          start, runsSearch, runsFinal, elapsed: Date.now() - t0, evalCount, info, candidates: allCands.length,
          cancelled: true, error: '已取消规划。'
        };
      }
      throw e;
    } finally {
      eng.setSave(prevSave0);
    }
  }
  // Worker 内执行单个 (队伍, 地形, 种子) 任务：节点生成与模拟都复用同一份函数源码，结果与主线程逐位一致。
  function tUnderRunTask(eng, data, state, msg) {
    const themeKey = msg.themeKey, r = msg.r;
    const startFloor = msg.startFloor != null ? msg.startFloor : (state.startFloor != null ? state.startFloor : 1);
    const autoSwitch = msg.autoSwitch != null ? msg.autoSwitch : state.autoSwitch !== false;
    const k = themeKey + '|' + startFloor + '|' + r;
    let nodes = state.nodeCache.get(k);
    if (!nodes) {
      nodes = tUnderBuildNodes(data, themeKey, startFloor, 'under|' + themeKey + '|' + startFloor + '|v1|' + r, state.save);
      state.nodeCache.set(k, nodes);
    }
    const res = eng.runUnderNodes(msg.team, nodes, {
      seed: msg.seed, save: state.save, startFloor,
      level: (data.cfg && data.cfg.MAX_LEVEL) || 100, autoSwitch
    });
    return res.floors;
  }
  // 拼装 Blob Worker 源码：只用被测代码自身的函数源码 + 配置常量，避免手工维护第二份模拟逻辑。
  function tUnderWorkerSrc() {
    const parts = [
      'const T_UNDER_THEME_ZH = ' + JSON.stringify(T_UNDER_THEME_ZH) + ';',
      'const T_UNDER_THEME_TYPES_ZH = ' + JSON.stringify(T_UNDER_THEME_TYPES_ZH) + ';',
      'const T_UNDER_REGIONS = ' + JSON.stringify(T_UNDER_REGIONS) + ';',
      'let __SAVE__ = {};',
      'function readSave() { return __SAVE__; }',
      'const state = { save: {}, data: null, eng: null, nodeCache: new Map(), startFloor: 1, autoSwitch: true };'
    ];
    const fns = [tUnderThemeZh, tUnderThemeTypesZh, tUnderRegionDone, tUnderWildMaxDex, tUnderPools, tUnderThemes,
      tUnderRankInfo, tUnderLevel, tUnderStatMult, tBlocHash, tBlocRng, tUnderBuildNodes,
      tIsBorrowedMon, tAllOwnedMons, tBuildLearnAll, tMakeEngine, tUnderRunTask];
    for (const fn of fns) parts.push(fn.toString());
    parts.push(
      'self.onmessage = function (ev) {\n' +
      '  var msg = ev.data || {};\n' +
      '  if (msg.type === \'init\') {\n' +
      '    try {\n' +
      '      __SAVE__ = msg.save || {};\n' +
      '      state.save = __SAVE__;\n' +
      '      state.startFloor = msg.startFloor != null ? msg.startFloor : 1;\n' +
      '      state.autoSwitch = msg.autoSwitch !== false;\n' +
      '      state.data = msg.data;\n' +
      '      state.eng = tMakeEngine(msg.data, msg.data.chart, tBuildLearnAll(msg.data));\n' +
      '      state.nodeCache = new Map();\n' +
      '      self.postMessage({ id: msg.id, ok: true });\n' +
      '    } catch (e) { self.postMessage({ id: msg.id, ok: false, error: String(e && (e.stack || e.message) || e) }); }\n' +
      '    return;\n' +
      '  }\n' +
      '  if (msg.type === \'run\') {\n' +
      '    try { self.postMessage({ id: msg.id, ok: true, floors: tUnderRunTask(state.eng, state.data, state, msg) }); }\n' +
      '    catch (e) { self.postMessage({ id: msg.id, ok: false, error: String(e && (e.stack || e.message) || e) }); }\n' +
      '  }\n' +
      '};'
    );
    return parts.join('\n');
  }
  function tUnderPoolRunAll(pool, tasks, onDone, shouldStop) {
    return new Promise((resolve, reject) => {
      const workers = pool.workers || [];
      const total = tasks.length;
      const results = new Array(total);
      if (!total) { resolve(results); return; }
      let remaining = total, cancelled = false;
      const cancel = () => {
        if (cancelled) return; cancelled = true;
        try { pool.destroy(); } catch (e) {}
        const err = new Error('cancelled'); err.tUnderCancelled = true;
        reject(err);
      };
      if (shouldStop && shouldStop()) { cancel(); return; }
      if (!workers.length) { const err = new Error('no worker'); reject(err); return; }
      const poll = setInterval(() => { if (shouldStop && shouldStop()) cancel(); }, 80);
      const stopAll = err => {
        if (cancelled) return; cancelled = true;
        clearInterval(poll);
        try { pool.destroy(); } catch (e) {}
        reject(err);
      };
      for (let wi = 0; wi < workers.length; wi++) {
        const mine = [];
        for (let k = wi; k < total; k += workers.length) mine.push(k);
        let chain = Promise.resolve();
        for (const k of mine) {
          chain = chain.then(() => {
            if (cancelled) return;
            if (shouldStop && shouldStop()) { cancel(); return; }
            const t = tasks[k];
            return workers[wi].call({
              type: 'run', team: t.team, themeKey: t.themeKey, r: t.r, seed: t.seed,
              startFloor: t.startFloor != null ? t.startFloor : pool.startFloor,
              autoSwitch: t.autoSwitch != null ? t.autoSwitch : pool.autoSwitch
            }).then(m => {
              if (cancelled) return;
              results[k] = m.floors;
              remaining--;
              if (onDone) { try { onDone(k, m.floors); } catch (e) {} }
              if (remaining === 0) { clearInterval(poll); resolve(results); }
            });
          });
        }
        chain.catch(err => stopAll(err));
      }
    });
  }
  // 创建 Worker 池。任何环境不支持（无 Worker/Blob、CSP 拦截、初始化超时）都返回 active:false 的池，调用方回退主线程。
  let tUnderWorkerBroken = false;
  function tUnderWorkerPool(data, save, startFloor, autoSwitch) {
    return new Promise(resolve => {
      const pool = { active: false, size: 0, workers: [], startFloor: startFloor == null ? 1 : startFloor, autoSwitch: autoSwitch !== false, runAll: null, destroy: () => {} };
      try {
        if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL === 'undefined' || !URL.createObjectURL) { resolve(pool); return; }
        const url = URL.createObjectURL(new Blob([tUnderWorkerSrc()], { type: 'text/javascript' }));
        const n = Math.max(1, Math.min(4, (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2));
        // 只传模拟需要的字段；legends 里有函数（地图条件），无法结构化克隆，JSON 往返去掉即可。
        const payloadData = {
          species: data.species, moves: data.moves, chart: data.chart, evo: data.evo, cfg: data.cfg,
          statusMoves: data.statusMoves, statusCaps: data.statusCaps,
          legends: data.legends ? JSON.parse(JSON.stringify(data.legends)) : null
        };
        let settled = false;
        const created0 = [];
        const failAll = () => {
          if (settled) { created0.forEach(w => { try { w.close(); } catch (e) {} }); return; }
          settled = true; clearTimeout(timer);
          try { URL.revokeObjectURL(url); } catch (e) {}
          resolve(pool);
        };
        const makeWorker = () => new Promise((res, rej) => {
          let w;
          try { w = new Worker(url); } catch (e) { rej(e); return; }
          const callbacks = new Map();
          let seq = 0, dead = false;
          const failAllCallbacks = err => {
            dead = true;
            for (const cb of callbacks.values()) { try { cb.fail(err); } catch (e) {} }
            callbacks.clear();
          };
          const api = {
            raw: w,
            call(msg) {
              return new Promise((ok, fail) => {
                if (dead) { fail(new Error('worker dead')); return; }
                const id = ++seq;
                callbacks.set(id, { ok, fail });
                try { w.postMessage({ ...msg, id }); } catch (e) { callbacks.delete(id); fail(e); }
              });
            },
            close() { dead = true; try { w.terminate(); } catch (e) {} }
          };
          w.onmessage = ev => {
            const m = ev.data || {};
            const cb = callbacks.get(m.id);
            if (!cb) return;
            callbacks.delete(m.id);
            if (m.ok) cb.ok(m); else cb.fail(new Error(m.error || 'worker error'));
          };
          w.onerror = e => { try { if (e && e.preventDefault) e.preventDefault(); } catch (x) {} failAllCallbacks((e && e.message) || new Error('worker error')); };
          w.onmessageerror = e => failAllCallbacks(new Error('worker message error'));
          api.call({ type: 'init', data: payloadData, save, startFloor: pool.startFloor, autoSwitch: pool.autoSwitch }).then(() => res(api), err => { api.close(); rej(err); });
        });
        const timer = setTimeout(failAll, 4000);
        Promise.all(Array.from({ length: n }, makeWorker)).then(list => {
          if (settled) { list.forEach(w => { try { w.close(); } catch (e) {} }); return; }
          settled = true; clearTimeout(timer);
          created0.push(...list);
          pool.active = true; pool.size = list.length; pool.workers = list;
          pool.runAll = (tasks, onDone, shouldStop) => tUnderPoolRunAll(pool, tasks, onDone, shouldStop);
          pool.destroy = () => {
            settled = true;
            for (const w of list) { try { w.close(); } catch (e) {} }
            pool.workers = [];
            pool.active = false;
            try { URL.revokeObjectURL(url); } catch (e) {}
          };
          resolve(pool);
        }).catch(failAll);
      } catch (e) {
        try { pool.destroy(); } catch (x) {}
        resolve(pool);
      }
    });
  }
  // 执行规划器 yield 出来的一批模拟任务（Worker 并行；不可用或失败时回退主线程时间分片）。
  async function tUnderRunBatch(batch, ctx, report) {
    const tasks = batch.tasks || [];
    const total = tasks.length;
    if (!total) return [];
    if (ctx.shouldStop && ctx.shouldStop()) { const e = new Error('cancelled'); e.tUnderCancelled = true; throw e; }
    const pctOf = done => batch.pct0 != null && batch.pct1 != null ? Math.round(batch.pct0 + (batch.pct1 - batch.pct0) * done / total) : batch.pct0;
    if (ctx.workerPool && ctx.workerPool.active) {
      try {
        return await ctx.workerPool.runAll(tasks, k => {
          const t = tasks[k];
          report({ pct: pctOf(k + 1), text: (batch.text || '模拟计算中…') + '（已完成 ' + (k + 1) + '/' + total + ' 次模拟' + (t && t.text ? '：' + t.text : '') + '）', force: false });
        }, ctx.shouldStop);
      } catch (e) {
        if (e && e.tUnderCancelled) throw e;
        try { ctx.workerPool.destroy(); } catch (x) {}
        ctx.workerPool.active = false;
        if (ctx.onWorkerFail) { try { ctx.onWorkerFail(e); } catch (x) {} }
        report({ pct: batch.pct0, text: (batch.text || '') + '（后台并行不可用，改用主线程）…', force: true });
      }
    }
    return await tUnderRunBatchMain(tasks, batch, ctx, report);
  }
  async function tUnderRunBatchMain(tasks, batch, ctx, report) {
    const eng = ctx.eng, data = ctx.data, startFloor = ctx.startFloor, autoSwitch = ctx.autoSwitch, shouldStop = ctx.shouldStop;
    const nodeCache = ctx.nodeCache || (ctx.nodeCache = new Map());
    const out = [];
    let lastYield = Date.now(), lastReport = 0;
    const pctAt = f => batch.pct0 != null && batch.pct1 != null ? Math.round(batch.pct0 + (batch.pct1 - batch.pct0) * f) : batch.pct0;
    for (let k = 0; k < tasks.length; k++) {
      const t = tasks[k];
      const sf = t.startFloor != null ? t.startFloor : startFloor;
      const asw = t.autoSwitch != null ? t.autoSwitch : autoSwitch;
      const nk = t.themeKey + '|' + sf + '|' + t.r;
      let nodes = nodeCache.get(nk);
      if (!nodes) {
        nodes = tUnderBuildNodes(data, t.themeKey, sf, 'under|' + t.themeKey + '|' + sf + '|v1|' + t.r, ctx.save);
        nodeCache.set(nk, nodes);
      }
      const g = eng.runUnderNodesGen(t.team, nodes, {
        seed: t.seed, save: ctx.save, startFloor: sf,
        level: (data.cfg && data.cfg.MAX_LEVEL) || 100, autoSwitch: asw, shouldStop
      });
      let rr = g.next();
      while (!rr.done) {
        const pv = rr.value || {}, now = Date.now();
        if (pv.underFloor != null && now - lastReport >= 70) {
          report({ pct: pctAt((k + 0.5) / Math.max(1, tasks.length)), text: (t.text || batch.text || '') + ' · 当前 ' + pv.underFloor + ' 层', force: false });
          lastReport = now;
        }
        if (now - lastYield >= 12) { await tYield(); lastYield = Date.now(); }
        rr = g.next();
      }
      out.push(rr.value && rr.value.floors != null ? rr.value.floors : rr.value);
      report({ pct: pctAt((k + 1) / Math.max(1, tasks.length)), text: (t.text || batch.text || '') + '（' + (k + 1) + '/' + tasks.length + '）', force: false });
    }
    return out;
  }
  async function tUnderDriveAsync(gen, onProgress, ctx) {
    let r, input, lastYield = Date.now(), lastReport = 0;
    const report = v => {
      const now = Date.now();
      if (v && v.text && onProgress && (v.force || now - lastReport >= 70)) { onProgress(v); lastReport = now; }
    };
    let pending = null;
    while (true) {
      if (pending) { r = pending; pending = null; } else r = gen.next(input);
      input = undefined;
      if (r.done) return r.value;
      const v = r.value, now = Date.now();
      if (v && v.__underBatch) {
        try {
          input = await tUnderRunBatch(v.__underBatch, ctx || {}, report);
        } catch (e) {
          // 把取消异常送回生成器，让它走自身的 catch/finally（恢复引擎存档等）。
          if (e && e.tUnderCancelled) {
            const r2 = gen.throw(e);
            if (r2.done) return r2.value;
            pending = r2;
            continue;
          }
          throw e;
        }
        lastYield = Date.now();
        continue;
      }
      if (v && v.text) report(v);
      if (now - lastYield >= 12) { await tYield(); lastYield = Date.now(); }
    }
  }
  function tUnderLootText(l) {
    if (!l) return '';
    const g = (l.geodes || []).map((n, i) => n > 0.05 ? T_UNDER_GEODE_ZH[i] + '地鼠核≈' + (Math.round(n * 10) / 10) : '').filter(Boolean).join('、');
    return [
      '金币≈' + Math.round(l.money || 0),
      '碎片≈' + Math.round(l.shards || 0),
      l.items > 0.05 ? '道具≈' + (Math.round(l.items * 10) / 10) : '',
      l.plates > 0.05 ? '石板≈' + (Math.round(l.plates * 10) / 10) : '',
      l.fossils > 0.05 ? '化石≈' + (Math.round(l.fossils * 10) / 10) : '',
      g
    ].filter(Boolean).join(' · ');
  }
  function tUnderSumLoot(teams) {
    const sumLoot = { money: 0, shards: 0, geodes: [0, 0, 0, 0, 0], items: 0, fossils: 0, plates: 0 };
    for (const x of teams || []) {
      const l = (x && x.loot) || {};
      sumLoot.money += +l.money || 0;
      sumLoot.shards += +l.shards || 0;
      sumLoot.items += +l.items || 0;
      sumLoot.fossils += +l.fossils || 0;
      sumLoot.plates += +l.plates || 0;
      for (let i = 0; i < 5; i++) sumLoot.geodes[i] += +(l.geodes && l.geodes[i]) || 0;
    }
    return sumLoot;
  }
  // 校验已保存的地下方案：借用宝可梦今日被占用（其他模式/地下已用/派出）或好友已不再借出时移除对应队伍。
  function tUnderPruneResult(R, save, data, nowMs, friends) {
    if (!R || !Array.isArray(R.teams) || !R.teams.length || !save || !data) return { result: R, removed: 0, invalid: [] };
    const info = tUnderInfo(save, data, nowMs == null ? Date.now() : nowMs);
    const usage = tFriendLendUsage(save, info.nowMs);
    const plannedByFriend = new Map();
    let friendUids = null;
    if (Array.isArray(friends)) {
      friendUids = new Set();
      for (const fr of friends) {
        if (!fr || fr.status !== 'accepted' || fr.uid == null) continue;
        for (const b of (Array.isArray(fr.lend) ? fr.lend : [])) {
          if (b && b.id != null && b.u != null) friendUids.add('f:' + String(fr.uid) + ':' + String(b.u));
        }
      }
    }
    const invalid = [];
    const keep = [];
    for (const team of R.teams) {
      const members = Array.isArray(team && team.team) ? team.team : [];
      const bad = new Set();
      let outTeam = team;
      if (members.length !== 3 || !tUnderTeamOk(members, data)) bad.add('队伍不满足地下规则');
      if (team && team.bay != null) {
        const bb = (info.bays || []).find(b => +b.bay === +team.bay);
        const tk = String((team.theme && team.theme.key) || '');
        if (!bb) bad.add('slot' + team.bay);
        else if (team.phase === 'now') {
          if (bb.active || String(bb.theme || '') !== tk) bad.add('slot' + team.bay);
        } else if (team.phase === 'future') {
          const expect = bb.active ? bb.afterTheme : bb.theme;
          if (String(expect || '') !== tk) bad.add('slot' + team.bay);
          else if (!bb.active) outTeam = { ...team, phase: 'now' };
        } else bad.add('slot' + team.bay);
      }
      for (const c of members) {
        const uid = String(c && c.mon ? (c.mon.uid == null ? '' : c.mon.uid) : '');
        if (!uid) { bad.add('无效成员'); continue; }
        const borrowed = !!(c && (c.borrowed || (c.mon && c.mon.lent) || uid.startsWith('f:')));
        if (info.used.has(uid) || info.slotUids.has(uid)) bad.add(uid);
        if (borrowed) {
          if (usage.blocked(uid)) bad.add(uid);
          const fid = usage.friendOf(uid);
          if (fid != null) {
            const total = (usage.byFriend.get(fid) || 0) + (plannedByFriend.get(fid) || 0);
            if (total >= 3) bad.add(uid);
          }
          if (friendUids && !friendUids.has(uid)) bad.add(uid);
        }
      }
      if (bad.size) { invalid.push({ team, uids: [...bad] }); continue; }
      for (const c of members) {
        const uid = String(c && c.mon ? (c.mon.uid == null ? '' : c.mon.uid) : '');
        const borrowed = !!(c && (c.borrowed || (c.mon && c.mon.lent) || uid.startsWith('f:')));
        if (!borrowed) continue;
        const fid = usage.friendOf(uid);
        if (fid != null) plannedByFriend.set(fid, (plannedByFriend.get(fid) || 0) + 1);
      }
      keep.push(outTeam);
    }
    if (!invalid.length) {
      const changed = keep.some((t, i) => t !== R.teams[i]);
      if (!changed) return { result: R, removed: 0, invalid: [] };
      return { result: { ...R, teams: keep }, removed: 0, invalid: [] };
    }
    if (!keep.length) return { result: null, removed: invalid.length, invalid };
    const result = {
      ...R,
      teams: keep,
      totalFloors: keep.reduce((s, t) => s + (+t.avg || 0), 0),
      totalLoot: tUnderSumLoot(keep)
    };
    return { result, removed: invalid.length, invalid };
  }
  const T_UNDER_RESULT_KEY = 'pctool-under-result-v1';
  const T_UNDER_RULE_VERSION = 4;
  function tUnderTimeText(ms) {
    if (!ms) return '';
    const d = new Date(+ms), p = n => String(n).padStart(2, '0');
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function tUnderSlimResult(R) {
    if (!R || !Array.isArray(R.teams)) return null;
    return {
      teams: R.teams.map(t => ({
        bay: t.bay, phase: t.phase,
        theme: { key: t.theme && t.theme.key, zh: t.theme && t.theme.zh, types: (t.theme && t.theme.types) || [], typesZh: (t.theme && t.theme.typesZh) || '' },
        team: (t.team || []).map(c => ({
          mon: c.mon, proj: c.proj || { level: c.mon && c.mon.level }, actualLevel: c.actualLevel, needTrain: c.needTrain, awayNote: c.awayNote || '',
          borrowed: !!(c.borrowed || (c.mon && c.mon.lent)), friendName: c.friendName || '', friendBonus: +c.friendBonus || 0
        })),
        avg: t.avg, min: t.min, max: t.max, runs: t.runs, loot: t.loot
      })),
      totalFloors: R.totalFloors, totalLoot: R.totalLoot, start: R.start, runsSearch: R.runsSearch, runsFinal: R.runsFinal,
      ruleVersion: T_UNDER_RULE_VERSION,
      elapsed: R.elapsed, evalCount: R.evalCount, candidates: R.candidates, savedAt: R.savedAt || Date.now()
    };
  }
  function tSaveUnderResult(R) {
    try {
      const slim = tUnderSlimResult(R);
      if (slim) localStorage.setItem(T_UNDER_RESULT_KEY, JSON.stringify(slim));
      else localStorage.removeItem(T_UNDER_RESULT_KEY);
    } catch (e) {}
  }
  function tLoadUnderResult() {
    try {
      const raw = localStorage.getItem(T_UNDER_RESULT_KEY);
      if (!raw) return null;
      const R = JSON.parse(raw);
      if (!R || !Array.isArray(R.teams) || !R.teams.length) return null;
      if (R.ruleVersion !== T_UNDER_RULE_VERSION) { localStorage.removeItem(T_UNDER_RESULT_KEY); return null; }
      return R;
    } catch (e) { return null; }
  }
  function tUnderSummaryHtml(R, data) {
    if (!R) return '';
    if (R.error) return '<div class="pct-team-msg">' + esc(R.error) + '</div>';
    if (!R.teams || !R.teams.length) return '<div class="pct-team-msg">没有找到合适的队伍。</div>';
    let h = '<div class="pct-card active" style="margin-bottom:6px"><div class="pct-row"><span class="pct-name">今日地下通道方案（按槽位地形）</span>'
      + '<span class="pct-pill ok">' + R.teams.length + ' 队 · 平均 ' + (Math.round(R.totalFloors * 10) / 10) + ' 层</span></div>'
      + '<div class="pct-sub" style="margin-top:2px">' + esc('从第 ' + R.start + ' 层出发 · 每队 ' + (R.runsSearch ? R.runsSearch + ' 次搜索模拟 + ' : '') + R.runsFinal + ' 次随机模拟复核 · 用时 ' + (Math.round(R.elapsed / 100) / 10) + ' 秒'
        + (R.savedAt ? ' · 配队于 ' + tUnderTimeText(R.savedAt) : '')) + '</div>'
      + '<div class="pct-sub" style="margin-top:2px">' + esc('合计预期收益：' + tUnderLootText(R.totalLoot)) + '</div></div>';
    R.teams.forEach((t, i) => {
      const infos = (t.team || []).map(c => tCandInfo(c, data));
      const slotLabel = t.bay != null
        ? '槽 ' + (+t.bay + 1) + (t.phase === 'future' ? ' · 回收后可派' : ' · 现在可派')
        : '#' + (i + 1);
      h += '<div class="pct-card" style="margin-bottom:6px">'
        + '<div class="pct-row"><span class="pct-name">' + esc(slotLabel) + ' · ' + esc(t.theme.zh) + '（' + esc(t.theme.typesZh) + '）</span>'
        + '<span class="pct-pill ' + (t.avg >= 100 ? 'ok' : 'warn') + '">平均 ' + (Math.round(t.avg * 10) / 10) + ' 层</span></div>'
        + '<div class="pct-sub" style="margin-top:2px">' + esc('最差 ' + t.min + ' 层 / 最好 ' + t.max + ' 层 · ' + t.runs + ' 次模拟') + '</div>'
        + (() => {
          const borrow = (t.team || []).find(c => c.borrowed || (c.mon && c.mon.lent));
          if (!borrow) return '';
          const fp = borrow.friendBonus > 0 ? Math.round(borrow.friendBonus * 100) : 0;
          return '<div class="pct-sub" style="margin-top:2px">' + esc('借用：' + (borrow.friendName || '好友') + (fp ? ' · 地下掉落 +' + fp + '%' : '')) + '</div>';
        })()
        + '<div class="pct-sub" style="margin-top:2px">' + esc('预期收益：' + tUnderLootText(t.loot)) + '</div>'
        + '<div class="pct-team-chips" style="margin-top:5px">' + tTeamChipsHtml(infos, false) + '</div></div>';
    });
    return h;
  }

  function tBlocEstimate(c, boss, data, eng) {
    return tBlocEstimateImpl(c, boss, data, eng);
  }
  function tBlocEstimateImpl(c, boss, data, eng) {
    const proj = c.proj || c.mon;
    const st = eng.statsOf(proj);
    if (!st) return 0;
    const mv = eng.bestMove(proj, boss.types) || { type: 'normal', cat: 'phys', power: 50 };
    const cat = mv.cat === 'spec' ? 'spa' : 'atk';
    const def = cat === 'spa' ? boss.stats.spd : boss.stats.def;
    const L = Math.min(100, proj.level);
    const types = data.species[proj.id]?.types || [];
    const stab = types.includes(mv.type) ? 1.5 : 1;
    const eff = Math.max(0.25, tBlocRawEff(data, mv.type, boss.types));
    return tBlocBaseDmg(L, mv.power, st[cat], def) * stab * eff;
  }
  function tBlocPlan(team, data, eng, today, save, keepEvents = true) {
    return tWithBlocCtx(eng, save, () => tBlocPlanImpl(team, data, eng, today, save, keepEvents));
  }
  function tBlocPlanImpl(team, data, eng, today, save, keepEvents = true) {
    const B = tBlocConfig(data);
    if (!today || !team || !team.length) return null;
    const bossId = today.boss;
    if (!data.species?.[bossId]) return null;
    const steps = tBlocSteps(data, today.taste);
    const runsToday = save?.bloc?.played === today.day ? (+save.bloc.runs || 1) : 0;
    const seedStr = today.day + '|' + team.map(c => String(c.mon.uid)).join() + (runsToday ? '|' + (runsToday + 1) : '');
    const rng = tBlocRng(tBlocHash(seedStr));
    const bossMoves = (B.MOVES && B.MOVES[bossId] && B.MOVES[bossId].length) ? B.MOVES[bossId] : ['tackle'];
    let bossMoveIdx = Math.floor(rng() * bossMoves.length);
    let stage = 0;
    let boss = tBlocBossAt(data, bossId, 0, today.taste);
    let bossHp = boss.hp;
    const events = [];
    const Q = team.length;
    const bossSp = data.species[bossId];
    const members = team.map((c, i) => {
      const proj = c.proj || c.mon;
      const st = eng.statsOf(proj);
      const mv = eng.bestMove(proj, bossSp.types) || { key: 'struggle', type: 'normal', cat: 'phys', power: 50, acc: 100 };
      const cat = mv.cat === 'spec' ? 'spa' : 'atk';
      const L = Math.min(100, proj.level);
      const types = data.species[proj.id]?.types || [];
      const stab = types.includes(mv.type) ? 1.5 : 1;
      const max = eng.maxHp(proj);
      return { c, proj, st, mv, cat, L, stab, max, hp: max, ko: null, hit: 0.3 + i * (B.HIT_S || 1.1) / Q, sp: (B.SPECIAL_S || 12) * (0.35 + 0.65 * i / Q) };
    });
    const aliveOf = () => members.filter(m => m.ko == null);
    const bossInterval = () => (B.BOSS_S || 5) / (today.taste === 'spe' ? 1 + (B.LIKE ?? 0.2) : 1);
    let totalDmg = 0, bossNext = bossInterval(), lastTime = 0;
    const dmgToBoss = (now, m, mult) => {
      const def = m.cat === 'atk' ? boss.stats.def : boss.stats.spd;
      const crit = rng() < 1 / 16;
      const roll = 0.85 + 0.15 * rng();
      const eff = Math.max(0.25, tBlocRawEff(data, m.mv.type, boss.types));
      const base = tBlocBaseDmg(m.L, m.mv.power, m.st[m.cat], def);
      const dmg = Math.round(base * m.stab * eff * roll * (crit ? 1.5 : 1) * mult * (B.TEAM_K ?? 1));
      let overflow = dmg;
      for (; overflow >= bossHp && stage < steps.length - 1;) {
        overflow -= bossHp;
        stage++;
        boss = tBlocBossAt(data, bossId, stage, today.taste);
        bossHp = boss.hp;
        events.push([now, 'rise', stage]);
      }
      bossHp = Math.max(0, bossHp - overflow);
      totalDmg += dmg;
      return { dmg, crit };
    };
    const bossAttack = (now, alive) => {
      const key = bossMoves[bossMoveIdx++ % bossMoves.length];
      const mv = data.moves[key] || { type: 'normal', cat: 'phys' };
      const power = eng.movePower ? eng.movePower(key) : (mv.power || 50);
      const spread = (B.SPREAD || []).includes(key);
      const targets = spread ? alive.slice() : [alive[Math.floor(rng() * alive.length)]];
      const stabB = bossSp.types.includes(mv.type) ? 1.5 : 1;
      const res = [];
      for (const t of targets) {
        const atk = mv.cat === 'spec' ? boss.stats.spa : boss.stats.atk;
        const def = mv.cat === 'spec' ? t.st.spd : t.st.def;
        const eff = tBlocRawEff(data, mv.type, data.species[t.proj.id]?.types || []);
        const roll = 0.85 + 0.15 * rng();
        const dmg = Math.round(tBlocBaseDmg(boss.level, power, atk, def) * stabB * eff * roll * (spread ? (B.SPREAD_X ?? 0.5) : 1) * (B.BOSS_K ?? 1));
        t.hp = Math.max(0, t.hp - dmg);
        if (!t.hp) t.ko = now;
        res.push([members.indexOf(t), dmg, t.hp ? 0 : 1]);
      }
      events.push([now, 'boss', key, res]);
      bossNext = now + bossInterval();
    };
    for (let guard = 0; guard < 20000; guard++) {
      const alive = aliveOf();
      if (!alive.length) break;
      let now = bossNext, act = null, actType = '';
      for (const m of alive) {
        if (m.sp < now) { now = m.sp; act = m; actType = 'sp'; }
        if (m.hit < now) { now = m.hit; act = m; actType = 'hit'; }
      }
      if (now >= (B.RIPOSTE_S || 150)) break;
      if (!act || actType === 'boss') {
        bossAttack(now, alive);
        lastTime = now;
        continue;
      }
      if (actType === 'sp') {
        const r = dmgToBoss(now, act, B.SPECIAL_X ?? 3);
        events.push([now, 'sp', members.indexOf(act), r.dmg]);
        act.sp = now + (B.SPECIAL_S || 12);
        act.hit = Math.max(act.hit, now + 1);
      } else {
        const r = dmgToBoss(now, act, 1);
        events.push([now, 'hit', members.indexOf(act), r.dmg, r.crit ? 1 : 0]);
        act.hit = now + (B.HIT_S || 1.1) * (0.92 + 0.16 * rng());
      }
      lastTime = now;
    }
    const loot = tBlocLoot(data, today, stage);
    const allKo = aliveOf().length === 0;
    return {
      kind: 'bloc', step: stage, pct: boss.hp ? bossHp / boss.hp : 0, dmg: totalDmg,
      got: loot.got, rb: loot.rb, items: loot.items,
      dur: allKo ? lastTime : (B.RIPOSTE_S || 150), allKo,
      moves: members.map(m => m.mv.key), hpMax: members.map(m => m.max),
      events: keepEvents ? events : undefined, seedStr, runsToday, bossId, taste: today.taste,
      bossName: tNameOf(bossId, data), stageName: tBlocStepName(data, today.taste, stage)
    };
  }
  function tBlocCandidates(save, data, eng, today) {
    if (!save || !today) return [];
    return tWithBlocCtx(eng, save, () => tEventCandidates(save, data.cfg.MAX_LEVEL || 100, null, data, eng)).filter(c => {
      const link = save.link;
      if (!link) return true;
      return tNativeRegion(c.mon.reg || 'kanto') !== tNativeRegion(link.to);
    });
  }
  function tBlocScore(res) {
    if (!res) return -Infinity;
    return res.step * 2 + (1 - res.pct) + Math.min(0.0001, res.dmg / 1e9);
  }
  function tBlocSearchTeam(cands, data, eng, today, save, opts) {
    return tWithBlocCtx(eng, save, () => tBlocSearchTeamImpl(cands, data, eng, today, save, opts));
  }
  function tBlocSearchTeamImpl(cands, data, eng, today, save, opts) {
    const B = tBlocConfig(data);
    if (!cands || !cands.length || !today) return [];
    const o = opts || {};
    const t0 = Date.now();
    const budget = Math.max(800, +o.budgetMs || 4500);
    const timeUp = () => Date.now() - t0 > budget;
    const report = (pct, text) => { if (typeof o.onProgress === 'function') o.onProgress({ pct, text }); };
    cands = tFilterSearchCands(cands, data, o.startUids);
    const size = Math.min(B.TEAM || 10, cands.length);
    const boss0 = tBlocBossAt(data, today.boss, 0, today.taste);
    const estByUid = new Map();
    for (const c of cands) estByUid.set(String(c.mon.uid), tBlocEstimate(c, boss0, data, eng));
    const sorted = [...cands].sort((a, b) => estByUid.get(String(b.mon.uid)) - estByUid.get(String(a.mon.uid)) || b.proj.level - a.proj.level);
    const hpOf = c => eng.maxHp(c.proj || c.mon) || 0;
    const pool = [];
    const addPool = (arr, n) => { for (const c of arr) { if (pool.length >= 64 || n <= 0) break; if (pool.includes(c)) continue; pool.push(c); n--; } };
    addPool(sorted, 52);
    addPool([...cands].sort((a, b) => hpOf(b) - hpOf(a)), 8);
    for (const u of (o.startUids || [])) {
      const c = cands.find(x => String(x.mon.uid) === String(u));
      if (c && !pool.includes(c) && pool.length < 70) pool.push(c);
    }
    const planOf = arr => tBlocPlan(arr, data, eng, today, save, false);
    const scOf = arr => tBlocScore(planOf(arr));
    const canAdd = (team, c) => {
      if (!c) return false;
      if (team.some(x => String(x.mon.uid) === String(c.mon.uid))) return false;
      return tCanAddEventMember(team, c, 0, data);
    };
    function greedy(initial, label) {
      const chosen = initial.slice();
      while (chosen.length < size) {
        let best = null, bestSc = -Infinity;
        for (const c of pool) {
          if (!canAdd(chosen, c)) continue;
          if (timeUp() && best) break;
          const sc = tBlocScore(planOf([...chosen, c]));
          if (sc > bestSc) { bestSc = sc; best = c; }
        }
        if (!best) break;
        chosen.push(best);
        report(10 + Math.round(45 * chosen.length / size), label + ' ' + chosen.length + '/' + size);
      }
      return chosen;
    }
    function optimizeOrder(team, basePct) {
      if (team.length <= 1) return team;
      let bestTeam = team.slice(), bestScore = scOf(bestTeam);
      // 初始顺序：按估算从高到低
      const byEst = [...bestTeam].sort((a, b) => estByUid.get(String(b.mon.uid)) - estByUid.get(String(a.mon.uid)));
      let estScore = scOf(byEst);
      if (estScore > bestScore) { bestTeam = byEst; bestScore = estScore; }
      for (let pass = 0; pass < 2 && !timeUp(); pass++) {
        let changed = false;
        // 相邻交换
        for (let i = 0; i < bestTeam.length - 1 && !timeUp(); i++) {
          const sw = bestTeam.slice();
          const tmp = sw[i]; sw[i] = sw[i + 1]; sw[i + 1] = tmp;
          const sc = scOf(sw);
          if (sc > bestScore) { bestTeam = sw; bestScore = sc; changed = true; }
        }
        // 任意交换
        for (let i = 0; i < bestTeam.length && !timeUp(); i++) {
          for (let j = i + 1; j < bestTeam.length && !timeUp(); j++) {
            const sw = bestTeam.slice();
            const tmp = sw[i]; sw[i] = sw[j]; sw[j] = tmp;
            const sc = scOf(sw);
            if (sc > bestScore) { bestTeam = sw; bestScore = sc; changed = true; }
          }
        }
        // 插入移动（保持其余相对顺序）
        for (let i = 0; i < bestTeam.length && !timeUp(); i++) {
          for (let j = 0; j < bestTeam.length && !timeUp(); j++) {
            if (i === j) continue;
            const tmp = bestTeam.slice();
            const [x] = tmp.splice(i, 1);
            tmp.splice(j, 0, x);
            const sc = scOf(tmp);
            if (sc > bestScore) { bestTeam = tmp; bestScore = sc; changed = true; }
          }
        }
        if (!changed) break;
        report(basePct + pass * 3, '调整出手顺序…');
      }
      return bestTeam;
    }
    // 起点：常规贪心 + 当前阵容起点
    let bestTeam = greedy([], '构建推荐');
    let bestScore = scOf(bestTeam);
    const startCands = [];
    for (const u of (o.startUids || [])) {
      const c = cands.find(x => String(x.mon.uid) === String(u));
      if (c && canAdd(startCands, c)) startCands.push(c);
    }
    if (startCands.length) {
      const seeded = startCands.length < size ? greedy(startCands, '当前阵容补全') : startCands;
      const sd = optimizeOrder(seeded, 58);
      const sc = scOf(sd);
      if (sc > bestScore) { bestTeam = sd; bestScore = sc; }
    }
    bestTeam = optimizeOrder(bestTeam, 58);
    bestScore = scOf(bestTeam);
    // 成员单换：用池中未上场的候选逐个尝试
    report(68, '替换优化…');
    for (let pass = 0; pass < 2 && !timeUp(); pass++) {
      let changed = false;
      for (let slot = 0; slot < bestTeam.length && !timeUp(); slot++) {
        const others = bestTeam.filter((_, i) => i !== slot);
        for (const c of pool) {
          if (bestTeam.some(x => String(x.mon.uid) === String(c.mon.uid))) continue;
          if (!canAdd(others, c)) continue;
          if (timeUp()) break;
          const trial = bestTeam.slice();
          trial[slot] = c;
          const sc = scOf(trial);
          if (sc > bestScore + 1e-12) {
            bestTeam = optimizeOrder(trial, 72);
            bestScore = scOf(bestTeam);
            changed = true;
            break;
          }
        }
        report(68 + Math.round(20 * (pass + (slot + 1) / bestTeam.length) / 2), '替换优化 第' + (pass + 1) + '轮');
      }
      if (!changed) break;
    }
    report(96, '整理结果…');
    return bestTeam;
  }
  function tBlocOdds(team, data, eng, today, save) {
    return tWithBlocCtx(eng, save, () => tBlocOddsImpl(team, data, eng, today, save));
  }
  function tBlocOddsImpl(team, data, eng, today, save) {
    const res = tBlocPlan(team, data, eng, today, save, false);
    if (res) {
      res.kind = 'bloc';
      res.bossName = tNameOf(today.boss, data);
      res.stageName = tBlocStepName(data, today.taste, res.step);
    }
    return res;
  }

  function tAdventureLevel(save, data) {
    const lvls = (save && save.mons || []).map(m => +m.level || 0);
    const min = Number(data?.cfg?.ROAMING?.MIN_LEVEL) || 1;
    const max = Math.max(min, lvls.length ? Math.max(...lvls) : 0);
    return Math.min(data?.cfg?.MAX_LEVEL || 100, max);
  }
  // 天气超级团体战：6 只同时出战，首领每次被命中会反击；累计 8 次命中后清零并释放全体 Burst
  function tWeatherBoss(zone, team, eng, data, level, save) {
    const z = (zone && zone.weatherRaid) ? zone : tWeatherZoneByKey(zone?.key) || zone;
    if (!z) return null;
    const setup = tLegendSetup(z, 0, team, eng, data, save || null);
    if (!setup) return null;
    return setup;
  }
  function tWeatherMemberStats(team, boss, eng, baseCache) {
    return team.map(c => ({ c, proj: c.proj || c.mon || c }));
  }
  function tWeatherHit(member, base, boss, random) { return 0; }
  function tWeatherFightOnce(team, boss, eng, stats, random) {
    return eng.runOne(team, boss.setup);
  }
  function tWeatherSim(team, boss, eng, data, baseCache) {
    const r = eng.runOne(team, boss.setup);
    return { win: r.win, roundsKill: r.rounds, roundsDie: r.rounds, rounds: r.rounds, dealt: boss.hp - r.bossHp, raw: r };
  }
  function tWeatherEvaluate(team, zone, eng, data, profiles, baseCache, save) {
    if (!team || !team.length) return -1;
    const z = (zone && zone.weatherRaid) ? zone : tWeatherZoneByKey(zone?.key) || zone;
    const setup = tLegendSetup(z, 0, team, eng, data, save || null);
    if (!setup) return 0;
    const runs = 10;
    let wins = 0, roundsSum = 0, bossHpSum = 0;
    for (let i = 0; i < runs; i++) {
      const r = eng.runOne(team, setup.setup);
      if (r.win) { wins++; roundsSum += r.rounds; }
      bossHpSum += r.bossMax ? r.bossHp / r.bossMax : 1;
    }
    const wr = wins / runs;
    const rounds = wins ? roundsSum / wins : 0;
    const dealt = 1 - bossHpSum / runs;
    if (!wr) return dealt * 0.8;
    return 2 + (200 - rounds) / 200 - (1 - wr) * 2;
  }
  function tSearchWeatherTeam(cands, zone, eng, data, preset = 'balanced', size = 6, save, opts = null) {
    const o = opts || {};
    const z = (zone && zone.weatherRaid) ? zone : tWeatherZoneByKey(zone?.key) || zone;
    if (!z || !data.species?.[z.id]) return [];
    const gen = tBattleSearchGen({
      kind: 'weather', zone: z, tier: 0, eng, data, save, size, cands,
      startUids: o.startUids || [], baselineUids: o.baselineUids || [], budgetMs: o.budgetMs, onProgress: o.onProgress
    });
    const result = tSearchDriveSync(gen, o.onProgress);
    return result && result.team ? result.team : (Array.isArray(result) ? result : []);
  }
  async function tSearchWeatherTeamAsync(cands, zone, eng, data, preset = 'balanced', size = 6, save, opts = null) {
    const o = opts || {};
    const z = (zone && zone.weatherRaid) ? zone : tWeatherZoneByKey(zone?.key) || zone;
    if (!z || !data.species?.[z.id]) return [];
    const gen = tBattleSearchGen({
      kind: 'weather', zone: z, tier: 0, eng, data, save, size, cands,
      startUids: o.startUids || [], baselineUids: o.baselineUids || [], budgetMs: o.budgetMs, onProgress: o.onProgress
    });
    const result = await tSearchDriveAsync(gen, o.onProgress);
    return result && result.team ? result.team : (Array.isArray(result) ? result : []);
  }
  function tWeatherOdds(zone, team, eng, data, save, runs = 300, seeds = null) {
    const z = (zone && zone.weatherRaid) ? zone : tWeatherZoneByKey(zone?.key) || zone;
    const setup = tLegendSetup(z, 0, team, eng, data, save);
    if (!setup || !team.length) return null;
    let wins = 0, roundsSum = 0;
    const n = Math.max(1, Math.round(runs || 1));
    for (let i = 0; i < n; i++) {
      const r = eng.runOne(team, setup.setup, seeds ? seeds[i % seeds.length] : undefined);
      if (r.win) { wins++; roundsSum += r.rounds; }
    }
    return {
      wins, runs: n, winChance: wins / n,
      rounds: wins ? Math.round(roundsSum / wins * 10) / 10 : 0,
      pCatch: null
    };
  }
  async function tWeatherOddsAsync(zone, team, eng, data, save, runs = 300, opts = null) {
    const z = (zone && zone.weatherRaid) ? zone : tWeatherZoneByKey(zone?.key) || zone;
    const setup = tLegendSetup(z, 0, team, eng, data, save);
    if (!setup || !team.length) return null;
    const onProgress = opts && opts.onProgress;
    const seeds = opts && opts.seeds;
    let wins = 0, roundsSum = 0;
    const n = Math.max(1, Math.round(runs || 1));
    for (let i = 0; i < n; i++) {
      if (i && i % 20 === 0) {
        if (onProgress) onProgress({ pct: 95 + Math.round(4 * i / n), text: '模拟 ' + i + '/' + n + ' 场…' });
        await tYield();
      }
      const r = eng.runOne(team, setup.setup, seeds ? seeds[i % seeds.length] : undefined);
      if (r.win) { wins++; roundsSum += r.rounds; }
    }
    return {
      wins, runs: n, winChance: wins / n,
      rounds: wins ? Math.round(roundsSum / wins * 10) / 10 : 0,
      pCatch: null
    };
  }

  /* ---------------- 传说战选择与命名 ---------------- */
  let tZhCache = null;
  const FORM_NAME_ZH = {
    '67801': '雌性', '66901': '黄花', '66902': '橙花', '66903': '蓝花', '66904': '白花',
    '67001': '黄花', '67002': '橙花', '67003': '蓝花', '67004': '白花',
    '67101': '黄花', '67102': '橙花', '67103': '蓝花', '67104': '白花',
    '71001': '小尺寸', '71002': '大尺寸', '71003': '特大尺寸', '71101': '小尺寸', '71102': '大尺寸', '71103': '特大尺寸',
    '66601': '群岛花纹', '66602': '大陆花纹', '66603': '优雅花纹', '66604': '华丽花纹', '66605': '花园花纹',
    '66606': '荒野花纹', '66607': '冰雪花纹', '66608': '丛林花纹', '66609': '海洋花纹', '66610': '现代花纹',
    '66611': '季风花纹', '66612': '大洋花纹', '66613': '球球花纹', '66614': '极地花纹', '66615': '河川花纹',
    '66616': '沙尘花纹', '66617': '热带草原花纹', '66618': '太阳花纹', '66619': '雪原花纹',
    '67601': '心形发型', '67602': '星形发型', '67603': '菱形发型', '67604': '淑女发型', '67605': '贵妇发型',
    '67606': '绅士发型', '67607': '女王发型', '67608': '歌舞伎发型', '67609': '法老发型',
    '17201': '刺刺耳', '42101': '晴天形态', '55001': '蓝条纹', '55501': '达摩模式', '68101': '刀剑形态',
    '35101': '太阳形态', '35102': '雨天形态', '35103': '雪云形态', '38601': '攻击形态', '38602': '防御形态', '38603': '速度形态',
    '41201': '砂衣', '41202': '垃圾衣', '41301': '砂衣', '41302': '垃圾衣', '42201': '东海', '42301': '东海',
    '48701': '起源形态', '49201': '天空形态', '64601': '暗黑形态', '64602': '焰白形态',
    '64101': '灵兽形态', '64201': '灵兽形态', '64501': '灵兽形态', '64801': '舞步形态', '72001': '解放形态',
    '52101': '雌性', '59201': '雌性', '59301': '雌性', '66801': '雌性'
  };
  // 游戏语言包可能因运行环境隔离而读不到 window.I18N_DATA；内置 721 个中文名兜底。
  const ZH_NAME_FALLBACK = {
    "1": "妙蛙种子", "2": "妙蛙草", "3": "妙蛙花", "4": "小火龙", "5": "火恐龙", "6": "喷火龙",
    "7": "杰尼龟", "8": "卡咪龟", "9": "水箭龟", "10": "绿毛虫", "11": "铁甲蛹", "12": "巴大蝶",
    "13": "独角虫", "14": "铁壳蛹", "15": "大针蜂", "16": "波波", "17": "比比鸟", "18": "大比鸟",
    "19": "小拉达", "20": "拉达", "21": "烈雀", "22": "大嘴雀", "23": "阿柏蛇", "24": "阿柏怪",
    "25": "皮卡丘", "26": "雷丘", "27": "穿山鼠", "28": "穿山王", "29": "尼多兰", "30": "尼多娜",
    "31": "尼多后", "32": "尼多朗", "33": "尼多力诺", "34": "尼多王", "35": "皮皮", "36": "皮可西",
    "37": "六尾", "38": "九尾", "39": "胖丁", "40": "胖可丁", "41": "超音蝠", "42": "大嘴蝠",
    "43": "走路草", "44": "臭臭花", "45": "霸王花", "46": "派拉斯", "47": "派拉斯特", "48": "毛球",
    "49": "摩鲁蛾", "50": "地鼠", "51": "三地鼠", "52": "喵喵", "53": "猫老大", "54": "可达鸭",
    "55": "哥达鸭", "56": "猴怪", "57": "火暴猴", "58": "卡蒂狗", "59": "风速狗", "60": "蚊香蝌蚪",
    "61": "蚊香君", "62": "蚊香泳士", "63": "凯西", "64": "勇基拉", "65": "胡地", "66": "腕力",
    "67": "豪力", "68": "怪力", "69": "喇叭芽", "70": "口呆花", "71": "大食花", "72": "玛瑙水母",
    "73": "毒刺水母", "74": "小拳石", "75": "隆隆石", "76": "隆隆岩", "77": "小火马", "78": "烈焰马",
    "79": "呆呆兽", "80": "呆壳兽", "81": "小磁怪", "82": "三合一磁怪", "83": "大葱鸭", "84": "嘟嘟",
    "85": "嘟嘟利", "86": "小海狮", "87": "白海狮", "88": "臭泥", "89": "臭臭泥", "90": "大舌贝",
    "91": "刺甲贝", "92": "鬼斯", "93": "鬼斯通", "94": "耿鬼", "95": "大岩蛇", "96": "催眠貘",
    "97": "引梦貘人", "98": "大钳蟹", "99": "巨钳蟹", "100": "霹雳电球", "101": "顽皮雷弹", "102": "蛋蛋",
    "103": "椰蛋树", "104": "卡拉卡拉", "105": "嘎啦嘎啦", "106": "飞腿郎", "107": "快拳郎", "108": "大舌头",
    "109": "瓦斯弹", "110": "双弹瓦斯", "111": "独角犀牛", "112": "钻角犀兽", "113": "吉利蛋", "114": "蔓藤怪",
    "115": "袋兽", "116": "墨海马", "117": "海刺龙", "118": "角金鱼", "119": "金鱼王", "120": "海星星",
    "121": "宝石海星", "122": "魔墙人偶", "123": "飞天螳螂", "124": "迷唇姐", "125": "电击兽", "126": "鸭嘴火兽",
    "127": "凯罗斯", "128": "肯泰罗", "129": "鲤鱼王", "130": "暴鲤龙", "131": "拉普拉斯", "132": "百变怪",
    "133": "伊布", "134": "水伊布", "135": "雷伊布", "136": "火伊布", "137": "多边兽", "138": "菊石兽",
    "139": "多刺菊石兽", "140": "化石盔", "141": "镰刀盔", "142": "化石翼龙", "143": "卡比兽", "144": "急冻鸟",
    "145": "闪电鸟", "146": "火焰鸟", "147": "迷你龙", "148": "哈克龙", "149": "快龙", "150": "超梦",
    "151": "梦幻", "152": "菊草叶", "153": "月桂叶", "154": "大竺葵", "155": "火球鼠", "156": "火岩鼠",
    "157": "火暴兽", "158": "小锯鳄", "159": "蓝鳄", "160": "大力鳄", "161": "尾立", "162": "大尾立",
    "163": "咕咕", "164": "猫头夜鹰", "165": "芭瓢虫", "166": "安瓢虫", "167": "圆丝蛛", "168": "阿利多斯",
    "169": "叉字蝠", "170": "灯笼鱼", "171": "电灯怪", "172": "皮丘", "173": "皮宝宝", "174": "宝宝丁",
    "175": "波克比", "176": "波克基古", "177": "天然雀", "178": "天然鸟", "179": "咩利羊", "180": "茸茸羊",
    "181": "电龙", "182": "美丽花", "183": "玛力露", "184": "玛力露丽", "185": "树才怪", "186": "蚊香蛙皇",
    "187": "毽子草", "188": "毽子花", "189": "毽子棉", "190": "长尾怪手", "191": "向日种子", "192": "向日花怪",
    "193": "蜻蜻蜓", "194": "乌波", "195": "沼王", "196": "太阳伊布", "197": "月亮伊布", "198": "黑暗鸦",
    "199": "呆呆王", "200": "梦妖", "201": "未知图腾", "202": "果然翁", "203": "麒麟奇", "204": "榛果球",
    "205": "佛烈托斯", "206": "土龙弟弟", "207": "天蝎", "208": "大钢蛇", "209": "布鲁", "210": "布鲁皇",
    "211": "千针鱼", "212": "巨钳螳螂", "213": "壶壶", "214": "赫拉克罗斯", "215": "狃拉", "216": "熊宝宝",
    "217": "圈圈熊", "218": "熔岩虫", "219": "熔岩蜗牛", "220": "小山猪", "221": "长毛猪", "222": "太阳珊瑚",
    "223": "铁炮鱼", "224": "章鱼桶", "225": "信使鸟", "226": "巨翅飞鱼", "227": "盔甲鸟", "228": "戴鲁比",
    "229": "黑鲁加", "230": "刺龙王", "231": "小小象", "232": "顿甲", "233": "多边兽２型", "234": "惊角鹿",
    "235": "图图犬", "236": "无畏小子", "237": "战舞郎", "238": "迷唇娃", "239": "电击怪", "240": "鸭嘴宝宝",
    "241": "大奶罐", "242": "幸福蛋", "243": "雷公", "244": "炎帝", "245": "水君", "246": "幼基拉斯",
    "247": "沙基拉斯", "248": "班基拉斯", "249": "洛奇亚", "250": "凤王", "251": "时拉比", "252": "木守宫",
    "253": "森林蜥蜴", "254": "蜥蜴王", "255": "火稚鸡", "256": "力壮鸡", "257": "火焰鸡", "258": "水跃鱼",
    "259": "沼跃鱼", "260": "巨沼怪", "261": "土狼犬", "262": "大狼犬", "263": "蛇纹熊", "264": "直冲熊",
    "265": "刺尾虫", "266": "甲壳茧", "267": "狩猎凤蝶", "268": "盾甲茧", "269": "毒粉蛾", "270": "莲叶童子",
    "271": "莲帽小童", "272": "乐天河童", "273": "橡实果", "274": "长鼻叶", "275": "狡猾天狗", "276": "傲骨燕",
    "277": "大王燕", "278": "长翅鸥", "279": "大嘴鸥", "280": "拉鲁拉丝", "281": "奇鲁莉安", "282": "沙奈朵",
    "283": "溜溜糖球", "284": "雨翅蛾", "285": "蘑蘑菇", "286": "斗笠菇", "287": "懒人獭", "288": "过动猿",
    "289": "请假王", "290": "土居忍士", "291": "铁面忍者", "292": "脱壳忍者", "293": "咕妞妞", "294": "吼爆弹",
    "295": "爆音怪", "296": "幕下力士", "297": "铁掌力士", "298": "露力丽", "299": "朝北鼻", "300": "向尾喵",
    "301": "优雅猫", "302": "勾魂眼", "303": "大嘴娃", "304": "可可多拉", "305": "可多拉", "306": "波士可多拉",
    "307": "玛沙那", "308": "恰雷姆", "309": "落雷兽", "310": "雷电兽", "311": "正电拍拍", "312": "負电拍拍",
    "313": "电萤虫", "314": "甜甜萤", "315": "毒蔷薇", "316": "溶食兽", "317": "吞食兽", "318": "利牙鱼",
    "319": "巨牙鲨", "320": "吼吼鲸", "321": "吼鲸王", "322": "呆火驼", "323": "喷火驼", "324": "煤炭龟",
    "325": "跳跳猪", "326": "噗噗猪", "327": "晃晃斑", "328": "大颚蚁", "329": "超音波幼虫", "330": "沙漠蜻蜓",
    "331": "刺球仙人掌", "332": "梦歌仙人掌", "333": "青绵鸟", "334": "七夕青鸟", "335": "猫鼬斩", "336": "饭匙蛇",
    "337": "月石", "338": "太阳岩", "339": "泥泥鳅", "340": "鲶鱼王", "341": "龙虾小兵", "342": "铁螯龙虾",
    "343": "天秤偶", "344": "念力土偶", "345": "触手百合", "346": "摇篮百合", "347": "太古羽虫", "348": "太古盔甲",
    "349": "丑丑鱼", "350": "美纳斯", "351": "飘浮泡泡", "352": "变隐龙", "353": "怨影娃娃", "354": "诅咒娃娃",
    "355": "夜巡灵", "356": "彷徨夜灵", "357": "热带龙", "358": "风铃铃", "359": "阿勃梭鲁", "360": "小果然",
    "361": "雪童子", "362": "冰鬼护", "363": "海豹球", "364": "海魔狮", "365": "帝牙海狮", "366": "珍珠贝",
    "367": "猎斑鱼", "368": "樱花鱼", "369": "古空棘鱼", "370": "爱心鱼", "371": "宝贝龙", "372": "甲壳龙",
    "373": "暴飞龙", "374": "铁哑铃", "375": "金属怪", "376": "巨金怪", "377": "雷吉洛克", "378": "雷吉艾斯",
    "379": "雷吉斯奇鲁", "380": "拉帝亚斯", "381": "拉帝欧斯", "382": "盖欧卡", "383": "固拉多", "384": "烈空坐",
    "385": "基拉祈", "386": "代欧奇希斯", "387": "草苗龟", "388": "树林龟", "389": "土台龟", "390": "小火焰猴",
    "391": "猛火猴", "392": "烈焰猴", "393": "波加曼", "394": "波皇子", "395": "帝王拿波", "396": "姆克儿",
    "397": "姆克鸟", "398": "姆克鹰", "399": "大牙狸", "400": "大尾狸", "401": "圆法师", "402": "音箱蟀",
    "403": "小猫怪", "404": "勒克猫", "405": "伦琴猫", "406": "含羞苞", "407": "罗丝雷朵", "408": "头盖龙",
    "409": "战槌龙", "410": "盾甲龙", "411": "护城龙", "412": "结草儿", "413": "结草贵妇", "414": "绅士蛾",
    "415": "三蜜蜂", "416": "蜂女王", "417": "帕奇利兹", "418": "泳圈鼬", "419": "浮潜鼬", "420": "樱花宝",
    "421": "樱花儿", "422": "无壳海兔", "423": "海兔兽", "424": "双尾怪手", "425": "飘飘球", "426": "随风球",
    "427": "卷卷耳", "428": "长耳兔", "429": "梦妖魔", "430": "乌鸦头头", "431": "魅力喵", "432": "东施喵",
    "433": "铃铛响", "434": "臭鼬噗", "435": "坦克臭鼬", "436": "铜镜怪", "437": "青铜钟", "438": "盆才怪",
    "439": "魔尼尼", "440": "小福蛋", "441": "聒噪鸟", "442": "花岩怪", "443": "圆陆鲨", "444": "尖牙陆鲨",
    "445": "烈咬陆鲨", "446": "小卡比兽", "447": "利欧路", "448": "路卡利欧", "449": "沙河马", "450": "河马兽",
    "451": "钳尾蝎", "452": "龙王蝎", "453": "不良蛙", "454": "毒骷蛙", "455": "尖牙笼", "456": "荧光鱼",
    "457": "霓虹鱼", "458": "小球飞鱼", "459": "雪笠怪", "460": "暴雪王", "461": "玛狃拉", "462": "自爆磁怪",
    "463": "大舌舔", "464": "超甲狂犀", "465": "巨蔓藤", "466": "电击魔兽", "467": "鸭嘴炎兽", "468": "波克基斯",
    "469": "远古巨蜓", "470": "叶伊布", "471": "冰伊布", "472": "天蝎王", "473": "象牙猪", "474": "多边兽乙型",
    "475": "艾路雷朵", "476": "大朝北鼻", "477": "黑夜魔灵", "478": "雪妖女", "479": "洛托姆", "480": "由克希",
    "481": "艾姆利多", "482": "亚克诺姆", "483": "帝牙卢卡", "484": "帕路奇亚", "485": "席多蓝恩", "486": "雷吉奇卡斯",
    "487": "骑拉帝纳", "488": "克雷色利亚", "489": "霏欧纳", "490": "玛纳霏", "491": "达克莱伊", "492": "谢米",
    "493": "阿尔宙斯", "494": "比克提尼", "495": "藤藤蛇", "496": "青藤蛇", "497": "君主蛇", "498": "暖暖猪",
    "499": "炒炒猪", "500": "炎武王", "501": "水水獭", "502": "双刃丸", "503": "大剑鬼", "504": "探探鼠",
    "505": "步哨鼠", "506": "小约克", "507": "哈约克", "508": "长毛狗", "509": "扒手猫", "510": "酷豹",
    "511": "花椰猴", "512": "花椰猿", "513": "爆香猴", "514": "爆香猿", "515": "冷水猴", "516": "冷水猿",
    "517": "食梦梦", "518": "梦梦蚀", "519": "豆豆鸽", "520": "咕咕鸽", "521": "高傲雉鸡", "522": "斑斑马",
    "523": "雷电斑马", "524": "石丸子", "525": "地幔岩", "526": "庞岩怪", "527": "滚滚蝙蝠", "528": "心蝙蝠",
    "529": "螺钉地鼠", "530": "龙头地鼠", "531": "差不多娃娃", "532": "搬运小匠", "533": "铁骨土人", "534": "修建老匠",
    "535": "圆蝌蚪", "536": "蓝蟾蜍", "537": "蟾蜍王", "538": "投摔鬼", "539": "打击鬼", "540": "虫宝包",
    "541": "宝包茧", "542": "保姆虫", "543": "百足蜈蚣", "544": "车轮球", "545": "蜈蚣王", "546": "木棉球",
    "547": "风妖精", "548": "百合根娃娃", "549": "裙儿小姐", "550": "野蛮鲈鱼", "551": "黑眼鳄", "552": "混混鳄",
    "553": "流氓鳄", "554": "火红不倒翁", "555": "达摩狒狒", "556": "沙铃仙人掌", "557": "石居蟹", "558": "岩殿居蟹",
    "559": "滑滑小子", "560": "头巾混混", "561": "象征鸟", "562": "哭哭面具", "563": "迭失棺", "564": "原盖海龟",
    "565": "肋骨海龟", "566": "始祖小鸟", "567": "始祖大鸟", "568": "破破袋", "569": "灰尘山", "570": "索罗亚",
    "571": "索罗亚克", "572": "泡沫栗鼠", "573": "奇诺栗鼠", "574": "哥德宝宝", "575": "哥德小童", "576": "哥德小姐",
    "577": "单卵细胞球", "578": "双卵细胞球", "579": "人造细胞卵", "580": "鸭宝宝", "581": "舞天鹅", "582": "迷你冰",
    "583": "多多冰", "584": "双倍多多冰", "585": "四季鹿", "586": "萌芽鹿", "587": "电飞鼠", "588": "盖盖虫",
    "589": "骑士蜗牛", "590": "哎呀球菇", "591": "败露球菇", "592": "轻飘飘", "593": "胖嘟嘟", "594": "保姆曼波",
    "595": "电电虫", "596": "电蜘蛛", "597": "种子铁球", "598": "坚果哑铃", "599": "齿轮儿", "600": "齿轮组",
    "601": "齿轮怪", "602": "麻麻小鱼", "603": "麻麻鳗", "604": "麻麻鳗鱼王", "605": "小灰怪", "606": "大宇怪",
    "607": "烛光灵", "608": "灯火幽灵", "609": "水晶灯火灵", "610": "牙牙", "611": "斧牙龙", "612": "双斧战龙",
    "613": "喷嚏熊", "614": "冻原熊", "615": "几何雪花", "616": "小嘴蜗", "617": "敏捷虫", "618": "泥巴鱼",
    "619": "功夫鼬", "620": "师父鼬", "621": "赤面龙", "622": "泥偶小人", "623": "泥偶巨人", "624": "驹刀小兵",
    "625": "劈斩司令", "626": "爆炸头水牛", "627": "毛头小鹰", "628": "勇士雄鹰", "629": "秃鹰丫头", "630": "秃鹰娜",
    "631": "熔蚁兽", "632": "铁蚁", "633": "单首龙", "634": "双首暴龙", "635": "三首恶龙", "636": "燃烧虫",
    "637": "火神蛾", "638": "勾帕路翁", "639": "代拉基翁", "640": "毕力吉翁", "641": "龙卷云", "642": "雷电云",
    "643": "莱希拉姆", "644": "捷克罗姆", "645": "土地云", "646": "酋雷姆", "647": "凯路迪欧", "648": "美洛耶塔",
    "649": "盖诺赛克特", "650": "哈力栗", "651": "胖胖哈力", "652": "布里卡隆", "653": "火狐狸", "654": "长尾火狐",
    "655": "妖火红狐", "656": "呱呱泡蛙", "657": "呱头蛙", "658": "甲贺忍蛙", "659": "掘掘兔", "660": "掘地兔",
    "661": "小箭雀", "662": "火箭雀", "663": "烈箭鹰", "664": "粉蝶虫", "665": "粉蝶蛹", "666": "彩粉蝶",
    "667": "小狮狮", "668": "火炎狮", "669": "花蓓蓓", "670": "花叶蒂", "671": "花洁夫人", "672": "坐骑小羊",
    "673": "坐骑山羊", "674": "顽皮熊猫", "675": "霸道熊猫", "676": "多丽米亚", "677": "妙喵", "678": "超能妙喵",
    "679": "独剑鞘", "680": "双剑鞘", "681": "坚盾剑怪", "682": "粉香香", "683": "芳香精", "684": "绵绵泡芙",
    "685": "胖甜妮", "686": "好啦鱿", "687": "乌贼王", "688": "龟脚脚", "689": "龟足巨铠", "690": "垃垃藻",
    "691": "毒藻龙", "692": "铁臂枪虾", "693": "钢炮臂虾", "694": "伞电蜥", "695": "光电伞蜥", "696": "宝宝暴龙",
    "697": "怪颚龙", "698": "冰雪龙", "699": "冰雪巨龙", "700": "仙子伊布", "701": "摔角鹰人", "702": "咚咚鼠",
    "703": "小碎钻", "704": "黏黏宝", "705": "黏美儿", "706": "黏美龙", "707": "钥圈儿", "708": "小木灵",
    "709": "朽木妖", "710": "南瓜精", "711": "南瓜怪人", "712": "冰宝", "713": "冰岩怪", "714": "嗡蝠",
    "715": "音波龙", "716": "哲尔尼亚斯", "717": "伊裴尔塔尔", "718": "基格尔德", "719": "蒂安希", "720": "胡帕",
    "721": "波尔凯尼恩"
  };
  function tZhNames() {
    if (tZhCache) return tZhCache;
    let pack = null;
    try {
      const packs = window.I18N_DATA || {};
      pack = packs['zh-Hans'] || packs['zh-Hant'];
    } catch (e) {}
    if (!pack?.pokemon) return ZH_NAME_FALLBACK;
    const out = { ...ZH_NAME_FALLBACK };
    for (const [k, v] of Object.entries(pack.pokemon)) out[k] = Array.isArray(v) ? v[0] : v;
    tZhCache = out;
    return out;
  }
  function tNameOf(id, data) {
    const sp = data && data.species && data.species[id];
    const zh = tZhNames();
    if (sp && sp.formBase) {
      const baseZh = zh[sp.formBase] || (data.species[sp.formBase] && data.species[sp.formBase].name) || ('#' + sp.formBase);
      if (sp.mega) {
        const slug = sp.slug || '';
        if (/-primal$/.test(slug)) return '原始' + baseZh;
        const mx = /-mega(?:-([xy]))?$/.exec(slug);
        if (mx) return '超级' + baseZh + (mx[1] ? mx[1].toUpperCase() : '');
        return '超级' + baseZh;
      }
      const label = FORM_NAME_ZH[id];
      return label ? baseZh + '（' + label + '）' : baseZh;
    }
    return zh[id] || LEGEND_FIXED_NAMES[id] || ROAM_NAMES[id] || (data && data.species?.[id]?.name) || ('#' + id);
  }
  function tZoneIsMega(data, zone) {
    return !!(zone && (data?.legends?.megaZones || []).some(x => x.id === zone.id));
  }
  function tOwnsRoamLegend(save, zone, data) {
    if (!save || !zone || !zone.roam) return false;
    const id = +zone.id;
    for (const m of ownMonsForLuck(save)) {
      if (!m) continue;
      const mid = +m.id;
      const sp = data?.species?.[mid];
      if (mid === id || (sp && +sp.formBase === id)) return true;
    }
    return false;
  }
  function tFindZone(data, id) {
    if (id == null) return null;
    if (+id === 493) return tWbZone();
    const zones = [...(data.legends?.megaZones || []), ...(data.legends?.zones || []), ...(data.legends?.roamZones || [])];
    let z = zones.find(x => x.id === +id);
    if (z) return z;
    const fb = data.species?.[id]?.formBase;
    if (fb) z = zones.find(x => x.id === fb);
    return z || null;
  }
  function tZoneList(data, save) {
    const out = [];
    const all = [...(data.legends?.zones || []), ...(data.legends?.roamZones || [])];
    for (const z of all) {
      const name = tNameOf(z.id, data);
      const baseId = data.species?.[z.id]?.formBase || z.id;
      const baseName = tNameOf(baseId, data);
      const regionKey = tNativeRegion(z.region);
      const regionZh = REGION_ZH[regionKey] || regionKey;
      const zroam = !!z.roam;
      const zcaught = zroam && tOwnsRoamLegend(save, z, data);
      const leaf = zroam ? (zcaught ? '游走（已捕获 · 固定）' : '游走') : (z.mega ? '超级' : '固定');
      out.push({
        zone: z, id: z.id, name, baseId, baseName, regionKey, regionZh,
        level: z.level ?? data.cfg.MAX_LEVEL,
        search: [name, baseName, data.species?.[z.id]?.name, data.species?.[baseId]?.name, regionKey, regionZh, 'Lv' + (z.level ?? data.cfg.MAX_LEVEL), z.id, leaf].filter(Boolean).join(' ').toLowerCase(),
        leaf
      });
    }
    return out;
  }
  function tZoneTiers(zone, data, save) {
    if (!zone) return [0];
    const hasChroma = data?.cfg?.ELITE?.CHROMA?.ON !== false;
    if (zone.wbCapture) return hasChroma ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];
    if (tZoneIsMega(data, zone)) return hasChroma ? [7, 1, 2, 3, 4, 5, 6] : [7, 1, 2, 3, 4, 5];
    if (zone.roam && !tOwnsRoamLegend(save, zone, data)) return [0];
    return hasChroma ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];
  }
  function tTierLabel(tier) {
    if (!tier) return '普通';
    if (+tier === 6) return '闪光捕获（1%）';
    if (+tier === 7) return '捕获阶段（1%）';
    return '精英 ' + tier;
  }
  function tZoneById(data, id) {
    return tFindZone(data, id);
  }
  function tGameHistoryUids(save, zone) {
    let arr = null;
    if (zone?.bloc) arr = save?.eventTeams?.['bloc'];
    else if (zone?.wbCapture) arr = save?.eventTeams?.['zone:493'];
    else if (zone?.wb) arr = save?.eventTeams?.['wb'];
    else if (zone?.weatherRaid) arr = save?.team;
    else arr = save?.eventTeams?.['zone:' + zone.id];
    return Array.isArray(arr) ? arr.map(String).filter(x => x !== '' && x !== 'undefined' && x !== 'null') : [];
  }
  function tParseTierFromText(text) {
    const m = String(text || '').match(/(?:[eé]lite|精英|菁英|エリート|엘리트)[\s：:]*([1-5]|IV|III|II|V|I)(?=\s|$|对|對|vs|[:：]|—|-)/i);
    if (!m) return 0;
    return ({ I: 1, II: 2, III: 3, IV: 4, V: 5 }[m[1].toUpperCase()] || Number(m[1])) || 0;
  }
  function tTextTier(text, zone, data) {
    const s = String(text || '');
    if (/chromatique|闪光|閃光|shiny|✦|✨/i.test(s)) return 6;
    const et = tParseTierFromText(s);
    if (et) return et;
    if (zone && tZoneIsMega(data, zone)) {
      if (/captur|捕获|捕獲|포획/i.test(s) && !/(?:[eé]lite|精英|菁英|エリート|엘리트)/i.test(s)) return 7;
      return 1;
    }
    return 0;
  }
  function tZoneFromText(text, data) {
    const norm = String(text || '').replace(/\s+/g, ' ').trim();
    if (!norm) return null;
    const zones = [...(data.legends?.zones || []), ...(data.legends?.roamZones || []), ...(data.legends?.megaZones || [])];
    // 优先完整名称与最长匹配，避免“超级超梦X”被普通“超梦”抢先命中，以及同名形态（谢米/谢米天空）歧义。
    let bestZ = null, bestLen = 0;
    for (const z of zones) {
      const labels = [tNameOf(z.id, data), data.species?.[z.id]?.name, z.zone].filter(Boolean);
      for (const l of labels) {
        const hit = norm === l ? 100000 + l.length : (norm.includes(l) ? l.length : 0);
        if (hit > bestLen) { bestLen = hit; bestZ = z; }
      }
    }
    if (bestZ) return bestZ;
    const m = norm.match(/(?:contre|vs\.?|对战|对抗|挑战|迎战|對戰|對抗|挑戰|对|對)\s*(.+)$/i);
    const nm = m ? m[1].trim() : norm;
    const zh = tZhNames();
    let id = null;
    for (const [k, v] of Object.entries(zh)) if (v === nm) { id = +k; break; }
    if (!id) for (const [k, sp] of Object.entries(data.species || {})) if (sp.name === nm) { id = +k; break; }
    return id ? tFindZone(data, id) : null;
  }
  function tReadOpenPickerUids() {
    if (typeof document === 'undefined') return null;
    const head = document.querySelector('#evt-pick-head');
    const picker = document.querySelector('#evt-pick');
    if (!head || !picker || !picker.classList.contains('open')) return null;
    return Array.from(document.querySelectorAll('#evt-team [data-uid]'))
      .map(el => String(el.dataset.uid || ''))
      .filter(x => x !== '' && x !== 'undefined' && x !== 'null');
  }
  function tDetectOpenLegend(data) {
    if (typeof document === 'undefined') return null;
    // 1) 传说选队窗口 #evt-pick
    const head = document.querySelector('#evt-pick-head');
    if (head) {
      const picker = head.closest('#evt-pick');
      const open = !picker || picker.classList.contains('open');
      if (open) {
        const txt = (head.querySelector('h2')?.textContent || head.textContent || '').replace(/\s+/g, ' ').trim();
        if (/宝可方块首领|Boss des Pokéblocs/i.test(txt)) {
          const today = tBlocToday(Date.now(), data);
          return { zone: tBlocZone(today), tier: 0, mode: 'bloc', label: '选队窗口' };
        }
        if (/攻击队伍|Équipe de l'attaque/i.test(txt)) return null; // 旧世界 Boss 攻击入口已移除
        let id = null;
        for (const img of head.querySelectorAll('img[data-id]')) {
          if (img.closest && img.closest('[data-pcopt]')) continue;
          const v = Number(img.dataset.id);
          if (Number.isInteger(v) && v > 0 && (data.species?.[v] || tFindZone(data, v))) { id = v; break; }
        }
        let zone = id ? tFindZone(data, id) : tZoneFromText(txt, data);
        if (zone) {
          if (zone.wb) {
            const wt = tTextTier(txt, zone, data);
            return { zone: tWbCaptureZone(wt, null, data), tier: wt, mode: 'wbcap', label: '选队窗口' };
          }
          const detTier = tTextTier(txt, zone, data);
          if (tZoneIsMega(data, zone)) return { zone, tier: detTier || 1, mode: 'mega', label: '选队窗口' };
          return { zone, tier: detTier, mode: 'legend', label: '选队窗口' };
        }
      }
    }
    // 2) 传说详情页
    const det = document.querySelector('#screen-map.active .mp-det');
    if (det) {
      const marker = det.querySelector('[data-lz-moves],[data-lz-team],[data-mr-moves],[data-mr-team],[data-mr-go],.mp-go[data-zone]');
      let zoneId = null, tier = 0;
      if (marker) {
        zoneId = Number(marker.dataset.lzMoves || marker.dataset.lzTeam || marker.dataset.mrMoves || marker.dataset.mrTeam || marker.dataset.mrGo || marker.dataset.zone) || null;
      }
      const go = det.querySelector('.mp-go[data-tier], .mp-go[data-mr-tier]');
      if (go) tier = Number(go.dataset.tier || go.dataset.mrTier) || 0;
      if (!tier) {
        const tm = det.querySelector('[data-mr-team][data-mr-tier]');
        if (tm) tier = Number(tm.dataset.mrTier) || 0;
      }
      const txt = (det.querySelector('.lz-title')?.textContent || det.querySelector('h2,h3')?.textContent || det.textContent || '').replace(/\s+/g, ' ').trim();
      const zone = zoneId ? tFindZone(data, zoneId) : tZoneFromText(txt, data);
      if (zone) {
        const detTier = tTextTier(txt, zone, data);
        if (tZoneIsMega(data, zone)) return { zone, tier: tier || detTier || 1, mode: 'mega', label: '地图详情页' };
        return { zone, tier: tier || detTier, mode: 'legend', label: '地图详情页' };
      }
    }
    return null;
  }

  async function tEnsureTeamData() {
    if (TEAM_CORE.data) return TEAM_CORE;
    if (TEAM_CORE.loading) return TEAM_CORE.loading;
    TEAM_CORE.error = '';
    TEAM_CORE.loading = (async () => {
      const url = findBundleUrl();
      if (!url) throw new Error('未找到游戏脚本地址（请刷新页面后重试）');
      const res = await fetch(url);
      if (!res.ok) throw new Error('下载游戏数据失败 HTTP ' + res.status);
      const src = await res.text();
      TEAM_CORE.src = src;
      const parsed = tParseBundle(src, url);
      TEAM_CORE.data = parsed.data;
      TEAM_CORE.engine = parsed.engine;
      TEAM_CORE.learnAll = parsed.learnAll;
      TEAM_CORE.source = url;
      TEAM_CORE.loading = null;
      return TEAM_CORE;
    })().catch(e => {
      TEAM_CORE.loading = null;
      TEAM_CORE.error = (e && e.message) || String(e);
      throw e;
    });
    return TEAM_CORE.loading;
  }

  function tOddsText(odds) {
    if (!odds) return '';
    if (!odds.wins) return odds.runs + ' 次模拟未取胜';
    const rate = Math.round(odds.winChance * 1000) / 10;
    return '模拟胜率 ' + rate + '%（' + odds.wins + '/' + odds.runs + '） · 取胜平均 ' + odds.rounds + ' 回合'
      + (odds.pCatch == null ? '' : ' · 单次捕获率 ' + (odds.pCatch * 100).toFixed(1) + '%')
      + (odds.pShinyCatch == null ? '' : ' · 胜利后异色捕获率 ' + (odds.pShinyCatch * 100).toFixed(1) + '%');
  }

  function tRankOf(m) {
    const n = Math.round(Number(m && m.rank) || 0);
    return Math.max(0, Math.min(5, n));
  }
  function tCandInfo(c, data) {
    return {
      uid: c.mon.uid,
      id: c.mon.id,
      name: tNameOf(c.mon.id, data),
      level: c.proj.level,
      actualLevel: c.actualLevel == null ? c.mon.level : c.actualLevel,
      needTrain: !!c.needTrain || (c.actualLevel != null && c.actualLevel < c.proj.level),
      rank: tRankOf(c.mon),
      shiny: !!c.mon.shiny,
      note: c.awayNote || '',
      manual: !!(c.manual || (c.mon && c.mon.manual)),
      borrowed: !!(c.borrowed || (c.mon && c.mon.lent)),
      friendName: c.friendName || '',
      friendBonus: +c.friendBonus || 0
    };
  }
  function tMonInfoByUid(uid, save, data) {
    const m = tAllOwnedMons(save).find(x => String(x.uid) === String(uid));
    if (!m) return null;
    const sp = data.species?.[m.id];
    return { uid, id: m.id, name: tNameOf(m.id, data), level: m.level, rank: tRankOf(m), shiny: !!m.shiny, missing: !sp, note: tRecallNote(save, uid) };
  }
  function tModeLabel(mode) {
    return mode === 'wb' ? '世界Boss' : mode === 'wbcap' ? '阿尔宙斯（捕捉/精英）' : mode === 'bloc' ? '宝可方块首领'
      : mode === 'mega' ? '传说超级团体战' : mode === 'weather' ? '天气超级团体战' : mode === 'under' ? '地下通道' : '传说战';
  }
  function tWeatherRaidText(r, data) {
    const st = STONE_NAME_ZH[r.key] || r.key;
    return r.mon + '（' + st + '） · ' + (REGION_ZH[r.reg] || r.reg) + ' · ' + (r.chapterZh || r.chapter) + ' · ' + (r.atZh || (r.at || []).join('/')) + ' · ' + (WEATHER_ZH[r.when] || r.when);
  }
  function tZoneOptionsHtml(T, data, save) {
    const q = (T.query || '').trim().toLowerCase();
    const mode = T.mode || 'legend';
    if (mode === 'wb') return '<option value="493" selected>阿尔宙斯 · 世界Boss</option>';
    if (mode === 'wbcap') return '<option value="493" selected>阿尔宙斯 · 捕捉 / 精英</option>';
    if (mode === 'bloc') {
      const today = tBlocToday(Date.now(), data);
      if (!today) return '<option value="" selected>未读取到今日宝可方块首领（请先进入游戏宝可方块首领页面）</option>';
      return '<option value="0" selected>' + esc(tNameOf(today.boss, data) + ' · ' + today.day + ' · 喜好：' + (BLOC_TASTE_ZH[today.taste] || today.taste)) + '</option>';
    }
    if (mode === 'mega') {
      const wk = weeklyBossInfo(Date.now());
      const shownBoss = wk.open ? wk.boss : wk.nextBoss;
      const list = (data.legends?.megaZones || []).filter(z => {
        if (!q) return true;
        const name = (tNameOf(z.id, data) + ' ' + z.id + ' ' + (REGION_ZH[z.region] || z.region) + ' ' + (z.zone || '')).toLowerCase();
        return name.includes(q);
      });
      if (!list.length) return '<option value="">没有匹配的传说超级团体战</option>';
      return '<option value="">— 选择传说超级团体战（共 ' + list.length + ' 个）—</option>' + list.map(z => {
        const label = tNameOf(z.id, data) + ' · ' + (REGION_ZH[tNativeRegion(z.region)] || tNativeRegion(z.region)) + ' · Lv.' + (z.level || 100)
          + (z.id === shownBoss ? (wk.open ? ' · 本周首领' : ' · 下期首领（周二开放）') : '');
        return '<option value="' + z.id + '"' + (T.zoneId === z.id ? ' selected' : '') + '>' + esc(label) + '</option>';
      }).join('');
    }
    if (mode === 'weather') {
      const list = tWeatherRaids().filter(r => {
        if (!q) return true;
        const hay = [r.mon, r.key, STONE_NAME_ZH[r.key], r.reg, REGION_ZH[r.reg], r.chapter, r.chapterZh, r.atZh, (r.at || []).join(' '), r.when, WEATHER_ZH[r.when]].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(q);
      });
      if (!list.length) return '<option value="">没有匹配的天气超级团体战</option>';
      return '<option value="">— 选择天气超级团体战（共 ' + list.length + ' 个）—</option>' + list.map(r => {
        const label = tWeatherRaidText(r, data) + (T.zoneId === r.mega ? ' · ' + r.mon : '');
        return '<option value="' + r.mega + '"' + (T.zoneId === r.mega ? ' selected' : '') + '>' + esc(label) + '</option>';
      }).join('');
    }
    const list = tZoneList(data, save).filter(z => !q || z.search.includes(q));
    if (!list.length) return '<option value="">没有匹配的传说战</option>';
    return '<option value="">— 选择传说战（共 ' + list.length + ' 个）—</option>' + list.map(z => {
      const tag = (z.zone.when === 'day' ? ' · 仅白天' : z.zone.when === 'night' ? ' · 仅夜晚' : '')
        + (z.zone.moon === 'full' ? ' · 满月' : z.zone.moon === 'new' ? ' · 新月' : '');
      const label = esc(z.name) + (z.baseName && z.baseName !== z.name ? '（' + esc(z.baseName) + '）' : '')
        + ' · ' + esc(z.regionZh) + ' · Lv.' + z.level + ' · ' + z.leaf + tag;
      return '<option value="' + z.id + '"' + (T.zoneId === z.id ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
  }
  let T_MANUAL_SPECIES_CACHE = null;
  function tManualSpeciesIndex(data) {
    if (T_MANUAL_SPECIES_CACHE && T_MANUAL_SPECIES_CACHE.data === data) return T_MANUAL_SPECIES_CACHE.list;
    const list = Object.values((data && data.species) || {}).filter(sp => sp && sp.id != null).map(sp => {
      const name = tNameOf(sp.id, data);
      return {
        id: sp.id, name,
        search: [name, sp.name, sp.id, '#' + sp.id, sp.slug, ...(sp.types || [])].filter(v => v != null).join(' ').toLowerCase()
      };
    }).sort((a, b) => a.id - b.id);
    T_MANUAL_SPECIES_CACHE = { data, list };
    return list;
  }
  function tManualOptionsHtml(T, data) {
    const q = String((T && T.manualQuery) || '').trim().toLowerCase();
    const all = tManualSpeciesIndex(data);
    const matches = q ? all.filter(x => x.search.includes(q)) : all;
    if (!matches.length) return '<option value="">没有匹配的宝可梦（试试名称或编号）</option>';
    const limit = q ? 200 : 80;
    const shown = matches.slice(0, limit);
    let sel = T && T.manualPick != null ? String(T.manualPick) : '';
    if (!shown.some(x => String(x.id) === sel)) sel = q ? String(shown[0].id) : '';
    const hint = matches.length > limit
      ? '— 匹配 ' + matches.length + ' 只，显示前 ' + limit + ' 只，继续输入可缩小范围 —'
      : '— 选择精灵（共 ' + matches.length + ' 只）—';
    return '<option value=""' + (sel ? '' : ' selected') + '>' + hint + '</option>'
      + shown.map(x => '<option value="' + x.id + '"' + (sel === String(x.id) ? ' selected' : '') + '>#' + x.id + ' ' + esc(x.name) + '</option>').join('');
  }
  function tTierOptionsHtml(zone, tier, data, save) {
    const nt = Number(tier) || 0;
    const tiers = tZoneTiers(zone, data, save);
    if (nt && !tiers.includes(nt)) tiers.push(nt);
    return tiers.map(t => {
      const n = Number(t);
      let lab;
      if (n === 7) lab = '捕获阶段（精英1数值 · 1%）';
      else if (n === 6) lab = '闪光捕获（1%）';
      else if (n === 0) lab = zone && zone.wbCapture ? '普通（捕获率 1%）' : (zone && zone.roam && tiers.length === 1) ? '游走（捕获率 4%）' : '普通';
      else if (zone && zone.wbCapture && n === 5) lab = '精英 5（胜利后异色捕获 1%）';
      else lab = '精英 ' + n;
      return '<option value="' + n + '"' + (nt === n ? ' selected' : '') + '>' + lab + '</option>';
    }).join('');
  }
  function tArceusTypesHtml(T, data) {
    const arr = Array.isArray(T.arceusTypes) ? T.arceusTypes : [];
    const keys = Object.keys((data && data.chart) || {});
    const zh = typeof T_UNDER_THEME_TYPES_ZH === 'object' && T_UNDER_THEME_TYPES_ZH ? T_UNDER_THEME_TYPES_ZH : {};
    return [0, 1, 2].map(i => {
      const cur = String(arr[i] == null ? '' : arr[i]).toLowerCase();
      return '<select class="pct-arceus-type" data-idx="' + i + '" aria-label="阿尔宙斯属性' + (i + 1) + '">'
        + '<option value=""' + (cur ? '' : ' selected') + '>— 属性' + (i + 1) + ' —</option>'
        + keys.map(k => '<option value="' + esc(k) + '"' + (cur === k ? ' selected' : '') + '>' + esc(zh[k] || k) + '</option>').join('')
        + '</select>';
    }).join('');
  }
  function tCandOptionsHtml(T, cands, data) {
    const q = (T.monQuery || '').trim().toLowerCase();
    const list = [...cands].map(c => ({ c, info: tCandInfo(c, data) }))
      .filter(x => !q || x.info.name.toLowerCase().includes(q) || String(x.info.id).includes(q))
      .sort((a, b) => b.info.level - a.info.level || a.info.name.localeCompare(b.info.name, 'zh') || String(a.info.uid).localeCompare(String(b.info.uid)));
    if (!list.length) return '<option value="">没有匹配的宝可梦</option>';
    return list.map(x => '<option value="' + x.info.uid + '">' + esc(x.info.name) + ' Lv.' + x.info.level + (x.info.needTrain ? '（需练级，当前Lv.' + x.info.actualLevel + '）' : '') + (x.info.shiny ? ' ✦' : '') + '</option>').join('');
  }
  function tTeamChipsHtml(team, removable) {
    if (!team || !team.length) return '';
    return team.map(m => {
      const rk = m.rank == null ? 0 : m.rank;
      const trainTxt = m.needTrain ? '需练级' : '';
      const friend = !!m.borrowed;
      const sim = !!m.manual;
      const fPct = friend && m.friendBonus > 0 ? Math.round(m.friendBonus * 100) : 0;
      const friendTitle = friend ? '好友' + (m.friendName || '') + '借出' + (fPct ? ' · 地下掉落 +' + fPct + '%' : '') : '';
      const title = m.name + ' Lv.' + m.level + (m.needTrain ? '（当前Lv.' + m.actualLevel + '，按100级参与计算，需练级）' : '') + ' 等阶' + rk + (m.shiny ? ' 异色' : '') + (sim ? ' · 手动添加的模拟宝可梦，不写入游戏存档' : '') + (friend ? ' · ' + friendTitle : '') + (m.note ? ' · ' + m.note : '');
      return '<span class="pct-team-chip" title="' + esc(title) + '">'
        + '<span class="pct-chip-nm">' + esc(m.name) + '</span>'
        + '<span class="pct-chip-meta">' + (sim ? '<span class="pct-chip-sim" title="手动添加的模拟宝可梦，不写入游戏存档">模拟</span>' : '') + (friend ? '<span class="pct-chip-friend" title="' + esc(friendTitle) + '">借</span>' : '') + '<span class="pct-chip-lv">Lv.' + m.level + (m.needTrain ? '*' : '') + '</span>'
        + '<span class="pct-chip-rk">阶' + rk + '</span>' + (m.shiny ? '<span class="pct-chip-sh">✦</span>' : '')
        + (trainTxt ? '<span class="pct-chip-rk pct-chip-train" title="当前Lv.' + esc(String(m.actualLevel)) + '，按100级计算，派遣前需练级">需练级</span>' : '')
        + (m.note ? '<span class="pct-chip-rk">' + esc(m.note.includes('取回') ? '需取回' : '需收回') + '</span>' : '') + '</span>'
        + (removable ? '<button class="pct-chip-x" type="button" data-act="team-remove" data-uid="' + m.uid + '" title="移除">×</button>' : '')
        + '</span>';
    }).join('');
  }
  function tWbOddsText(plan) {
    if (!plan) return '';
    return '行动时间 ' + (Math.round(plan.dur * 10) / 10) + ' 秒 · 预计伤害 ' + plan.dmg
      + (plan.boost && plan.boost !== 1 ? '（克制 ×' + plan.boost + '）' : '')
      + ' · 每日可攻击 ' + (plan.maxRuns || 3) + ' 次';
  }
  function tOddsCardHtml(title, odds, team) {
    if (!odds) return '';
    if (odds.kind === 'bloc') {
      const pctLeft = Math.max(0, Math.round((1 - odds.pct) * 100));
      const loot = Object.entries(odds.items || {}).map(([k, v]) => (BLOC_ITEM_ZH[k] || k) + '×' + v).join('、');
      const ok = odds.step > 0;
      return '<div class="pct-card ' + (ok ? 'active' : '') + '">'
        + '<div class="pct-row"><span class="pct-name">' + esc(title) + '</span><span class="pct-pill ' + (ok ? 'ok' : 'warn') + '">击破 ' + odds.step + ' 阶</span></div>'
        + '<div class="pct-sub" style="margin-top:2px">' + esc('用时 ' + (Math.round(odds.dur * 10) / 10) + ' 秒 · 当前阶段 ' + (odds.stageName || '') + ' · 首领剩余血量 ' + pctLeft + '% · 总伤害 ' + Math.round(odds.dmg) + (odds.allKo ? ' · 队伍全灭' : '')) + '</div>'
        + (loot ? '<div class="pct-sub" style="margin-top:2px">' + esc('预计奖励：' + loot) + '</div>' : '')
        + (team && team.length ? '<div class="pct-team-chips" style="margin-top:5px">' + tTeamChipsHtml(team, false) + '</div>' : '')
        + '</div>';
    }
    if (odds.kind === 'wb') {
      const per = odds.rows && team ? odds.rows.map((r, i) => ((team[i] && team[i].name) || ('#' + r.id)) + ' ' + r.dmg).join(' · ') : '';
      return '<div class="pct-card active">'
        + '<div class="pct-row"><span class="pct-name">' + esc(title) + '</span><span class="pct-pill ok">世界Boss</span></div>'
        + '<div class="pct-sub" style="margin-top:2px">' + esc(tWbOddsText(odds)) + '</div>'
        + (per ? '<div class="pct-sub" style="margin-top:2px">每只预计伤害：' + esc(per) + '</div>' : '')
        + (team && team.length ? '<div class="pct-team-chips" style="margin-top:5px">' + tTeamChipsHtml(team, false) + '</div>' : '')
        + '</div>';
    }
    const pct = odds.wins ? (Math.round(odds.winChance * 1000) / 10) + '%' : '未取胜';
    return '<div class="pct-card ' + (odds.wins ? 'active' : '') + '">'
      + '<div class="pct-row"><span class="pct-name">' + esc(title) + '</span><span class="pct-pill ' + (odds.wins ? 'ok' : 'warn') + '">' + pct + '</span></div>'
      + '<div class="pct-sub" style="margin-top:2px">' + esc(tOddsText(odds)) + '</div>'
      + (team && team.length ? '<div class="pct-team-chips" style="margin-top:5px">' + tTeamChipsHtml(team, false) + '</div>' : '')
      + '</div>';
  }

  function renderUnderHtml(T, data, eng, save) {
    if (!save) return '<div class="pct-empty">没有读取到存档（请先进入游戏）</div>';
    let info, cands, fcands = [];
    try {
      info = tUnderInfo(save, data, Date.now());
      cands = tUnderCandidates(save, data, eng, info);
      if (T.underFriends && Array.isArray(T.underFriendsList)) fcands = tUnderFriendCandidates(save, data, eng, info, T.underFriendsList);
    } catch (e) { return '<div class="pct-empty">读取地下通道数据失败：' + esc((e && e.message) || e) + '</div>'; }
    const pruned = tUnderPruneResult(T.underResult, save, data, info.nowMs, T.underFriends ? T.underFriendsList : null);
    const savedResult = pruned.result;
    const staleMsg = pruned.removed > 0
      ? '已保存方案中有 ' + pruned.removed + ' 支队伍因槽位地形变化、宝可梦今日已被占用或好友借出变化而失效，已从显示中移除，请重新配队。'
      : '';
    const U = info.U || {};
    const startOpts = info.startOptions.slice();
    if (T.underStart && !startOpts.includes(+T.underStart)) startOpts.push(+T.underStart);
    if (!T.underStart || !startOpts.includes(+T.underStart)) T.underStart = 1;
    const allCount = cands.length + fcands.length;
    const targets = tUnderAllTargets(info);
    const maxTeams = Math.max(0, Math.min(targets.length, Math.max(0, +info.left || 0), Math.floor(allCount / 3)));
    let friendStatus = '';
    if (!T.underFriends) friendStatus = '<span class="pct-sub">关闭：仅使用自己的宝可梦</span>';
    else if (T.underFriendsLoading) friendStatus = '<span class="pct-sub">正在读取好友可借列表…</span>';
    else if (T.underFriendsError) friendStatus = '<span class="' + (T.underFriendsNeedOpen ? 'pct-sub' : 'pct-under-friends-err') + '">'
      + (T.underFriendsNeedOpen ? '' : '读取失败：') + esc(T.underFriendsError) + '</span>';
    else if (Array.isArray(T.underFriendsList)) {
      const accepted = T.underFriendsList.filter(f => f && f.status === 'accepted');
      const offers = accepted.reduce((s, f) => s + (Array.isArray(f.lend) ? f.lend.length : 0), 0);
      friendStatus = '<span class="pct-sub">好友 ' + accepted.length + ' 位 · 可借 ' + offers + ' 只 · 符合条件 ' + fcands.length + ' 只'
        + (T.underFriendsLocked ? ' · 另有 ' + T.underFriendsLocked + ' 只锁定/今日已借' : '')
        + (T.underFriendsAt ? ' · 更新于 ' + tUnderTimeText(T.underFriendsAt) : '') + '</span>';
    } else friendStatus = '<span class="pct-sub">请打开游戏选队窗口的“好友借出的”标签，然后点“读取好友借出”</span>';
    let h = '<div class="pct-team">';
    const themeCount = (data.cfg && data.cfg.UNDERGROUND && Array.isArray(data.cfg.UNDERGROUND.THEMES)) ? data.cfg.UNDERGROUND.THEMES.length : Object.keys(T_UNDER_THEME_ZH).length;
    h += '<div class="pct-team-meta"><b>地下通道</b><span>每日最多 ' + info.perDay + ' 次派遣 · 每队 3 只（最多 1 只超进化；好友助战每队最多 1 只借用）· ' + themeCount + ' 种环境</span></div>';
    h += '<div class="pct-card"><div class="pct-row"><span class="pct-name">今日状态</span>'
      + '<span class="pct-pill ' + (info.left > 0 ? 'ok' : 'warn') + '">剩余 ' + info.left + ' / ' + info.perDay + ' 次</span></div>'
      + '<div class="pct-sub" style="margin-top:3px">' + esc('已派遣 ' + info.sent + ' 次 · 槽位 ' + info.slotsMax + ' 个（同时进行）· 历史最高 ' + info.best + ' 层') + '</div>'
      + (targets.length && maxTeams > 0 ? '<div class="pct-sub" style="margin-top:2px">' + esc('当前最多可预排 ' + maxTeams + ' 队（每槽 1 队；受槽位、剩余次数和候选数量限制）'
        + (targets.length > maxTeams ? '；当前有 ' + targets.length + ' 个可派地形，将按模拟结果择优' : '')
        + (info.left > maxTeams ? '；剩余 ' + info.left + ' 次中还有 ' + (info.left - maxTeams) + ' 次要等槽位回收并派出后再配' : '')) + '</div>' : '')
      + (targets.length ? '' : '<div class="pct-sub" style="margin-top:2px">' + esc(info.left > 0
        ? '槽位地形尚未读取：请先在游戏里打开一次地下通道页面，让槽位生成当前地形，再回来刷新。'
        : '') + '</div>')
      + '<div class="pct-sub" style="margin-top:2px">' + esc('可派遣候选 ' + (T.underFriends
          ? cands.length + ' 只自有 + ' + fcands.length + ' 只好友借用'
          : cands.length + ' 只')
        + '（自有候选已排除今日已用、探险中与低进化形态；每队最多 1 只超进化，好友借用每队最多 1 只；未满100级自有宝可梦按100级计算，好友借用按实际等级参战，等阶不变）') + '</div>'
      + (info.slotInfos.length ? '' : '<div class="pct-sub" style="margin-top:2px">' + esc('当前没有已派遣的地下队伍') + '</div>')
      + '<div class="pct-team-row" style="margin-top:6px;flex-wrap:wrap">'
      + '<label class="pct-under-friends-label"><input type="checkbox" class="pct-under-friends"' + (T.underFriends ? ' checked' : '') + (T.busy ? ' disabled' : '') + '> 好友助战</label>'
      + '<button class="pct-small-btn" type="button" data-act="under-friends-refresh"' + ((T.busy || T.underFriendsLoading || !T.underFriends) ? ' disabled' : '') + '>'
      + (T.underFriendsLoading ? '读取中…' : '读取好友借出') + '</button>'
      + friendStatus + '</div>'
      + '<div class="pct-team-row" style="margin-top:6px"><span class="pct-sub">起始层</span>'
      + '<select class="pct-team-under-start" aria-label="起始层">' + startOpts.map(f => {
        const b = +(U.START_BONUS || {})[f] || 1;
        return '<option value="' + f + '"' + (Number(T.underStart) === f ? ' selected' : '') + '>第 ' + f + ' 层' + (b > 1 ? '（收益×' + b + '）' : '') + '</option>';
      }).join('') + '</select></div>'
      + '<div class="pct-team-row"><button class="pct-btn primary" type="button" data-act="team-under-run"' + ((T.busy || (T.underFriends && T.underFriendsLoading)) ? ' disabled' : '') + '>'
      + (T.busyKind === 'under' ? '规划中…' : (T.underFriends && T.underFriendsLoading ? '读取好友列表…' : (maxTeams ? (savedResult && savedResult.teams && savedResult.teams.length ? '重新配队（' + maxTeams + ' 支）' : (targets.length > maxTeams ? '规划最优槽位队伍（' : '规划当前槽位队伍（') + maxTeams + ' 支）') : '规划地下通道队伍'))) + '</button></div>'
      + (T.busyKind === 'under' && T.progress ? '<div class="pct-team-progress"><span class="pct-progress-text">' + esc(T.progress) + '</span><button class="pct-small-btn" type="button" data-act="under-cancel">取消</button></div>' : '')
      + '</div>';
    // 槽位地形：游戏每个槽位独立随机地形；派遣后该槽位下一场地形立刻刷新，不能给同一槽位预先排多队。
    h += '<div class="pct-card"><div class="pct-row"><span class="pct-name">槽位地形</span>'
      + '<span class="pct-pill ok">' + info.slotsMax + ' 槽</span></div>';
    for (const b of (info.bays || [])) {
      let line;
      if (b.active) {
        line = '占用中 · 当前 ' + (tUnderThemeZh(b.activeTheme) || b.activeTheme || '未知地形')
          + (b.afterTheme ? ' → 回收后 ' + tUnderThemeZh(b.afterTheme) : ' → 回收后地形未知');
      } else if (b.theme) {
        line = '空闲 · 当前 ' + tUnderThemeZh(b.theme) + '（可派遣）';
      } else {
        line = '空闲 · 地形未生成（请先在游戏里打开地下通道页面）';
      }
      h += '<div class="pct-sub" style="margin-top:2px">' + esc('槽 ' + (b.bay + 1) + '：' + line) + '</div>';
    }
    h += '<div class="pct-sub" style="margin-top:3px">' + esc('每个槽位有独立地形；派出队伍后该槽位的地形会立刻随机换成下一场，回收后就是新地形。按槽位当前或回收后地形各配 1 队；剩余派遣次数少于槽位数时，会先比较所有可派地形，再按模拟平均层数（同层数看金币收益）择优。') + '</div></div>';
    if (info.slotInfos.length) {
      h += '<div class="pct-card"><div class="pct-row"><span class="pct-name">当前派遣队伍</span>'
        + '<span class="pct-pill ok">' + info.slotInfos.length + ' / ' + info.slotsMax + ' 槽</span></div>';
      for (const si of info.slotInfos) {
        const names = si.mons.map(m => (m && m.id != null ? tNameOf(m.id, data) : '') || (m && m.name) || '').filter(Boolean).join('、') || '—';
        const th = tUnderThemeZh(si.theme) || si.theme || '未知环境';
        const bayTxt = si.bay != null && si.bay >= 0 ? '槽 ' + (si.bay + 1) : '队伍';
        let status, label, pill;
        if (si.recalled) {
          label = '已召回'; pill = 'warn';
          status = '已召回'
            + (si.recalledAt ? '（' + tUnderSlotTime(si.recalledAt, info.nowMs) + '）' : '')
            + ' · 进行到第 ' + si.floor + ' 层';
        } else if (si.done) {
          label = '已完成'; pill = 'ok';
          status = '已完成，可领取 · 结束于 ' + tUnderSlotTime(si.end, info.nowMs) + ' · 到达第 ' + si.floor + ' 层';
        } else {
          label = '进行中'; pill = 'ok';
          status = '预计结束 ' + tUnderSlotTime(si.end, info.nowMs)
            + ' · 剩余 ' + tUnderRemainText(si.end - info.nowMs)
            + ' · 进度 ' + si.floor + (si.maxFloor ? ' / ' + si.maxFloor : '') + ' 层';
        }
        h += '<div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,.08)">'
          + '<div class="pct-row"><span class="pct-name">' + esc(bayTxt + ' · ' + th + (si.from > 1 ? ' · 从第 ' + si.from + ' 层出发' : '')) + '</span>'
          + '<span class="pct-pill ' + pill + '">' + esc(label) + '</span></div>'
          + '<div class="pct-sub" style="margin-top:2px">' + esc(names) + '</div>'
          + '<div class="pct-sub" style="margin-top:2px">' + esc(status) + '</div></div>';
      }
      h += '</div>';
    }
    if (T.underMsg) h += '<div class="pct-team-msg">' + esc(T.underMsg) + '</div>';
    if (staleMsg) h += '<div class="pct-team-msg">' + esc(staleMsg) + '</div>';
    if (savedResult && maxTeams > (savedResult.teams || []).length) {
      h += '<div class="pct-team-msg">' + esc('当前保存的方案只有 ' + (savedResult.teams || []).length + ' 队；按现在的槽位最多可补到 ' + maxTeams + ' 队。已派出的规划队伍会自动从方案中移除，点“重新配队”可补全。') + '</div>';
    }
    if (savedResult) h += tUnderSummaryHtml(savedResult, data);
    h += '<div class="pct-note">· 游戏有多个槽位，每个槽位有独立地形；派遣后该槽位的地形会立刻随机换成下一场，所以每次只能按每个槽位当前或回收后的地形各配 1 队，派出后回来需要重新配队。剩余次数少于可派槽位时，会先模拟比较所有可派地形，优先推荐平均层数最高的地形（同层数比较金币收益）。<br>'
      + '· 规划用真实地下通道战斗引擎逐节点模拟：每队 3 只按顺序出战，战斗耗尽会自动换人，休息点回复全队，每 10 层有守卫与休息点，层数越高敌人等级/等阶/属性倍率越高。<br>'
      + '· 起始层从已解锁的层数开始（未解锁层以游戏存档为准）；若从高层开始但首战失败会记录 0 层，请谨慎选择。<br>'
      + '· 每队模拟会按当前环境的 6 类属性池随机生成敌人（随机种子不同），结果取多次平均；推荐结果会显示最差/最好层数，实际派遣仍有随机波动。<br>'
      + '· 未满100级的自有宝可梦按100级参与规划并显示“*”和“需练级”标记，等阶保持不变；派遣前请先练到100级。好友借用的宝可梦按好友宝可梦实际等级参战。<br>'
      + '· 好友助战开启后从好友可借列表补充候选：仅使用已接受好友、非传说/幻兽、你已通关神奥联盟且该宝可梦原地区联盟已通关、今日未使用的借用宝可梦；每队最多 1 只借用，同一天多队规划中每只借用宝可梦只安排一次。<br>'
      + '· 借用宝可梦会按好友等级提供金币/碎片/道具掉落加成（+3%/+6%/+10%/+15%，同队多只取最高），不增加地鼠核/石板/化石；需先在游戏选队窗口打开“好友借出的”标签，再点“读取好友借出”。<br>'
      + '· 收益为按真实掉落规则估算的期望值（金币/碎片/道具/石板/化石/地鼠核），未计入每日任务、成就等额外奖励；环境以游戏内今日实际刷新为准。</div>';
    h += '</div>';
    return h;
  }

  function renderTeamHtml(T) {
    if (!T) return '';
    if (T.loading) return '<div class="pct-empty">正在读取游戏数据（宝可梦 / 招式 / 传说区）…</div>';
    if (T.error) return '<div class="pct-empty">读取游戏数据失败：' + esc(T.error) + '<br><button class="pct-small-btn" type="button" data-act="team-reload">重试</button></div>';
    if (!T.data) return '<div class="pct-empty">正在准备配队数据…</div>';
    const data = T.data, eng = T.engine;
    const mode = T.mode || 'legend';
    if ((mode === 'wb' || mode === 'wbcap') && T.zoneId !== 493) T.zoneId = 493;
    if (mode === 'bloc') { T.zoneId = 0; T.tier = 0; }
    if (mode === 'mega' && !T.tier) T.tier = 1;
    const save = readSave();
    const today = mode === 'bloc' ? tBlocToday(Date.now(), data) : null;
    let zone = null;
    if (mode === 'wb') zone = tWbZone();
    else if (mode === 'wbcap') zone = tWbCaptureZone(T.tier || 0, T.arceusTypes || null, data);
    else if (mode === 'bloc') zone = today ? tBlocZone(today) : null;
    else if (mode === 'weather') {
      const r = tWeatherRaids().find(x => x.mega === +T.zoneId);
      zone = r ? tWeatherZoneByKey(r.key) : null;
    } else zone = T.zoneId ? tFindZone(data, T.zoneId) : null;
    const size = mode === 'bloc' ? (data.cfg.BLOC_BOSS?.TEAM || BLOC_BOSS_FALLBACK.TEAM || 10) : (data.cfg.TEAM_SIZE || 6);
    const tiers = [
      ['legend', '传说战（普通/精英）'], ['mega', '传说超级团体战（每周Boss）'],
      ['wbcap', '阿尔宙斯（捕捉/精英）'], ['bloc', '宝可方块首领'], ['weather', '天气超级团体战']
    ];
    let h = '<div class="pct-team">';
    h += '<select class="pct-team-mode" aria-label="战斗类型">' + tiers.map(([v, label]) => '<option value="' + v + '"' + (mode === v ? ' selected' : '') + '>' + label + '</option>').join('') + '</select>';
    if (mode !== 'wb' && mode !== 'wbcap' && mode !== 'bloc') {
      const ph = mode === 'mega' ? '搜索传说超级团体战：名称 / 地区 / 编号'
        : mode === 'weather' ? '搜索天气超级团体战：名称 / 地点 / 天气' : '搜索传说战：名称 / 地区 / 编号';
      h += '<div class="pct-team-searchrow"><input class="pct-team-search" type="search" placeholder="' + ph + '" value="' + esc(T.query || '') + '"></div>';
    }
    h += '<select class="pct-team-zone" aria-label="选择战斗">' + tZoneOptionsHtml(T, data, save) + '</select>';
    const showTier = zone && (mode === 'legend' || mode === 'mega' || mode === 'wbcap');
    const curLabel = mode === 'wb' ? '当前打开的攻击队伍' : mode === 'wbcap' ? '当前打开的捕捉队伍'
      : mode === 'bloc' ? '当前打开的首领队伍' : '当前打开的传说战';
    const subTxt = mode === 'wb' ? '世界Boss · 每周五 18:00 开启'
      : mode === 'wbcap' ? '阿尔宙斯捕捉/精英 · Lv.100' + ((T.tier || 0) === 6 ? ' · 闪光捕捉' : (T.tier || 0) > 0 ? ' · 精英 ' + T.tier : ' · 普通捕获率 ' + ((data.cfg.WORLDBOSS?.CATCH ?? WORLDBOSS_FALLBACK.CATCH) * 100).toFixed(1) + '%')
      : mode === 'bloc' ? '宝可方块首领 · 每日限次 · 队伍最多 ' + size + ' 只'
      : '天气超级团体战 · 冒险队伍 6 只同时出战';
    h += '<div class="pct-team-row">'
      + (showTier ? '<select class="pct-team-tier" aria-label="难度">' + tTierOptionsHtml(zone, mode === 'mega' ? (T.tier || 1) : T.tier, data, save) + '</select>' : '<span class="pct-sub">' + subTxt + '</span>')
      + (mode === 'weather' ? '' : '<button class="pct-small-btn" type="button" data-act="team-current">' + curLabel + '</button>')
      + '<button class="pct-small-btn" type="button" data-act="team-refresh-bundle" title="重新下载游戏脚本并读取最新 Boss 数值">刷新数据</button>'
      + '</div>';
    if (!zone) {
      const hint = mode === 'bloc' ? '未读取到今日宝可方块首领数据：请先打开游戏里的宝可方块首领页面（让游戏加载今日首领），再点右下角刷新。'
        : mode === 'mega' ? '选择一场传说超级团体战后，可以推荐阵容、自己搭配并模拟胜率。'
        : mode === 'weather' ? '选择一场天气超级团体战后，可以推荐阵容、自己搭配并模拟胜率。'
        : '选择一场传说战后，可以推荐阵容、自己搭配并模拟胜率。';
      h += '<div class="pct-empty">' + (T.msg ? esc(T.msg) + '<br>' : '') + hint + '</div></div>';
      return h;
    }
    const cap = mode === 'wb' || mode === 'wbcap' || mode === 'bloc' || mode === 'mega' || mode === 'weather'
      ? (data.cfg.MAX_LEVEL || 100) : tLegendLevel(zone, T.tier, data);
    const tier = mode === 'mega' ? (Number(T.tier) || 1)
      : (mode === 'wbcap') ? Math.max(0, Math.min(6, Number(T.tier) || 0))
      : (mode === 'wb' || mode === 'bloc' || mode === 'weather') ? 0 : (Number(T.tier) || 0);
    let cands = [];
    if (save) {
      try {
        if (mode === 'wb') cands = tWbCandidates(save, data, eng, Date.now());
        else if (mode === 'wbcap') cands = tEventCandidates(save, cap, null, data, eng).filter(c => !tIsArceusId(data, c.mon.id));
        else if (mode === 'bloc') cands = tBlocCandidates(save, data, eng, today);
        else if (mode === 'weather') cands = tEventCandidates(save, cap, null, data, eng);
        else cands = tEventCandidates(save, cap, zone.region, data, eng);
      } catch (e) {}
    }
    const candMap = new Map(cands.map(c => [c.mon.uid, c]));
    let lendCandCount = 0;
    if (save) {
      for (const lc of tTeamLendExtraCands(T, save, data, eng, cap)) {
        const key = String(lc.mon.uid);
        if (!candMap.has(key)) { candMap.set(key, lc); cands.push(lc); }
        lendCandCount++;
      }
    }
    for (const spec of Object.values(T.virtual || {})) {
      const vc = tManualCandidate(spec, data, eng, cap);
      if (vc && !candMap.has(String(vc.mon.uid))) { candMap.set(String(vc.mon.uid), vc); cands.push(vc); }
    }
    let friendStatus = '';
    if (!T.underFriends) friendStatus = '<span class="pct-sub">关闭：仅使用自己的宝可梦</span>';
    else if (T.underFriendsLoading) friendStatus = '<span class="pct-sub">正在读取好友可借列表…</span>';
    else if (T.underFriendsError) friendStatus = '<span class="' + (T.underFriendsNeedOpen ? 'pct-sub' : 'pct-under-friends-err') + '">'
      + (T.underFriendsNeedOpen ? '' : '读取失败：') + esc(T.underFriendsError) + '</span>';
    else if (Array.isArray(T.underFriendsList)) {
      const accepted = T.underFriendsList.filter(f => f && f.status === 'accepted');
      const offers = accepted.reduce((s, f) => s + (Array.isArray(f.lend) ? f.lend.length : 0), 0);
      friendStatus = '<span class="pct-sub">好友 ' + accepted.length + ' 位 · 可借 ' + offers + ' 只 · 已并入候选 ' + lendCandCount + ' 只'
        + (T.underFriendsLocked ? ' · 另有 ' + T.underFriendsLocked + ' 只锁定/今日已借' : '')
        + (T.underFriendsAt ? ' · 更新于 ' + tUnderTimeText(T.underFriendsAt) : '') + '</span>';
    } else if (lendCandCount) friendStatus = '<span class="pct-sub">已从选队页读取到 ' + lendCandCount + ' 只好友借出宝可梦</span>';
    else friendStatus = '<span class="pct-sub">请打开游戏选队窗口的“好友借出的”标签，然后点“读取好友借出”</span>';
    const customInfos = T.custom.map(uid => candMap.get(String(uid)) ? tCandInfo(candMap.get(String(uid)), data) : tMonInfoByUid(uid, save, data)).filter(Boolean);

    let meta;
    if (mode === 'wb') {
      const wbs = tWorldBossState(Date.now());
      const phaseTxt = wbs.phase === 'shield' ? '攻击阶段 · 第 ' + (wbs.day + 1) + ' 天' : wbs.phase === 'capture' ? '捕获阶段' : '休整中';
      meta = '<b>阿尔宙斯</b><span>世界Boss · Lv.' + cap + ' · ' + phaseTxt + '</span>';
    } else if (mode === 'wbcap') {
      const trio = [];
      for (const raw of (Array.isArray(T.arceusTypes) ? T.arceusTypes : [])) {
        const k = String(raw == null ? '' : raw).toLowerCase();
        if (k && !trio.includes(k)) trio.push(k);
      }
      if (trio.length < 3) for (const k of tArceusWeeklyTypes(save)) if (!trio.includes(k)) trio.push(k);
      const zh = typeof T_UNDER_THEME_TYPES_ZH === 'object' && T_UNDER_THEME_TYPES_ZH ? T_UNDER_THEME_TYPES_ZH : {};
      meta = '<b>阿尔宙斯</b><span>' + (tier === 6 ? '闪光捕捉 · 3 属性：' + (trio.length ? trio.slice(0, 3).map(k => zh[k] || k).join('/') : '未指定（按普通形态）') : tier > 0 ? '精英 ' + tier + ' · 3 属性：' + (trio.length ? trio.slice(0, 3).map(k => zh[k] || k).join('/') : '未指定（按普通形态）') : '普通 · 每次战胜后单次捕获率 ' + ((data.cfg.WORLDBOSS?.CATCH ?? WORLDBOSS_FALLBACK.CATCH) * 100).toFixed(1) + '%')
        + ' · Lv.' + cap + (tier === 5 ? ' · 胜利后异色捕获 1%' : '') + '</span>';
    } else if (mode === 'bloc') {
      meta = '<b>' + esc(tNameOf(today.boss, data)) + '</b><span>宝可方块首领 · ' + esc(today.day) + ' · 喜好：' + esc(BLOC_TASTE_ZH[today.taste] || today.taste) + ' · 队伍最多 ' + size + ' 只</span>';
    } else if (mode === 'mega') {
      const wk = weeklyBossInfo(Date.now());
      let mtag = '';
      if (wk.open && zone.id === wk.boss) mtag = ' · 本周首领';
      else if (!wk.open && zone.id === wk.nextBoss) mtag = ' · 下期首领（周二开放）';
      else if (!wk.open) mtag = ' · 本周休赛（周二开放，仍可模拟）';
      meta = '<b>' + esc(tNameOf(zone.id, data)) + '</b><span>卡洛斯 · Lv.' + cap + ' · 传说超级团体战' + mtag + '</span>';
    } else if (mode === 'weather') {
      const r = STONE_RAIDS.find(x => x.key === zone.weatherKey);
      const wx = tWeatherActiveAt(zone.weatherKey, Date.now(), data);
      meta = '<b>' + esc(r ? r.mon : tNameOf(zone.id, data)) + '</b><span>Lv.' + tAdventureLevel(save, data) + ' · '
        + esc(STONE_NAME_ZH[r ? r.key : zone.weatherKey] || zone.weatherKey) + ' · ' + esc(REGION_ZH[zone.region] || zone.region)
        + ' · ' + esc(r?.chapterZh || zone.chapter) + ' ' + esc(r?.atZh || (r?.at || []).join('/')) + ' · ' + esc(WEATHER_ZH[zone.when] || zone.when)
        + ' · 当前窗口：' + (wx ? '开启中' : '未开启') + '</span>';
    } else {
      const roamWild = !!zone.roam && !tOwnsRoamLegend(save, zone, data) && !tier;
      const openHint = tLegendOpenHint(zone, Date.now());
      meta = '<b>' + esc(tNameOf(zone.id, data)) + '</b><span>'
        + esc(REGION_ZH[tNativeRegion(zone.region)] || tNativeRegion(zone.region)) + ' · Lv.' + cap + ' · '
        + (roamWild ? '游走（捕获率 ' + ((data.cfg.ROAMING?.CATCH ?? 0.04) * 100).toFixed(0) + '%）' : tTierLabel(tier))
        + (zone.roam ? (tOwnsRoamLegend(save, zone, data) ? ' · 已捕获（固定）' : ' · 游走') : '')
        + (openHint ? ' · ' + esc(openHint) : '') + '</span>';
    }
    if (mode === 'wbcap' && tier > 0) {
      h += '<div class="pct-team-row" style="flex-wrap:wrap"><span class="pct-sub">本周 3 种属性（精英阿尔宙斯按阶段切换形态，顺序每场随机）：</span>'
        + tArceusTypesHtml(T, data) + '</div>'
        + '<div class="pct-sub">请按游戏内显示的 3 种属性选择；未选时尝试读取存档记录，仍不足 3 种则按普通形态模拟。</div>';
    }
    h += '<div class="pct-team-meta">' + meta + '</div>';
    if (T.msg) h += '<div class="pct-team-msg">' + esc(T.msg) + '</div>';
    h += '<div class="pct-team-row" style="flex-wrap:wrap">'
      + '<label class="pct-under-friends-label"><input type="checkbox" class="pct-team-friends"' + (T.underFriends ? ' checked' : '') + (T.busy ? ' disabled' : '') + '> 好友助战</label>'
      + '<button class="pct-small-btn" type="button" data-act="team-friends-refresh"' + ((T.busy || T.underFriendsLoading || !T.underFriends) ? ' disabled' : '') + '>'
      + (T.underFriendsLoading ? '读取中…' : '读取好友借出') + '</button>'
      + friendStatus + '</div>';

    h += '<div class="pct-sec"><b>推荐阵容</b><span>自动挑选一支队伍</span></div>';
    h += '<div class="pct-team-row"><button class="pct-btn primary" type="button" data-act="team-recommend"' + (T.busy ? ' disabled' : '') + '>' + (T.busyKind === 'recommend' ? '计算中…' : '推荐一个阵容') + '</button>'
      + '<button class="pct-btn" type="button" data-act="team-optimize"' + (T.busy ? ' disabled' : '') + '>优化当前阵容</button></div>';
    if (T.busy && T.progress) h += '<div class="pct-team-progress">' + esc(T.progress) + '</div>';
    if (T.result && (T.result.mode || 'legend') === mode && T.result.zoneId === T.zoneId && T.result.tier === tier) {
      h += tOddsCardHtml('推荐结果', T.result.odds, T.result.team);
      if (T.result.compare) {
        const c = T.result.compare;
        const pctTxt = (w, r) => r ? (Math.round(w / r * 1000) / 10) + '%' : '0%';
        h += '<div class="pct-sub" style="margin-top:3px">同一批 ' + c.recRuns + ' 场对比：自动推荐 '
          + pctTxt(c.recWins, c.recRuns) + ' / 当前自定义 ' + pctTxt(c.customWins, c.customRuns)
          + (T.result.keptCustom ? ' · 已保留当前自定义阵容' : '') + '</div>';
      }
    }

    h += '<div class="pct-sec"><b>自定义阵容</b><span>' + T.custom.length + ' / ' + size + '</span></div>';
    if (customInfos.length) {
      h += '<div class="pct-team-chips">' + tTeamChipsHtml(customInfos, true) + '</div>';
    } else {
      const emptyTxt = mode === 'weather'
        ? '在游戏里编好当前冒险队伍（最多 6 只），或从下方推荐结果加入，然后点“读取当前冒险队伍”。'
        : mode === 'wb'
          ? '在游戏里打开世界Boss的攻击队伍并放好宝可梦，或从下方推荐结果加入，然后点“读取打开的阵容页”。'
          : mode === 'wbcap'
            ? '在游戏里打开阿尔宙斯捕捉战的选队页并放好宝可梦，或从下方推荐结果加入，然后点“读取打开的阵容页”。'
            : mode === 'bloc'
              ? '在游戏里打开宝可方块首领的选队页并放好宝可梦（最多 10 只），或从下方推荐结果加入，然后点“读取打开的阵容页”。'
              : '在游戏里打开对应战斗的选队页并选好阵容，然后点“读取打开的阵容页”。';
      h += '<div class="pct-sub">' + emptyTxt + '</div>';
    }
    h += '<div class="pct-sec"><b>手动添加精灵</b><span>模拟用 · 不写入存档</span></div>';
    h += '<div class="pct-manual-box">';
    h += '<div class="pct-team-searchrow"><input class="pct-team-mon-search pct-manual-search" type="search" placeholder="搜索精灵：中文名 / 编号 / 英文名" value="' + esc(T.manualQuery || '') + '"></div>';
    h += '<div class="pct-manual-actions"><select class="pct-team-add pct-manual-species" aria-label="选择要模拟的精灵">' + tManualOptionsHtml(T, data) + '</select></div>';
    h += '<div class="pct-manual-actions">';
    h += '<select class="pct-manual-rank" aria-label="模拟等阶">' + [0, 1, 2, 3, 4, 5].map(n => '<option value="' + n + '"' + ((Number(T.manualRank) || 0) === n ? ' selected' : '') + '>等阶 ' + n + '</option>').join('') + '</select>';
    h += '<label class="pct-manual-shiny"><input class="pct-manual-shiny-cb" type="checkbox"' + (T.manualShiny ? ' checked' : '') + '> 闪光</label>';
    h += '<button class="pct-small-btn" type="button" data-act="team-manual-add"' + (T.custom.length >= size || T.busy ? ' disabled' : '') + '>添加</button>';
    h += '</div>';
    h += '<div class="pct-sub">手动宝可梦按当前难度等级上限 Lv.' + cap + ' 计算；可切到未解锁难度验证，切难度不会清空当前阵容。</div>';
    h += '</div>';
    h += '<div class="pct-team-row"><button class="pct-btn" type="button" data-act="team-read-picker">' + (mode === 'weather' ? '读取当前冒险队伍' : '读取打开的阵容页') + '</button>'
      + '<button class="pct-small-btn" type="button" data-act="team-clear">清空</button></div>';
    h += '<div class="pct-team-row"><button class="pct-btn" type="button" data-act="team-simulate"' + (T.busy ? ' disabled' : '') + '>' + (T.busyKind === 'sim' ? '模拟中…' : mode === 'wb' ? '计算伤害' : mode === 'bloc' ? '模拟结果' : '模拟胜率') + '</button></div>';
    if (T.manual && (T.manual.mode || 'legend') === mode && T.manual.zoneId === T.zoneId && T.manual.tier === tier) {
      h += tOddsCardHtml(mode === 'wb' ? '自定义伤害结果' : '自定义模拟结果', T.manual.odds, T.manual.team);
    }

    let note;
    if (mode === 'wb') {
      note = '· 世界Boss为伤害模拟：伤害 = 每只战力 × DPS(1) × 行动时间 × 随机浮动；行动时间取决于 6 只总战力（与游戏公式一致）。<br>'
        + '· 推荐按真实能力值（攻击/特攻取高）降序挑选，自动避开当天已出战休息的宝可梦；异色 +10% 属性已计入。<br>'
        + '· 模拟按随机浮动中值计算，实战会有 ±10% 浮动；每天最多攻击 ' + (data.cfg.WORLDBOSS?.PER_DAY || 3) + ' 次。';
    } else if (mode === 'wbcap') {
      note = '· 普通阿尔宙斯：先模拟战胜概率，战胜后每次尝试按固定 1% 捕获（不吃树果/大师球加成）；队伍可放满 6 只。<br>'
        + '· 精英 1–5：使用游戏精英倍率与阿尔宙斯 5 级连战规则，精英 5 胜利后按 1% 异色捕获；精英三属性按每场随机顺序切换形态，队伍中阿尔宙斯会在开战时选最优形态。<br>'
        + '· 模拟会自动排除我方阿尔宙斯（游戏规则：阿尔宙斯不能与阿尔宙斯战斗）；胜率来自 300 次随机模拟。';
    } else if (mode === 'bloc') {
      note = '· 宝可方块首领按游戏真实时间轴重放：最多 10 只同时自动攻击，首领每 5 秒出招（速度为喜好时 4.17 秒），150 秒内或全灭结束。<br>'
        + '· 喜好属性 +20%、讨厌属性 -20% 已计入我方能力值；击破阶数越高奖励越多，推荐按击破阶数优先、同阶剩余血量更低优先。<br>'
        + '· 结果对同一天、同队伍顺序、同当日次数可复现；今日首领数据读取自游戏缓存，未读取到时请先进入游戏宝可方块首领页面。';
    } else if (mode === 'weather') {
      note = '· 天气超级团体战使用冒险队伍 6 只同时出战；Boss HP/伤害受队伍 Aura 影响，已按当前队伍真实状态计算。<br>'
        + '· 默认按非异色 Boss 模拟（异色 Boss +10% 更强）；胜率来自 300 次随机模拟，与游戏结果会有少量波动。<br>'
        + '· Boss 每次被命中会反击，累计 8 次命中后释放全体攻击；天气窗口每小时变化，实际可刷时间以游戏内为准。';
    } else {
      note = '· 胜率由游戏公式模拟（固定种子随机数不可控，这里每次点击重新跑 300 次模拟），与游戏结果可能有少量波动。<br>'
        + '· 读取的是当前存档里可出战的宝可梦（会按区域连接规则过滤，并按战斗等级上限计算）。<br>'
        + '· 自定义阵容可以读取游戏里打开的选队页，或用“手动添加精灵”搜索添加；手动添加的宝可梦只用于模拟，不写入存档。';
    }
    h += '<div class="pct-note">' + note + '</div>';
    h += '</div>';
    return h;
  }

  /* ================================================================== *
   * 启动
   * ================================================================== */
  if (typeof document !== 'undefined' && document.body) {
    makeUI();
  } else if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', makeUI);
  }

  // 暴露核心供调试/测试（不影响游戏）
  try {
    window.__pctoolCore = {
      chance, raidActiveAt, nextRaidWindow, readSave, kalosDone, megaFound, gemOwned, megaInMons,
      weeklyBossInfo, bossForWeekKey, tLegendOpenHint, localIsNight, parseChapters, tZoneOptionsHtml, buildMapState, STONE_RAIDS, LEGEND_MEGA, WILD_DROPS, SPOT_DROPS,
      weekKeyOf, nextReset, renderMapHtml, T_WORLD_TRADE_FALLBACK, T_MARKET_LABELS, T_MARKET_SHORT,
      tMarketCfg, tExtractWorldTrade, tMarketHash, tMarketRng, tMarketMoodLevel, tMarketDayHours,
      tMarketLabel, tMarketShort, marketCardHtml, tTradeMonText, tTradeWantText, tWorldOfferStatus, tBuildMarketTradeState, tTradeCloudState, tFetchMyTrade, tTradeStateClass, tTradeSectionHtml,
      buildLuckState, renderLuckHtml, updateLuckTracker, LUCK_TRACK_KEY, STONE_NAME_ZH,
      LEGEND_FIXED_NAMES, ROAM_NAMES, wildDropGroups, collectLegendSamples, collectRaidSamples, megaStats,
      updateMonSampleLog, ownMonsForLuck, LUCK_MON_LOG_KEY,
      DROP_CHAPTERS, dayPhase, dropWeatherSlot, dropActiveNow, nextDropWindow, buildDropList,
      tParseBundle, tParseLegends, tMakeEngine, tEventCandidates, tSearchLegendTeam, tSearchLegendTeamAsync, tLegendOdds, tLegendOddsAsync, tLegendSetup, tLegendRageGain, tLegendBoss, tLegendCaptureProb,
      tDetectOpenLegend, tReadOpenPickerUids, tEnsureTeamData, tFindZone, tNameOf, tZoneList, tZoneTiers, tTierOptionsHtml, tArceusTypesHtml, tTextTier, tZoneFromText, renderTeamHtml, TEAM_CORE,
      tCandInfo, tRankOf, tEventSpeciesKey, tCanAddEventMember, tCanAddTeamMembers, tGameHistoryUids, tIsBorrowedMon,
      tManualCandidate, tPruneVirtualTo, tManualOptionsHtml, tManualSpeciesIndex,
      tWbZone, tMegaZone, tWeatherRaids, tWeatherZoneByKey, tWeatherZone, tWeatherActiveAt, tWorldBossState, tWbRestingUids,
      tWbPower, tWbDuration, tWbPlan, tSearchWbTeam, tWbCandidates, tAdventureLevel, tWeatherBoss, tWeatherMemberStats, tWeatherFightOnce,
      tWeatherSim, tWeatherEvaluate, tSearchWeatherTeam, tSearchWeatherTeamAsync, tWeatherOdds, tWeatherOddsAsync, tOddsCardHtml,
      tWbCaptureZone, tIsArceusId, tArceusWeeklyTypes, tBlocToday, tBlocZone, tBlocConfig, tBlocHash, tBlocRng, tBlocBossAt, tBlocLoot,
      tBlocPlan, tBlocCandidates, tBlocSearchTeam, tBlocOdds, tBlocStepName, BLOC_BOSS_FALLBACK, BLOC_ITEM_ZH, BLOC_TASTE_ZH,
      tUnderThemes, tUnderInfo, tUnderCandidates, tUnderBuildNodes, tUnderExpectedLoot, tUnderTargets, tUnderAllTargets, tUnderProxyMatrix,
      tPlanUndergroundGen, tUnderDriveAsync, tUnderWorkerPool, tUnderSummaryHtml, tUnderLootText, tUnderSumLoot, tUnderPruneResult, renderUnderHtml,
      tLoadUnderResult, tSaveUnderResult, tUnderSlimResult, tUnderSlotInfo, tUnderSlotTime, tUnderRemainText,
      tIsMegaCandidate, tUnderTeamMegaOk, tUnderTeamOk,
      T_UNDER_FRIEND_PREF_KEY, T_FRIENDS_FALLBACK, T_FRIEND_CLOUD_FALLBACK,
      tLoadUnderFriendPref, tSaveUnderFriendPref, tJwtPayload, tFriendAuthInfo, tReadFriendSession, tFetchFriendList, tReadOpenFriendLend, tReadPickerLendInfos, tTeamLendCandidate, tTeamLendExtraCands,
      tFriendBaseName, tFriendPoints, tFriendLootLevel, tFriendLootBonus,
      tUnderSpeciesRegion, tUnderFriendCandidates, tUnderAllCandidates, tIsBorrowedCandidate, tUnderTeamBorrowOk, tFriendLendUsage
    };
  } catch (e) {}
})();
