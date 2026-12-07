// Clean Blank-Slate Configuration & Reference Tools for Welcome to Ella's English class
// Zero preloaded demo textbooks/papers — ready for teacher's real materials.

export const DEFAULT_BRAND_TITLE = "Welcome to Ella’s English class";

// Empty initial arrays — teacher imports their own real units, papers & listening audio
export const INITIAL_VOCAB_UNITS = [];
export const INITIAL_READING_PAPERS = [];
export const INITIAL_GRAMMAR_PAPERS = [];
export const INITIAL_EXERCISE_PAPERS = [];
export const INITIAL_LISTENING_LESSON = {
  title: '',
  audioUrl: '',
  sentences: []
};
export const INITIAL_WRITING_TASKS = [];

export const DEFAULT_CLASS_ROSTER = [
  '林致远', '陈思涵', '张宇航', '周明轩', '吴若琳',
  '刘嘉豪', '黄诗琪', '赵奕辰', '孙艺萌', '徐子墨',
  '朱佳怡', '胡皓轩', '郭梓涵', '何俊熙', '罗欣妍',
  '高宇泽', '梁梦琪', '郑博文', '谢语桐', '宋泽宇'
];

// Analytical Reference Engine: Gaokao High-Frequency Secondary Meanings (高考熟词生义核心库)
// Automatically scans ANY English passage uploaded by the teacher.
export const GAOKAO_SECONDARY_MEANINGS = [
  { word: 'address', forms: ['addressed', 'addressing', 'addresses'], pos: 'v.', common: '地址', gaokao: '处理、解决；向……发表演说', example: 'address the urgent problem', zh: '处理/解决紧迫问题' },
  { word: 'course', forms: ['courses'], pos: 'n.', common: '课程；路线', gaokao: '一道菜；进程；球场', example: 'the main course of the dinner', zh: '晚宴的主菜' },
  { word: 'digest', forms: ['digested', 'digesting', 'digests'], pos: 'v. / n.', common: '消化（食物）', gaokao: '领会、彻底理解；n. 文摘', example: 'digest the complex rules', zh: '彻底理解复杂的规则' },
  { word: 'develop', forms: ['developed', 'developing', 'develops'], pos: 'v.', common: '发展', gaokao: '养成（习惯）；患（病）；冲洗（照片）', example: 'develop a healthy routine', zh: '养成健康的日常习惯' },
  { word: 'objective', forms: ['objectives'], pos: 'n. / adj.', common: '客观的', gaokao: 'n. 目标，目的', example: 'achieve our primary objective', zh: '实现首要目标' },
  { word: 'claim', forms: ['claimed', 'claiming', 'claims'], pos: 'v.', common: '声称', gaokao: '（灾难/疾病）夺走生命；认领', example: 'The storm claimed several lives.', zh: '风暴夺走了数条生命。' },
  { word: 'acknowledge', forms: ['acknowledged', 'acknowledging'], pos: 'v.', common: '承认', gaokao: '公开感谢；向……打招呼', example: 'acknowledge their generous support', zh: '对他们的慷慨支持表示感谢' },
  { word: 'pack', forms: ['packed', 'packing', 'packs'], pos: 'v.', common: '打包', gaokao: '挤满、排满（be packed with）', example: 'a hall packed with students', zh: '挤满学生的大厅' },
  { word: 'bar', forms: ['bars', 'barred'], pos: 'n. / v.', common: '酒吧；条块', gaokao: 'v. 禁止、阻拦；n. 障碍', example: 'bar visitors from entering', zh: '禁止游客进入' },
  { word: 'feature', forms: ['featured', 'featuring', 'features'], pos: 'v. / n.', common: '特征', gaokao: 'v. 以……为特色；由……主演', example: 'The festival features folk music.', zh: '节日以民乐为特色。' },
  { word: 'cover', forms: ['covered', 'covering', 'covers'], pos: 'v.', common: '覆盖', gaokao: '报道；走过（路程）；够支付；涵盖', example: 'cover the travel expenses', zh: '足够支付旅费' },
  { word: 'observe', forms: ['observed', 'observing'], pos: 'v.', common: '观察', gaokao: '遵守（规则）；庆祝（节日）', example: 'observe traditional festivals', zh: '庆祝传统节日' },
  { word: 'count', forms: ['counted', 'counting', 'counts'], pos: 'v.', common: '数数', gaokao: '重要、有价值（= matter）；算作', example: 'Every single effort counts.', zh: '每一份努力都至关重要。' },
  { word: 'matter', forms: ['mattered', 'mattering', 'matters'], pos: 'v.', common: '事情、物质', gaokao: 'v. 要紧、起重要作用', example: 'Attitude matters most.', zh: '态度最为重要。' },
  { word: 'deliver', forms: ['delivered', 'delivering'], pos: 'v.', common: '投递、送货', gaokao: '发表（演讲）；兑现（承诺）；接生', example: 'deliver an inspiring speech', zh: '发表鼓舞人心的演讲' },
  { word: 'promise', forms: ['promised', 'promising'], pos: 'v. / adj.', common: '承诺', gaokao: '预示、有……希望；promising 有前途的', example: 'a promising young scientist', zh: '有前途的青年科学家' },
  { word: 'fine', forms: ['fined', 'fining'], pos: 'n. / v. / adj.', common: '好的', gaokao: 'n./v. 罚款；adj. 精细的、微小的', example: 'pay a heavy fine', zh: '缴纳高额罚款' },
  { word: 'novel', forms: [], pos: 'adj.', common: '小说', gaokao: 'adj. 新颖的、新奇的', example: 'a novel approach to learning', zh: '一种新颖的学习方法' },
  { word: 'spring', forms: ['sprang', 'sprung'], pos: 'v. / n.', common: '春天；泉水', gaokao: 'v. 突然跳起、涌现（spring up）', example: 'New bookstores sprang up.', zh: '新书店雨后春笋般涌现。' },
  { word: 'plant', forms: ['planted', 'planting', 'plants'], pos: 'n. / v.', common: '植物；种植', gaokao: 'n. 工厂、发电厂；v. 牢牢放置', example: 'a solar power plant', zh: '太阳能发电厂' },
  { word: 'spot', forms: ['spotted', 'spotting', 'spots'], pos: 'v. / n.', common: '斑点；地点', gaokao: 'v. 发现、认出', example: 'spot a subtle clue', zh: '发现一条细微线索' },
  { word: 'strike', forms: ['struck', 'striking'], pos: 'v.', common: '敲打；罢工', gaokao: '突然想到；给……留下印象；侵袭', example: 'An idea suddenly struck her.', zh: '她突然灵光一现。' },
  { word: 'weather', forms: ['weathered', 'weathering'], pos: 'v.', common: '天气', gaokao: 'v. 经受住、渡过（难关）', example: 'weather the crisis together', zh: '共同渡过危机' },
  { word: 'sound', forms: ['sounded'], pos: 'adj.', common: '声音；听起来', gaokao: 'adj. 合理的、可靠的；酣睡的', example: 'a sound argument', zh: '有理有据的论点' },
  { word: 'reserve', forms: ['reserved', 'reserving'], pos: 'v. / n.', common: '预订', gaokao: 'n. 自然保护区；adj. reserved 矜持的', example: 'a wildlife reserve', zh: '野生动物保护区' },
  { word: 'ground', forms: ['grounds'], pos: 'n.', common: '地面', gaokao: 'n. 场地/园区（grounds）；充分理由', example: 'on the grounds of safety', zh: '出于安全理由' },
  { word: 'sharp', forms: ['sharpen', 'sharpened'], pos: 'adj. / v.', common: '锋利的', gaokao: '敏锐的；急剧的；整点；sharpen 提升', example: 'at 8 o’clock sharp', zh: '八点整' },
  { word: 'draw', forms: ['drew', 'drawn', 'drawing'], pos: 'v.', common: '画画', gaokao: '提取（draw out）；吸引；得出结论', example: 'draw a reasonable conclusion', zh: '得出合理结论' },
  { word: 'property', forms: ['properties'], pos: 'n.', common: '财产、房产', gaokao: '（化学/物理/药用）特性、性质', example: 'healing properties', zh: '疗愈特性' },
  { word: 'stand', forms: ['stood', 'standing'], pos: 'v.', common: '站立', gaokao: '忍受；经受得起；代表（stand for）', example: 'stand the test of time', zh: '经受住时间的考验' },
  { word: 'still', forms: ['stilled'], pos: 'adj. / v.', common: '仍然', gaokao: 'adj. 静止的、平静的；v. 使平静', example: 'stand still in silence', zh: '静静地站着不动' },
  { word: 'desert', forms: ['deserted', 'deserting'], pos: 'v.', common: '沙漠', gaokao: 'v. 遗弃、离弃；adj. deserted 荒凉无人的', example: 'a deserted village', zh: '一座荒凉的村庄' },
  { word: 'consume', forms: ['consumed', 'consuming'], pos: 'v.', common: '消费', gaokao: '消耗；吃喝；（情感）充满内心', example: 'consumed with guilt', zh: '内心充满愧疚' },
  { word: 'freeze', forms: ['froze', 'frozen'], pos: 'v.', common: '结冰', gaokao: '（因惊恐）僵住、呆住', example: 'She froze in shock.', zh: '她震惊得僵在原地。' },
  { word: 'flood', forms: ['flooded', 'flooding'], pos: 'v.', common: '洪水', gaokao: '（记忆/情绪/人群）涌上心头、涌入', example: 'Warm memories flooded back.', zh: '温暖的回忆涌上心头。' }
];

// Reference Tool for New Gaokao Writing (读后续写微技能升格语料 + 应用文框架)
export const WRITING_UPGRADE_BANK = {
  continuation: [
    {
      category: '喜悦与激动',
      basic: 'He was very happy.',
      upgraded: 'A wave of sheer joy swept over him, his eyes sparkling with excitement.',
      skill: '无灵主语 + 独立主格',
      zh: '一阵纯粹的喜悦席卷了他的心头，双眼闪烁着激动的光芒。'
    },
    {
      category: '紧张与害怕',
      basic: 'She felt very nervous and afraid.',
      upgraded: 'Her heart hammered wildly against her ribs, and her palms grew damp with sweat.',
      skill: '生理细节描写（心跳+手心）',
      zh: '她的心在胸膛里剧烈撞击，掌心渗出了冷汗。'
    },
    {
      category: '羞愧与后悔',
      basic: 'I felt sorry for what I had done.',
      upgraded: 'Consumed with a deep sense of guilt, I hung my head, unable to meet her forgiving eyes.',
      skill: '过去分词作状语 + 动作链',
      zh: '内心被深深的愧疚吞噬，我低下头，不敢直视她宽容的双眼。'
    },
    {
      category: '感动与落泪',
      basic: 'She cried because she was moved.',
      upgraded: 'Tears blurred her vision as warmth welled up inside her chest.',
      skill: '无灵主语 + 情感意象',
      zh: '暖意在胸中涌动，泪水模糊了她的视线。'
    },
    {
      category: '动作链推进',
      basic: 'He ran to the door and opened it quickly.',
      upgraded: 'Dashing across the hallway, he grabbed the handle and flung the door wide open.',
      skill: 'V-ing 伴随 + 精准动词三连',
      zh: '他疾步穿过走廊，一把抓住门把，猛地推开了大门。'
    },
    {
      category: '环境烘托结尾',
      basic: 'The weather was nice and everyone smiled.',
      upgraded: 'Bathed in the golden afternoon sunlight, we realized that small acts of kindness always echo far beyond the moment.',
      skill: '环境描写 + 主题升华尾句',
      zh: '沐浴在金色的午后阳光里，我们懂得了微小的善意总会在时光之外久久回响。'
    }
  ],
  practical: [
    {
      genre: '邀请信 (Invitation)',
      structure: '① 写信目的 + 活动基本信息（时间/地点/主题）→ ② 活动亮点与议程（2-3 点）→ ③ 诚挚期待与回复方式',
      openLine: 'Knowing that you have a keen interest in ..., I am writing to extend a sincere invitation to you to participate in ...',
      closeLine: 'We would be honored by your presence. Please let me know at your earliest convenience if you can make it.'
    },
    {
      genre: '建议信 (Advice)',
      structure: '① 表达理解/肯定现状 + 表明提建议目的 → ② 分条建议 + 理由/预期效果（First / Moreover / Equally important）→ ③ 祝愿采纳',
      openLine: 'Learning that you are looking for ways to improve ..., I am more than willing to share several practical suggestions with you.',
      closeLine: 'I sincerely hope these proposals will prove helpful. Feel free to reach out if further details are needed.'
    },
    {
      genre: '活动报道 (News Report)',
      structure: '① 导语（5W1H：时间/地点/人物/事件/目的）→ ② 过程亮点（精彩环节 + 师生互动）→ ③ 活动反响与深远意义',
      openLine: 'Aimed at enriching students’ campus life and raising awareness of ..., an inspiring activity themed "..." was successfully held in our school hall last Friday.',
      closeLine: 'The event turned out to be a resounding success, leaving every participant both refreshed and deeply inspired.'
    },
    {
      genre: '演讲稿 (Speech)',
      structure: '① 问候称呼 + 引出主题 → ② 核心论点 + 具体事例/排比增强感染力 → ③ 呼吁行动 + 致谢',
      openLine: 'Good morning, distinguished teachers and fellow students! It is my great privilege to stand here today and deliver a speech on ...',
      closeLine: 'Let us take action right from this very moment! Thank you for your attentive listening.'
    }
  ]
};
