import type { Messages, ShelfNoteInput } from './en';

/** 简体中文界面文案（ADR-034）。结构必须与 en.ts 完全一致。 */

const ZONE_IN = { fridge: '冷藏', freezer: '冷冻', pantry: '常温储藏' } as const;

export const zh: Messages = {
  languageName: '简体中文',

  common: {
    loading: '加载中…',
    refreshing: '正在刷新…',
    tryAgain: '重试',
    cancel: '取消',
    save: '保存',
    delete: '删除',
    decrease: '减少',
    increase: '增加',
  },

  nav: {
    login: '登录',
    register: '注册账号',
    addItem: '添加食品',
    item: '食品详情',
    editItem: '编辑食品',
    scanBarcode: '扫描条码',
    recognise: '识别食材',
    review: '核对食材',
    recipeIdeas: '食谱建议',
    recipe: '食谱',
    savedRecipes: '收藏的食谱',
    diet: '饮食偏好',
    reminders: '到期提醒',
    poc: '设备检测（PoC）',
    language: '语言',
  },

  tabs: { home: '首页', inventory: '库存', add: '添加', recipes: '食谱', profile: '设置' },

  zone: { fridge: '冷藏室', freezer: '冷冻室', pantry: '储物柜' },
  category: {
    vegetables: '蔬菜', fruits: '水果', dairy: '乳制品', eggs: '蛋类', meat: '肉类', poultry: '禽肉',
    seafood: '海鲜', bakery: '烘焙食品', grains_pasta: '谷物与面食', canned_jarred: '罐头与瓶装',
    condiments_sauces: '调味品与酱料', snacks: '零食', beverages: '饮料',
    frozen_prepared: '速冻与预制食品', leftovers: '剩菜', other: '其他',
  },
  allergen: {
    peanuts: '花生', tree_nuts: '坚果（树坚果）', dairy: '乳制品', eggs: '蛋类', gluten: '麸质',
    soy: '大豆', fish: '鱼类', shellfish: '甲壳类与贝类', sesame: '芝麻',
  },
  diet: { vegetarian: '素食（蛋奶素）', vegan: '纯素', halal: '清真', low_carb: '低碳水' },
  urgency: { expired: '已过期', expiring_soon: '即将到期', fresh: '新鲜', no_date: '无日期' },
  source: { printed: '包装印刷日期', reference: '储存参考', manual: '我自己估计' },
  sourceShort: { printed: '包装印刷日期', reference: '来自储存参考', manual: '你的估计' },

  daysLeft: (n) => {
    if (n == null) return '无到期日期';
    if (n < -1) return `已过期 ${-n} 天`;
    if (n === -1) return '昨天已过期';
    if (n === 0) return '今天到期';
    if (n === 1) return '明天到期';
    return `${n} 天后到期`;
  },

  safety: {
    foodCheck: 'PantryMate 不判断食物是否可以安全食用。请务必自行检查食物状态和包装标签。',
    aiIdentifyOnly: 'AI 只识别这是什么食材，不判断新鲜度、安全性或到期日期。',
    referenceGuidance: '最终日期由你确认。储存参考仅供参考，不代表食品安全保证。',
    aiNoDates: 'AI 不会推测到期日期。储存参考（USDA FoodKeeper）仅供参考，最终日期由你确认。',
    recipeLabels: 'AI 生成的建议。请查看包装标签上的过敏原信息。',
    recipeDisclaimer: 'AI 建议。请查看配料标签上的过敏原信息，烹饪前请自行检查食物状态。',
    demoAi: '演示用 AI 数据：服务器未配置 Gemini 密钥，以下结果是固定的示例数据。',
    expiredItem: '这件食品已过日期。请先自行检查，再决定如何处理。',
  },

  errors: {
    network: '无法连接 PantryMate 服务器。请检查网络后重试。',
    generic: '出了点问题，请重试。',
    lookupFailed: '查询失败。',
    recognitionFailed: '识别失败。',
    api: {
      AI_BUSY: 'AI 服务当前繁忙。请稍后重试，或手动输入食品。',
      AI_TIMEOUT: 'AI 服务响应超时。请重试，或手动输入食品。',
      AI_UNAVAILABLE: 'AI 服务返回了无法使用的结果。请重试，或手动输入食品。',
      LOOKUP_UNAVAILABLE: '商品查询服务暂不可用。请手动填写信息。',
      UNSUPPORTED_MEDIA: '请上传 JPEG、PNG、WebP 或 HEIC 格式的图片。',
      INVALID_IMAGE: '无法读取这张照片，请换一张试试。',
      PHOTO_REQUIRED: '请附上一张照片。',
      ITEM_CLOSED: '已用完或已丢弃的食品不能再编辑。',
      NOT_FOUND: '未找到，可能已被删除。',
      UNAUTHENTICATED: '登录已失效，请重新登录。',
      UNKNOWN_ITEM: '所选食品中有一项已不在库存中。请刷新后重试。',
      NO_USABLE_INGREDIENTS: '所选食品都已过期。请选择未过期的食品。',
      INVALID_BARCODE: '这不是有效的 EAN/UPC 条码。',
      VALIDATION_ERROR: '部分信息无效。请检查表单后重试。',
      RATE_LIMITED: '请求过于频繁，请稍候再试。',
      INTERNAL: '服务器错误，请稍后再试。',
    },
  },

  welcome: {
    tagline: '在食物过期前，把手头的食材用掉。',
    steps: [
      ['记录', '手动、扫条码或拍照记录食品。'],
      ['提醒', '食物到期前在手机上提醒你。'],
      ['识别', 'AI 建议食材名称，由你确认。'],
      ['做饭', '优先使用临期食材的食谱建议。'],
    ],
    getStarted: '开始使用',
    haveAccount: '我已有账号',
  },

  auth: {
    devNotice: '开发模式登录：安全账号服务尚未连接。密码不会被校验或保存。请勿使用真实个人信息。',
    email: '邮箱',
    password: '密码',
    invalidEmail: '请输入有效的邮箱地址。',
    passwordShort: '密码至少需要 8 个字符。',
    submitLogin: '登录',
    submitRegister: '注册账号',
    toRegister: '第一次使用？注册账号',
    toLogin: '已有账号？去登录',
    confirmEmail: '账号已创建。请打开我们发到你邮箱的确认链接，然后登录。',
    badCredentials: '邮箱或密码不正确。',
    notConfirmed: '请先确认邮箱（查看收件箱），然后再登录。',
    exists: '该邮箱已注册。请直接登录。',
    rateLimit: '尝试次数过多。请等几分钟后再试。',
    network: '无法连接账号服务。请检查网络后重试。',
  },

  home: {
    remindersOff: '到期提醒未开启。点此开启。不开启也可以正常使用看板。',
    today: (date) => `今天是 ${date}`,
    useFirst: '优先使用',
    nothingSoonTitle: '近期没有即将到期的食品',
    nothingSoonBody: '3 天内到期的食品会显示在这里。',
    emptyTitle: '库存是空的',
    emptyBody: '添加第一件食品，开始追踪到期日期。',
    addItem: '添加食品',
    cook: '用临期食材找食谱',
    expiredStay: '已过期的食品会一直保留在列表中，直到你标记为已用完或已丢弃。',
  },

  inventory: {
    allStorage: '全部位置',
    all: '全部',
    emptyTitle: '这里没有食品',
    emptyBody: '换个筛选条件，或添加食品。',
    addItem: '添加食品',
  },

  add: {
    prompt: '你想怎样添加食品？',
    manual: ['手动输入', '填写名称、存放位置和到期日期。'],
    barcode: ['扫描条码', '包装食品：自动填写名称和品牌。'],
    photo: ['拍照识别', 'AI 建议食材名称，每一项都由你核对。'],
  },

  profile: {
    account: '账号',
    settings: '设置',
    languageMore: '跟随手机设置等更多选项',
    devSignIn: '开发模式登录（安全账号待接入）',
    diet: '饮食偏好',
    noAllergen: (a) => `不含${a}`,
    none: '未设置',
    reminders: '到期提醒',
    remindersOn: (lead, onDay, hour) => `提前 ${lead} 天${onDay ? '及到期当天' : ''}，${hour}:00 提醒`,
    remindersOff: '已关闭：未授予通知权限',
    language: '语言',
    deviceChecks: '设备检测',
    deviceChecksBody: '用于项目报告的相机、条码和提醒测试',
    signOut: '退出登录',
  },

  language: {
    intro: '选择 PantryMate 在这部手机上显示的语言。',
    system: '跟随手机设置',
    systemNow: (name) => `当前为${name}`,
    note: 'AI 生成的食谱内容和 USDA FoodKeeper 商品名称保持英文，以便过敏与饮食规则检查能够读取。',
  },

  recipes: {
    saved: '收藏的食谱',
    fromPhoto: '拍照找食谱',
    choose: '选择食材。即将到期的食品已为你选好。',
    emptyTitle: '没有可用于做饭的食材',
    emptyBody: '先往库存里添加食品，或拍一张食材照片。',
    expiredNotOffered: '已过期的食品不会用于食谱。',
    find: (n) => `查找食谱（${n}）`,
    chooseFirst: '请先选择食材。',
    asking: '正在询问食谱助手…可能需要几秒钟',
    excludedExpired: (list) => `因已过期而未使用：${list}`,
    addedExpiring: (list) => `同时使用你库存中即将过期的食材：${list}`,
    excludedConflicts: (list) => `因与你的过敏或饮食设置冲突而未使用：${list}`,
    fromInventory: (list) => `来自你的库存：${list}`,
    noneTitle: '这次没有合适的食谱',
    noneRejected: '部分建议不符合你的饮食设置，已被移除。',
    noneTry: '试试选择其他食材。',
    cardMeta: (min, ingredients, toBuy) => `${min} 分钟 · ${ingredients} 种食材 · 需购买 ${toBuy} 种`,
    usesExpiring: (list) => `使用临期食材：${list}`,
    verifyDiet: '请根据你的饮食要求核对食材',
    hidden: (n) => `有 ${n} 个建议与你的过敏或饮食设置冲突，已隐藏。`,
    different: '换一批建议',
    notFound: '未找到该食谱。',
    meta: (min, servings) => `${min} 分钟 · ${servings} 人份`,
    verifyBefore: '烹饪前请核对：',
    save: '收藏食谱',
    unsave: '取消收藏',
    ingredients: '食材',
    legend: '✓ 库存中已有 · ○ 需要购买',
    missing: '缺少的食材',
    swaps: '简单替换',
    steps: '步骤',
    savedEmptyTitle: '还没有收藏的食谱',
    savedEmptyBody: '在任意食谱上点“收藏食谱”，即可保存在这里。',
  },

  itemForm: {
    barcode: (code, brand) => `条码 ${code}${brand ? ` · ${brand}` : ''}`,
    name: '名称',
    namePlaceholder: '例如：牛奶',
    category: '类别',
    storage: '存放位置',
    quantity: '数量',
    unit: '单位',
    unitPlaceholder: '个、g、L',
    expiry: '到期日期（YYYY-MM-DD）',
    today: '今天',
    plus3: '+3 天',
    plus1w: '+1 周',
    plus1m: '+1 个月',
    suggest: '按储存参考建议日期',
    sourceQuestion: '这个日期来自哪里？',
    errName: '请输入名称',
    errDate: '请按 YYYY-MM-DD 格式输入日期',
    errUnit: '请输入单位',
    errQty: '数量必须大于 0',
    save: '确认并保存',
    filledMine: '已根据你以前用这个条码保存的食品自动填写。请核对信息并设置新的到期日期。',
    filledOff: '已根据 Open Food Facts 自动填写。保存前请核对名称和类别。',
  },

  item: {
    expiryLine: (date, source) => `到期日期：${date}（${source}）`,
    quantity: (unit) => `数量（${unit}）`,
    used: '标记为已用完',
    thrown: '标记为已丢弃',
    edit: '编辑信息',
    deleteTitle: '删除这件食品？',
    deleteBody: '将删除该食品及其提醒。',
    confirmChanges: '确认修改',
  },

  barcode: {
    cameraNeeded: 'PantryMate 需要使用相机读取条码。此模式下不会拍照。',
    allowCamera: '允许使用相机',
    enterManually: '手动输入',
    enterItemManually: '手动输入食品',
    enterInstead: '改为手动输入',
    point: '将相机对准包装上的条码。',
    lookingUp: (code) => `正在查询 ${code}…`,
    notFound: (code) => `未找到 ${code} 对应的商品。你可以手动输入，条码会保留。`,
    scanAgain: '重新扫描',
    pocDecoded: (n) => `PoC-3 已解码条码：${n}`,
  },

  photo: {
    intro: '拍一张包含一种或多种食材的照片。AI 会建议名称和类别；保存前每一项都由你核对。',
    analysing: '正在分析照片…',
    retrySame: '用同一张照片重试',
    take: '拍照',
    library: '从相册选择',
    manual: '手动输入食品',
    cameraPermission: '拍照需要相机权限。你也可以从相册中选择。',
    shutter: '拍照',
  },

  confirm: {
    analysed: (seconds, kb) => `分析用时 ${seconds} 秒 · 照片 ${kb} KB`,
    noneTitle: '没有识别出食材',
    noneBody: '换一张光线更好的照片，或自己添加食品。',
    retake: '重新拍照',
    step1: '第 1 步（共 2 步）· 逐项核对建议：修改名称、更正类别、删除错误项或补充遗漏项。',
    step2: '第 2 步（共 2 步）· 为每项设置存放位置、数量和到期日期。可填写包装印刷日期，或使用可调整的储存参考。',
    ingredient: '食材',
    ingredientConfidence: (pct) => `食材（AI 置信度 ${pct}%）`,
    remove: '删除',
    removeA11y: (name) => `删除 ${name}`,
    lowConfidence: '置信度较低，请仔细核对这一项。',
    storageDays: '储存天数（可修改）',
    expiryFromRef: '到期日期（来自储存参考，请核对）',
    expiryPrinted: '包装印刷的到期日期（YYYY-MM-DD）',
    refOne: '查看此项的储存参考',
    addRow: '+ 添加食材',
    toInventory: (n) => `将 ${n} 项加入库存`,
    toRecipes: '用这些食材找食谱',
    refAll: '按储存参考建议日期',
    save: (n) => `确认并保存 ${n} 项`,
    back: '返回核对',
    stillMissing: (list) => `仍缺少：${list}`,
    savedSome: (n) => `已保存 ${n} 项。`,
    problem: { expiry: '到期日期', quantity: '数量', unit: '单位' },
    listSep: '；',
  },

  shelfNote: (r: ShelfNoteInput) => {
    const z = ZONE_IN[r.zone];
    const check = '仅供参考。请查看包装日期并自行检查食物状态，必要时修改。';
    const who = r.basis === 'product' && r.product ? `USDA FoodKeeper，${r.product}` : null;
    if (who) {
      switch (r.status) {
        case 'days': {
          const min = r.days ?? 0;
          const max = r.maxDays ?? min;
          const range = min === max ? `${min} 天` : `${min}–${max} 天`;
          const when = min === 0 ? '建议当天食用' : `建议取较短的 ${min} 天`;
          return `${who}：${z} ${range}（${when}）。${check}`;
        }
        case 'use_by': return `${who}：${z}时请以包装上的“使用期限”为准。请输入包装印刷的日期。`;
        case 'ripe': return `${who}：${z}至成熟即可，没有固定时间。请输入你认为合适的日期。`;
        case 'indef': return `${who}：${z}可长期保存。如包装上有日期，请输入该日期。`;
        case 'not_recommended': return `${who}：不建议${z}。请考虑其他存放位置。`;
        default: break;
      }
    }
    if (r.days != null) return `此类别的一般估计：${z}约 ${r.days} 天。${check}`;
    return `暂无此食品${z}的储存参考。请自行输入日期。`;
  },

  dietPage: {
    onboarding: '告诉我们需要避开什么。食谱建议会遵守这些设置，之后也可以修改。',
    allergies: '过敏与不耐受',
    diet: '饮食类型',
    notice: '明显违反这些设置的食谱会被移除。无法判断的食材会标记为“请核对”。请务必阅读商品标签。',
    save: '保存偏好',
    skip: '暂时跳过',
  },

  notif: {
    permission: '通知权限',
    allowed: '已允许',
    blocked: '已在系统设置中关闭',
    notYet: '尚未允许',
    turnOn: '开启到期提醒',
    openSettings: '打开系统设置',
    withoutPermission: '没有通知权限时，App 仍会显示保质期看板，只是不会发出提醒。',
    when: '提醒时间',
    daysBefore: '提前天数',
    onDay: '到期当天也提醒',
    time: '提醒时刻',
    atHour: (h) => `每天 ${h}:00。提醒只保存在这部手机上；修改设置会更新全部提醒。`,
    onScheduled: (n) => `提醒已开启，已安排 ${n} 条提醒。`,
    onNoInventory: '提醒已开启，但无法加载库存。下次启动 App 时会设置提醒。',
    blockedMsg: '通知已在系统设置中关闭。',
    saved: (n) => `已保存。这部手机上已安排 ${n} 条提醒。`,
    savedNoInventory: '已保存，但无法更新提醒（库存未加载）。下次启动 App 时会更新。',
    count: (n) => `这部手机上当前有 ${n} 条待发提醒。`,
  },

  reminder: {
    channel: '到期提醒',
    leadTitle: (name, n) => `${name} 将在 ${n} 天后到期`,
    leadBody: '记得尽快使用。打开 PantryMate 查看食谱建议。',
    dayTitle: (name) => `${name} 今天到期`,
    dayBody: '使用前请先检查食物状态。',
  },

  poc: {
    notice: '请在真机上进行这些检测，并把结果抄写到 PoC 测试记录中。结果不会自动保存。日志保持英文，便于直接复制。',
    env: '运行环境（PoC-1）',
    ping: '测试 API 连接',
    log: '日志（最新在前）',
    noResults: '暂无结果。',
    camera: '相机与压缩（PoC-3）',
    takeCompress: '拍照并压缩',
    pickCompress: '选图并压缩',
    barcodeTest: '条码解码测试',
    notif: '本地通知（PoC-5）',
    in15: '15 秒后发送测试通知',
    in60: '60 秒后发送测试通知',
    cancelLast: '取消最近一条测试通知',
    list: '列出已安排的通知',
  },
};
