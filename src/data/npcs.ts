import type { FigureLook } from '../core/types';

export interface NpcSpot {
  x: number;
  z: number;
  label: string;
  start: number;
  end: number;
}

export interface NpcQuest {
  id: string;
  title: string;
  itemId: string;
  count: number;
  rewardGold: number;
  rewardAffection: number;
  desc: string;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  personality: string;
  bio: string;
  color: string;
  look: FigureLook;
  loves: string[];
  likes: string[];
  dislikes: string[];
  giftHints: string[];
  schedule: NpcSpot[];
  quest: NpcQuest;
  dialogues: {
    first: string;
    greet: string[];
    friend: string[];
    close: string[];
    special: string;
    afterQuest: string;
    giftLove: string;
    giftLike: string;
    giftNeutral: string;
    giftHate: string;
    questOffer: string;
    questProgress: string;
    questComplete: string;
  };
}

// Shared town locations (kept in sync with world/town markers).
const GARDEN = { x: 12.5, z: 29.2, label: '小镇花园' };
const GROCERY = { x: 15.8, z: 12.0, label: '杂货铺门口' };
const PLAZA_SW = { x: 17.4, z: 23.2, label: '广场喷泉边' };
const PLAZA_NE = { x: 26.8, z: 17.0, label: '广场东侧' };
const PLAZA_SE = { x: 26.8, z: 23.4, label: '广场东南角' };
const TAVERN = { x: 35.0, z: 20.0, label: '酒馆门前' };
const FORGE = { x: 10.8, z: 24.4, label: '铁匠铺门口' };
const TACKLE = { x: 32.2, z: 11.6, label: '鱼具店门口' };
const DOCK = { x: 44.2, z: -38.6, label: '湖畔码头' };
const BEACH = { x: 92.5, z: 20.0, label: '晨雾海滩' };
const FOREST = { x: -52, z: -52, label: '森林空地' };

export const NPCS: NpcDef[] = [
  {
    id: 'elin', name: '艾琳', title: '小镇园丁', personality: '温柔 · 细心 · 热爱花草',
    bio: '照料小镇花园的园丁，总能把最普通的角落变成花海。她相信每一颗种子都藏着一个小小的奇迹。',
    color: '#d98b6c',
    look: { skin: '#f3d2b3', hair: '#8a5838', hairStyle: 3, shirt: '#7fa56b', pants: '#6f5a48', hat: 'straw' },
    loves: ['sunflower', 'fruit_pie', 'flowerpot'],
    likes: ['berry', 'apple', 'vegetable_salad', 'honey', 'peach'],
    dislikes: ['stone', 'gem'],
    giftHints: ['喜欢明亮的花卉和甜点', '不太懂矿石的价值'],
    schedule: [
      { ...GARDEN, start: 7, end: 10 },
      { ...GROCERY, start: 10, end: 13 },
      { ...PLAZA_NE, start: 13, end: 17 },
      { ...TAVERN, start: 17, end: 20 },
      { ...PLAZA_SW, start: 20, end: 22 },
    ],
    quest: {
      id: 'elin_sunflowers', title: '花园里的阳光', itemId: 'sunflower', count: 2,
      rewardGold: 280, rewardAffection: 12, desc: '艾琳想用两朵向日葵装点广场喷泉。',
    },
    dialogues: {
      first: '你就是新搬来雾隐农场的朋友吧？我是艾琳，负责照料小镇花园。农场的土地沉睡很久了，但我相信你能让它重新开花。',
      greet: [
        '今天的花坛冒出了新的花苞，看着就让人心情变好。',
        '农场那边还顺利吗？需要种子的话，玛琳的杂货铺里应有尽有。',
        '清晨给花浇水的时候，露珠会在花瓣上滚来滚去，特别可爱。',
        '我在广场边种了一排雏菊，等它们全开了，你一定要来看看。',
      ],
      friend: [
        '你每次来，我都觉得花园里更热闹了一点。',
        '我偷偷给你留了一小包花肥，不过……好像忘在温室里了，下次再给你吧！',
        '其实刚接手花园的时候，我也总把花养蔫。慢慢来，土地会记住你的用心的。',
      ],
      close: [
        '能在这里遇见你真好。以后无论农场遇到什么困难，都可以来找我聊聊。',
        '等春天过去，我们一起在广场办一场花市吧？我已经开始期待了。',
      ],
      special: '这朵干花书签送给你——是我用第一朵盛开的向日葵做的。每当看到它，我就会想起你第一次来小镇的那天。',
      afterQuest: '喷泉边的向日葵开得可好了！大家路过都会多看两眼，谢谢你，农场主。',
      giftLove: '哇……！这正是我最喜欢的，你怎么知道的？我会好好珍惜的！',
      giftLike: '谢谢你，这份心意我很喜欢。',
      giftNeutral: '谢谢你的礼物，我收下啦。',
      giftHate: '呃……这个好像不太适合放在花园里，不过还是谢谢你。',
      questOffer: '对了，广场喷泉旁还缺两朵向日葵。如果你方便的话，能帮我种两朵送来吗？我会准备一份谢礼的。',
      questProgress: '两朵向日葵……我数数看，还差一点呢，不急，花会慢慢长的。',
      questComplete: '太漂亮了！这两朵向日葵把喷泉都映得暖洋洋的。这是说好的谢礼，请收下！',
    },
  },
  {
    id: 'barto', name: '巴尔托', title: '铁匠', personality: '豪爽 · 直率 · 手艺精湛',
    bio: '铁匠铺的主人，嗓门和炉火一样旺。他打出来的农具结实耐用，据说能用上一辈子。',
    color: '#b9694b',
    look: { skin: '#d8a379', hair: '#4a3830', hairStyle: 0, shirt: '#6d4b3d', pants: '#3d4350', hat: 'bandana', hatColor: '#b7493c', beard: true },
    loves: ['copper_bar', 'iron_bar', 'grilled_fish'],
    likes: ['copper_ore', 'iron_ore', 'stone', 'bread', 'scrambled_egg'],
    dislikes: ['berry', 'shell'],
    giftHints: ['欣赏好金属和扎实的饭菜', '对花哨的小玩意儿不感兴趣'],
    schedule: [
      { ...FORGE, start: 7, end: 17 },
      { ...TAVERN, start: 17, end: 21 },
      { ...PLAZA_SE, start: 21, end: 22 },
    ],
    quest: {
      id: 'barto_copper', title: '炉火正旺', itemId: 'copper_ore', count: 5,
      rewardGold: 320, rewardAffection: 12, desc: '巴尔托需要 5 块铜矿石来赶制一批农具。',
    },
    dialogues: {
      first: '哈！你就是那个接手荒废农场的小家伙？好，有胆量！我是巴尔托，这条街上的铁匠。工具钝了、镐子不够硬，尽管来找我。',
      greet: [
        '炉子一响，黄金万两！今天打了三把锄头，胳膊都酸了。',
        '矿洞就在北边山脚下。记住，没有好镐子别往深处钻。',
        '工具用久了记得来升级。铜镐能下二层，铁镐才能进水晶矿洞。',
        '嘿，你身上有矿石的味道——是刚从矿洞回来吧？',
      ],
      friend: [
        '你这人实在，我巴尔托认你这个朋友！',
        '昨天又有人来订农具，我第一个想到的就是你的农场。',
        '要是哪天炉子熄了，大概就是我退休了吧，哈哈哈！',
      ],
      close: [
        '好兄弟，以后你的农具我包了！有什么需要尽管开口。',
        '等忙完这阵子，我请你到酒馆喝一杯，咱们好好聊聊。',
      ],
      special: '这把小铁锤是我年轻时打的第一件作品。送给你，别忘了——好东西都是一锤一锤敲出来的。',
      afterQuest: '哈哈，这批铜矿成色不错！农具赶出来了，谢礼拿好，别跟我客气！',
      giftLove: '哈！好眼光！这东西正合我意，收下收下！',
      giftLike: '不错不错，挺实用的，谢了！',
      giftNeutral: '嗯，心意我领了。',
      giftHate: '这玩意儿能吃吗？不能吃？那还是你自己留着吧。',
      questOffer: '正好，我手头缺五块铜矿石赶工。你要是下矿洞，帮我带几块回来，谢礼少不了你的！',
      questProgress: '五块铜矿石，凑齐了再来找我，我炉子都烧热了。',
      questComplete: '好家伙，一块块都是好矿石！这是说好的谢礼，拿着！',
    },
  },
  {
    id: 'marlene', name: '玛琳', title: '杂货铺老板', personality: '精明 · 热心 · 消息灵通',
    bio: '雾集杂货铺的老板娘，小镇上没有她不知道的事。她总能进到最合适的种子，也乐意给新来的农场主一些建议。',
    color: '#d9a14a',
    look: { skin: '#f1d0b0', hair: '#6e4630', hairStyle: 2, shirt: '#e2b457', pants: '#5b5148', hat: 'none', glasses: true },
    loves: ['strawberry', 'fruit_pie', 'honey'],
    likes: ['tomato', 'corn', 'wheat', 'egg', 'milk', 'apple'],
    dislikes: ['stone', 'crystal'],
    giftHints: ['最爱甜美的水果和蜂蜜', '对沉甸甸的石头没兴趣'],
    schedule: [
      { ...GROCERY, start: 7, end: 19 },
      { ...PLAZA_NE, start: 19, end: 21 },
    ],
    quest: {
      id: 'marlene_strawberry', title: '橱窗里的新品', itemId: 'strawberry', count: 3,
      rewardGold: 260, rewardAffection: 12, desc: '玛琳想收购 3 颗新鲜草莓，做成周末特供果酱。',
    },
    dialogues: {
      first: '哎呀，新面孔！欢迎来到雾集杂货铺。我是玛琳，种子、干草、生活用品，这里都有。农场刚起步的话，先种点白萝卜和小麦最稳妥。',
      greet: [
        '春季的种子都摆在柜台啦，白萝卜、胡萝卜、土豆、草莓……要看看吗？',
        '种下去之后记得每天浇水，不然夜里它们可不长个儿。',
        '下雨天就不用浇水了，老天爷会帮忙，省下不少力气呢。',
        '作物熟了拿来店里，我按公道价收。当然，农场的出货箱也很方便。',
      ],
      friend: [
        '你可是我们店的老顾客了，我给你留了最新鲜的种子。',
        '说实话，你来了以后，镇上的气氛都活跃了不少。',
        '我年轻的时候也梦想过经营一座农场呢，只可惜我更适合打算盘。',
      ],
      close: [
        '以后有什么难处就来找我，别看我爱算账，对朋友可不含糊。',
        '这个月的账本上，你的名字后面画了好多颗小红心呢。',
      ],
      special: '这是我年轻时用的食谱本，里面记着水果派的做法。现在我把它交给你，希望你的餐桌上永远有甜点。',
      afterQuest: '草莓红得像小灯笼！周末的果酱一定大卖。说好的谢礼，一分不少！',
      giftLove: '哎呀呀，这么甜的东西！你真是有心了，我今天一整天都会笑眯眯的。',
      giftLike: '很新鲜的礼物，谢谢你！',
      giftNeutral: '谢谢，我收下啦。',
      giftHate: '这个……放在货架上大概也卖不出去呢，呵呵。',
      questOffer: '如果你种了草莓，能不能匀三颗给我？我想做一批周末特供果酱，谢礼绝对让你满意。',
      questProgress: '三颗草莓，要红透了的哦。凑齐了拿来就行。',
      questComplete: '太棒了！这三颗草莓香气十足。这是说好的谢礼，以后也请多多关照本店！',
    },
  },
  {
    id: 'alan', name: '阿澜', title: '老渔夫 · 鱼具店主', personality: '沉静 · 耐心 · 外冷内热',
    bio: '在雾隐湖边钓了四十年鱼的老渔夫，经营着一间小小的鱼具店。他话不多，但只要聊起鱼，眼睛里就会亮起光。',
    color: '#5d8fa8',
    look: { skin: '#c9976e', hair: '#c9ced2', hairStyle: 0, shirt: '#4f7f96', pants: '#374b5c', hat: 'cap', hatColor: '#395a74', beard: true },
    loves: ['legend', 'bass', 'fish_soup', 'trout'],
    likes: ['catfish', 'salmon', 'tuna', 'seabream', 'carp'],
    dislikes: ['coconut', 'egg'],
    giftHints: ['最懂好鱼的价值', '只对钓鱼相关的东西感兴趣'],
    schedule: [
      { ...TACKLE, start: 6, end: 12 },
      { ...DOCK, start: 12, end: 15 },
      { ...TACKLE, start: 15, end: 19 },
      { ...TAVERN, start: 19, end: 22 },
    ],
    quest: {
      id: 'alan_bass', title: '老渔夫的考题', itemId: 'bass', count: 2,
      rewardGold: 360, rewardAffection: 12, desc: '阿澜想看看你的钓技——带两条鲈鱼来见他。',
    },
    dialogues: {
      first: '……新来的？鱼竿拿稳了再说话。我是阿澜，湖边那间鱼具店是我的。想学钓鱼，先学会等。',
      greet: [
        '浮漂动了别急，等它沉下去再收竿。',
        '清晨和傍晚鱼口最好。夜里去湖边码头，说不定能遇到稀罕东西。',
        '不同的水域有不同的鱼。池塘、湖泊、河流、海边，各有各的脾气。',
        '下雨天别躲屋里。雨天傍晚，河里的大鲶鱼正饿着呢。',
      ],
      friend: [
        '你握竿的手稳多了。看来不是三分钟热度的人。',
        '我年轻时也想过，要是有人一起钓鱼就好了。现在倒也不错。',
        '收线的时候别跟鱼硬拽。顺着它的力道，找时机。',
      ],
      close: [
        '雾隐湖里的传说鱼，我追了半辈子。也许它一直在等一个更有耐心的年轻人。',
        '改天我带你去湖心。那里的风景，比鱼更值得。',
      ],
      special: '这根老浮漂跟了我三十年。现在送给你——记住，钓鱼不是征服，是和水的一次对话。',
      afterQuest: '嗯，两条好鲈鱼，个头匀称。看来我没看错人。谢礼收下。',
      giftLove: '……好鱼。你是懂行的。',
      giftLike: '不错，有心了。',
      giftNeutral: '嗯。谢谢。',
      giftHate: '……我不收这个。拿回去吧。',
      questOffer: '想让我教你几招，就先证明你的耐心。两条鲈鱼，清晨或傍晚在湖里钓。',
      questProgress: '两条鲈鱼。不急，水就在那儿。',
      questComplete: '成色不错。你出师了。这是谢礼，以后鱼具店随时欢迎你。',
    },
  },
  {
    id: 'luna', name: '露娜', title: '暖灯酒馆老板', personality: '热情 · 爽朗 · 擅长倾听',
    bio: '暖灯酒馆的老板娘，笑声能传到广场另一头。她做的炖菜和烤鱼是小镇夜晚最温暖的慰藉。',
    color: '#c96b58',
    look: { skin: '#e8b990', hair: '#a85336', hairStyle: 3, shirt: '#b9583f', pants: '#4e3b38', hat: 'chef' },
    loves: ['fruit_pie', 'pumpkin', 'goat_milk'],
    likes: ['eggplant', 'tomato', 'potato', 'milk', 'grilled_fish', 'mushroom'],
    dislikes: ['copper_ore', 'iron_ore'],
    giftHints: ['热爱南瓜和奶香浓郁的食材', '对冷冰冰的矿石提不起兴趣'],
    schedule: [
      { ...GARDEN, start: 8, end: 10 },
      { ...TAVERN, start: 10, end: 26 },
    ],
    quest: {
      id: 'luna_pumpkin', title: '秋日浓汤', itemId: 'pumpkin', count: 1, rewardGold: 420, rewardAffection: 14,
      desc: '露娜想做一锅招牌南瓜浓汤，需要一颗饱满的南瓜（夏秋可种）。',
    },
    dialogues: {
      first: '欢迎欢迎！我是露娜，暖灯酒馆就是我的小天地。累了、饿了、想找人说话了，推门进来就行！',
      greet: [
        '今天想喝点什么？鱼汤和烤鱼都是现做的哦。',
        '酒馆每天上午十点开门，一直亮灯到深夜。',
        '镇上的人晚上都爱来我这儿坐坐，你要不要也来聊聊天？',
        '艾琳总爱点一杯花茶，巴尔托嘛……他一坐下就要大杯的！',
      ],
      friend: [
        '你一来，店里都亮堂了几分！',
        '做菜和种地其实很像，都要用心等它慢慢变好。',
        '昨天听大家聊起你的农场，每个人都在夸呢。',
      ],
      close: [
        '不管外面多晚，酒馆的灯都会为你留着。',
        '你就像这镇上的小太阳，暖烘烘的。来，这杯算我的！',
      ],
      special: '这是我祖母传下来的铜汤勺。我把它送给你——以后无论在哪，都要记得好好吃饭呀。',
      afterQuest: '南瓜来啦！这金灿灿的颜色，熬出来的汤一定甜到心里。谢礼拿好，今晚给你留一碗！',
      giftLove: '哇哦！这正是我想要的！今晚加菜，算我请客！',
      giftLike: '真不错！我正想着怎么用它呢，谢谢啦！',
      giftNeutral: '谢谢你的心意，来，先坐下歇会儿。',
      giftHate: '这个……后厨可放不下，哈哈，还是你留着吧。',
      questOffer: '对了，能帮我种一颗南瓜吗？我想做一锅招牌浓汤，谢礼一定丰厚！',
      questProgress: '一颗大南瓜，金黄金黄的那种！我锅都刷干净等着啦。',
      questComplete: '完美！就是这种沉甸甸的南瓜！说好的谢礼，收好啦！',
    },
  },
  {
    id: 'xiaoman', name: '小满', title: '小镇小画家', personality: '活泼 · 好奇 · 想象力丰富',
    bio: '刚满十岁的小满喜欢蹲在路边画花、画鱼、画云。她的口袋里永远装着彩色粉笔和没吃完的糖。',
    color: '#e6b24c',
    look: { skin: '#f5d5b8', hair: '#5a3c2c', hairStyle: 1, shirt: '#e8bf52', pants: '#5a7b96', hat: 'cap', hatColor: '#de7b55', scale: 0.8 },
    loves: ['goldfish', 'scrambled_egg', 'berry', 'peach'],
    likes: ['shell', 'apple', 'honey', 'strawberry', 'bread'],
    dislikes: ['catfish', 'wool', 'stone'],
    giftHints: ['喜欢漂亮的小鱼和甜甜的零食', '害怕长得凶的大鱼'],
    schedule: [
      { ...GARDEN, start: 8, end: 12 },
      { ...PLAZA_SE, start: 12, end: 16 },
      { ...DOCK, start: 16, end: 19 },
      { ...TAVERN, start: 19, end: 21 },
    ],
    quest: {
      id: 'xiaoman_goldfish', title: '画里的小金鱼', itemId: 'goldfish', count: 1, rewardGold: 300, rewardAffection: 14,
      desc: '小满想亲眼看看金鱼，好把它画进自己的画里。',
    },
    dialogues: {
      first: '哇！你就是农场的新主人吗？我是小满！我以后可以去看你的小动物吗？我保证不吓到它们！',
      greet: [
        '你看你看！这是我画的母鸡，像不像一朵会走路的云？',
        '我昨天在湖边看到一条好漂亮的鱼，可是它一下子就游走了……',
        '如果把种子种在云朵上，会不会长出棉花糖呀？',
        '妈妈说只要我每天画一张画，长大后就能当大画家！',
      ],
      friend: [
        '你是我的好朋友！这个秘密只告诉你——我的口袋里藏了三颗糖！',
        '等我画满一本画册，第一页就画你的农场！',
        '今天我在广场画了喷泉，可是水花总是画不好，你能教教我吗？',
      ],
      close: [
        '我把你画进我的画里啦！你在笑，旁边还有一座大房子和好多好多花。',
        '以后我也要像你一样，有一个自己的农场，养好多小动物！',
      ],
      special: '这张画送给你！上面是你、我、金鱼，还有一座会发光的小屋。要好好收着哦，这可是我最得意的作品！',
      afterQuest: '金鱼好漂亮！我要把它画下来，贴在广场的公告栏上！谢礼给你，谢谢你陪我！',
      giftLove: '哇——！这是给我的吗？太棒啦！我要把它画下来！',
      giftLike: '嘿嘿，谢谢！你真好！',
      giftNeutral: '谢谢！我收下啦。',
      giftHate: '呜哇……它长得有点吓人……不过、不过我还是谢谢你……',
      questOffer: '你能帮我钓一条金鱼吗？我保证只看一眼，画下来就还给你！我会给你谢礼的！',
      questProgress: '金鱼金鱼，什么时候才来呀？我记得它们喜欢晴天在池塘和湖里晒太阳。',
      questComplete: '哇！真的金鱼！比画里的还漂亮！这是说好的谢礼，谢谢你！',
    },
  },
  {
    id: 'qinghe', name: '青禾', title: '林间采药人', personality: '安静 · 敏锐 · 神秘',
    bio: '住在森林边缘的采药人，熟悉每一棵树、每一种蘑菇。有人说她能听懂风穿过树叶的声音。',
    color: '#6f9a7d',
    look: { skin: '#ecd0b4', hair: '#2f3a36', hairStyle: 3, shirt: '#557765', pants: '#3d4842', hat: 'flower', hatColor: '#d9b4a8' },
    loves: ['mushroom', 'crystal', 'gem'],
    likes: ['berry', 'coconut', 'trout', 'goat_milk', 'honey', 'apple'],
    dislikes: ['legend', 'bass'],
    giftHints: ['珍视森林的馈赠', '不喜欢被当作战利品的鱼'],
    schedule: [
      { ...FOREST, start: 6, end: 12 },
      { ...GROCERY, start: 12, end: 16 },
      { ...FOREST, start: 16, end: 22 },
    ],
    quest: {
      id: 'qinghe_mushroom', title: '雨后的馈赠', itemId: 'mushroom', count: 4,
      rewardGold: 320, rewardAffection: 14, desc: '青禾想收集 4 朵林间蘑菇，晒干后做成草药包。',
    },
    dialogues: {
      first: '……你踩到一株刚冒头的蕨草了。往左半步就好。我是青禾，常年在森林里采药。森林最近在悄悄苏醒，你应该能感觉到。',
      greet: [
        '清晨的森林里有雾，蘑菇会从落叶下面探出头来。',
        '浆果要挑颜色深的摘，那才是熟透了的。',
        '矿洞深处的水晶，和森林里的水晶兰长得很像。只是一个会发光，一个不会。',
        '风从湖面吹过来的时候，树叶会翻出银色的背面。',
      ],
      friend: [
        '你的脚步很轻，森林开始接受你了。',
        '这附近的蘑菇最近长得很好，也许是因为你在照料这片土地。',
        '如果心里烦躁，就去湖边坐一会儿。水会替你把念头理清。',
      ],
      close: [
        '森林深处有一座古老的石龛。等你准备好，我可以带你去看看……或者，你自己去找找看。',
        '你身上有了泥土和青草的味道。这是属于这里的人才会有的气息。',
      ],
      special: '这是我用晨露和月光草编的护身符。它不会让你刀枪不入，但会让你在迷路时听见风的方向。',
      afterQuest: '四朵蘑菇，伞盖完整，香气很足。谢谢你，这些足够我晒一批草药了。',
      giftLove: '……这是森林的礼物。谢谢你愿意把它带给我。',
      giftLike: '很好的东西。我会好好收着。',
      giftNeutral: '谢谢。',
      giftHate: '它本该属于它原来的地方。下次，请让它回去吧。',
      questOffer: '能帮我采四朵蘑菇吗？就在森林里，树根旁、倒木边最容易找到。',
      questProgress: '四朵蘑菇，要挑伞盖没有破损的。森林会指引你的。',
      questComplete: '正好四朵。这是谢礼，也是森林对你的谢意。',
    },
  },
  {
    id: 'haifeng', name: '海风', title: '海滩守望者', personality: '开朗 · 自由 · 行动派',
    bio: '每天清晨沿着海岸线慢跑的海滩守望者，皮肤晒成健康的小麦色。他收集海浪冲上岸的贝壳，也乐于教人海钓。',
    color: '#4f9aa0',
    look: { skin: '#c98f61', hair: '#e8d7ad', hairStyle: 0, shirt: '#4d9a9a', pants: '#e6d7b5', hat: 'cap', hatColor: '#3f858c' },
    loves: ['shell', 'tuna', 'coconut'],
    likes: ['seabream', 'mackerel', 'squid', 'salmon', 'grilled_fish', 'fish_soup'],
    dislikes: ['milk', 'eggplant'],
    giftHints: ['喜欢大海馈赠的一切', '对奶制品和茄子不太感冒'],
    schedule: [
      { ...BEACH, start: 6, end: 12 },
      { ...PLAZA_NE, start: 12, end: 14 },
      { ...BEACH, start: 14, end: 19 },
      { ...TAVERN, start: 19, end: 22 },
    ],
    quest: {
      id: 'haifeng_shell', title: '海浪的收藏', itemId: 'shell', count: 3,
      rewardGold: 280, rewardAffection: 12, desc: '海风想收集 3 枚海贝，做成风铃挂在酒馆门口。',
    },
    dialogues: {
      first: '嘿！新来的农场主对吧？我是海风，负责照看这片海滩。越过小镇东边的小桥就能到，潮水退下去的时候，沙滩上全是宝贝！',
      greet: [
        '今天的浪不大，适合海钓！从东边那座木桥一直走过来就到海滩了。',
        '海边能钓到鲭鱼、海鲷、鱿鱼，运气好的话还有金枪鱼！',
        '退潮后的沙滩上会留下贝壳，仔细找找，它们可漂亮了。',
        '椰子树下偶尔会掉椰子，砸到脑袋可别怪我啊，哈哈！',
      ],
      friend: [
        '你的皮肤都晒黑一点了，越来越像海边的人啦！',
        '每天早上沿着海岸跑一圈，什么烦恼都会被海风吹走。',
        '下次我带你去礁石那边，那里的日出可壮观了。',
      ],
      close: [
        '不管农场多忙，记得偶尔来海边看看。海会一直在这儿等你。',
        '等夏天到了，我们在沙滩上办一场篝火晚会吧！把大家都叫上！',
      ],
      special: '这是我用第一枚捡到的海螺做的哨子。遇到风浪的时候吹响它——虽然我听不见，但大海会听见的。',
      afterQuest: '三枚海贝，形状都很好看！挂起来肯定叮叮当当响个不停。谢啦，朋友！',
      giftLove: '哦！这个太棒了！你简直像海风一样懂我！',
      giftLike: '哈哈，不错不错，谢谢你！',
      giftNeutral: '谢啦，我收下了。',
      giftHate: '呃……这个味道有点上头，还是你自己留着吧。',
      questOffer: '能帮我找三枚海贝吗？沙滩上多转转就有。我想做串风铃挂在酒馆门口。',
      questProgress: '三枚海贝，要完整的哦。退潮的时候去沙滩上找找看！',
      questComplete: '就是它们！听，是不是已经有海浪的声音了？这是谢礼，收好！',
    },
  },
];

export const NPC_MAP: Record<string, NpcDef> = Object.fromEntries(NPCS.map((n) => [n.id, n]));

export function npcSpotAt(npc: NpcDef, hour: number): NpcSpot | null {
  return npc.schedule.find((s) => hour >= s.start && hour < s.end) ?? null;
}

export function npcStatusAt(npc: NpcDef, hour: number): { text: string; active: boolean } {
  const spot = npcSpotAt(npc, hour);
  if (spot) return { text: spot.label, active: true };
  // Find next upcoming spot.
  const next = npc.schedule.find((s) => s.start > hour) ?? npc.schedule[0];
  return { text: `休息中 · 约 ${Math.floor(next.start)}:00 在${next.label}`, active: false };
}
