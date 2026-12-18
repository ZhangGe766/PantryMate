import type { Allergen, Category, Diet, ExpirySource, Urgency, Zone } from '../lib/types';

/**
 * English UI text: the source catalogue (ADR-034). zh.ts and th.ts must have exactly the same
 * shape (`Messages`), so a missing or extra key is a type error.
 * Text that depends on a number or name is a function, so each language can order words its own way.
 */

/** Structured shelf-life reference, rendered into a note in the user's language. */
export interface ShelfNoteInput {
  basis: 'product' | 'category' | 'none';
  status: 'days' | 'use_by' | 'ripe' | 'indef' | 'not_recommended' | 'none';
  days: number | null;
  maxDays: number | null;
  /** FoodKeeper product name (USDA data, English), when basis is 'product'. */
  product: string | null;
  zone: Zone;
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const ZONE: Record<Zone, string> = { fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry' };
const ZONE_IN: Record<Zone, string> = { fridge: 'in the fridge', freezer: 'in the freezer', pantry: 'in the pantry' };

export const en = {
  languageName: 'English',

  common: {
    loading: 'Loading…',
    refreshing: 'Refreshing…',
    tryAgain: 'Try again',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    decrease: 'Decrease',
    increase: 'Increase',
  },

  nav: {
    login: 'Log in',
    register: 'Create account',
    addItem: 'Add item',
    item: 'Item',
    editItem: 'Edit item',
    scanBarcode: 'Scan barcode',
    recognise: 'Recognise ingredients',
    review: 'Review ingredients',
    recipeIdeas: 'Recipe ideas',
    recipe: 'Recipe',
    savedRecipes: 'Saved recipes',
    diet: 'Dietary preferences',
    reminders: 'Reminders',
    poc: 'Device checks (PoC)',
    language: 'Language',
  },

  tabs: { home: 'Home', inventory: 'Inventory', add: 'Add', recipes: 'Recipes', profile: 'Settings' },

  zone: ZONE,
  category: {
    vegetables: 'Vegetables', fruits: 'Fruits', dairy: 'Dairy', eggs: 'Eggs', meat: 'Meat', poultry: 'Poultry',
    seafood: 'Seafood', bakery: 'Bakery', grains_pasta: 'Grains & pasta', canned_jarred: 'Canned & jarred',
    condiments_sauces: 'Condiments & sauces', snacks: 'Snacks', beverages: 'Beverages',
    frozen_prepared: 'Frozen & prepared', leftovers: 'Leftovers', other: 'Other',
  } as Record<Category, string>,
  allergen: {
    peanuts: 'Peanuts', tree_nuts: 'Tree nuts', dairy: 'Dairy', eggs: 'Eggs', gluten: 'Gluten',
    soy: 'Soy', fish: 'Fish', shellfish: 'Shellfish', sesame: 'Sesame',
  } as Record<Allergen, string>,
  diet: { vegetarian: 'Vegetarian', vegan: 'Vegan', halal: 'Halal', low_carb: 'Low-carb' } as Record<Diet, string>,
  urgency: { expired: 'Expired', expiring_soon: 'Expiring soon', fresh: 'Fresh', no_date: 'No date' } as Record<Urgency, string>,
  /** Chip labels: where the date comes from. */
  source: { printed: 'Printed on package', reference: 'Storage reference', manual: 'My estimate' } as Record<ExpirySource, string>,
  /** Item detail: the same, as a short phrase in brackets. */
  sourceShort: { printed: 'printed date', reference: 'from storage reference', manual: 'your estimate' } as Record<ExpirySource, string>,

  daysLeft: (n: number | null): string => {
    if (n == null) return 'No expiry date';
    if (n < -1) return `Expired ${-n} days ago`;
    if (n === -1) return 'Expired yesterday';
    if (n === 0) return 'Expires today';
    if (n === 1) return 'Expires tomorrow';
    return `Expires in ${n} days`;
  },

  /** Food-safety boundary text (CLAUDE.md, SRS §5). Never claim food is safe. */
  safety: {
    foodCheck: 'PantryMate does not judge whether food is safe to eat. Always check the food and its label yourself.',
    aiIdentifyOnly: 'The AI only identifies what the food is. It does not check freshness, safety or expiry dates.',
    referenceGuidance: 'You confirm the final date. Storage references are guidance, not a food-safety guarantee.',
    aiNoDates: 'The AI never guesses expiry dates. Storage references (USDA FoodKeeper) are guidance; you confirm the final date.',
    recipeLabels: 'AI-generated suggestion. Check labels for allergens.',
    recipeDisclaimer: 'AI suggestions. Check ingredient labels for allergens and inspect food before cooking.',
    demoAi: 'Demo AI data: the server is running without a Gemini key. Results below are fixed sample data.',
    expiredItem: 'This item is past its date. Check it before deciding what to do.',
  },

  errors: {
    network: 'Cannot reach the PantryMate server. Check your connection and try again.',
    generic: 'Something went wrong. Please try again.',
    lookupFailed: 'Lookup failed.',
    recognitionFailed: 'Recognition failed.',
    /** By API error code (docs/API_SPEC.md). Codes not listed show the server's message. */
    api: {
      AI_BUSY: 'The AI service is busy right now. Please try again in a moment or enter items manually.',
      AI_TIMEOUT: 'The AI service took too long. Please retry or enter items manually.',
      AI_UNAVAILABLE: 'The AI service returned an unusable answer. Please retry or enter items manually.',
      LOOKUP_UNAVAILABLE: 'Product lookup is unavailable. Enter the details manually.',
      UNSUPPORTED_MEDIA: 'Upload a JPEG, PNG, WebP or HEIC image.',
      INVALID_IMAGE: 'The photo could not be read. Please try another photo.',
      PHOTO_REQUIRED: 'Please attach a photo.',
      ITEM_CLOSED: 'Used-up or thrown-away items cannot be edited.',
      NOT_FOUND: 'Not found. It may have been deleted.',
      UNAUTHENTICATED: 'Your session has ended. Please log in again.',
      UNKNOWN_ITEM: 'One of the selected items is no longer in your inventory. Refresh and try again.',
      NO_USABLE_INGREDIENTS: 'All selected items are expired. Choose items that have not expired.',
      INVALID_BARCODE: 'This is not a valid EAN/UPC barcode.',
      VALIDATION_ERROR: 'Some details are not valid. Check the form and try again.',
      RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
      INTERNAL: 'Server error. Please try again later.',
    } as Record<string, string>,
  },

  welcome: {
    tagline: 'Use what you have before it expires.',
    steps: [
      ['Track', 'Log groceries by hand, barcode or photo.'],
      ['Get reminded', 'Local alerts before food expires.'],
      ['Recognise', 'AI suggests ingredient names; you confirm.'],
      ['Cook', 'Recipe ideas that use expiring food first.'],
    ] as [string, string][],
    getStarted: 'Get started',
    haveAccount: 'I already have an account',
  },

  auth: {
    devNotice: 'Development sign-in: the secure account service is not connected yet. Your password is not checked or stored. Do not use real personal data.',
    email: 'Email',
    password: 'Password',
    invalidEmail: 'Enter a valid email address.',
    passwordShort: 'Password must be at least 8 characters.',
    submitLogin: 'Log in',
    submitRegister: 'Create account',
    toRegister: 'New here? Create an account',
    toLogin: 'Already have an account? Log in',
    confirmEmail: 'Account created. Open the confirmation link we emailed you, then log in.',
    badCredentials: 'Email or password is incorrect.',
    notConfirmed: 'Please confirm your email first (check your inbox), then log in.',
    exists: 'An account with this email already exists. Try logging in.',
    rateLimit: 'Too many attempts. Please wait a few minutes and try again.',
    network: 'Cannot reach the account service. Check your connection and try again.',
  },

  home: {
    remindersOff: 'Reminders are off. Tap to turn on expiry reminders. Your dashboard works either way.',
    today: (date: string) => `Today is ${date}`,
    useFirst: 'Use these first',
    nothingSoonTitle: 'Nothing is expiring soon',
    nothingSoonBody: 'Items that expire within 3 days will appear here.',
    emptyTitle: 'Your pantry is empty',
    emptyBody: 'Add your first item to start tracking expiry dates.',
    addItem: 'Add an item',
    cook: 'Find recipes for expiring food',
    expiredStay: 'Expired items stay listed until you mark them used up or thrown away.',
  },

  inventory: {
    allStorage: 'All storage',
    all: 'All',
    emptyTitle: 'No items here',
    emptyBody: 'Try another filter or add an item.',
    addItem: 'Add item',
  },

  add: {
    prompt: 'How would you like to add food?',
    manual: ['Enter manually', 'Type the name, storage and expiry date.'] as [string, string],
    barcode: ['Scan a barcode', 'Packaged food: fill in name and brand automatically.'] as [string, string],
    photo: ['Recognise from a photo', 'AI suggests ingredient names. You review every item.'] as [string, string],
  },

  profile: {
    account: 'Account',
    settings: 'Settings',
    languageMore: 'Follow phone setting and more',
    devSignIn: 'Development sign-in (secure accounts pending)',
    diet: 'Dietary preferences',
    noAllergen: (allergen: string) => `No ${allergen.toLowerCase()}`,
    none: 'None set',
    reminders: 'Reminders',
    remindersOn: (lead: number, onDay: boolean, hour: number) => `${days(lead)} before${onDay ? ' and on the day' : ''}, at ${hour}:00`,
    remindersOff: 'Off: notification permission not granted',
    language: 'Language',
    deviceChecks: 'Device checks',
    deviceChecksBody: 'Camera, barcode and reminder tests for the project report',
    signOut: 'Sign out',
  },

  language: {
    intro: 'Choose the language for PantryMate on this phone.',
    system: 'Follow phone setting',
    systemNow: (name: string) => `Currently ${name}`,
    note: 'AI recipe text and USDA FoodKeeper product names stay in English, so the allergy and diet checks can read them.',
  },

  recipes: {
    saved: 'Saved recipes',
    fromPhoto: 'From a photo',
    choose: 'Choose ingredients. Items expiring soon are selected for you.',
    emptyTitle: 'No ingredients to cook with',
    emptyBody: 'Add items to your inventory, or take a photo of ingredients.',
    expiredNotOffered: 'Expired items are not offered for recipes.',
    find: (n: number) => `Find recipes (${n})`,
    chooseFirst: 'Choose ingredients first.',
    asking: 'Asking the recipe assistant… this can take a few seconds',
    excludedExpired: (list: string) => `Not used because expired: ${list}`,
    addedExpiring: (list: string) => `Also using your items expiring soon: ${list}`,
    excludedConflicts: (list: string) => `Not used because they conflict with your allergies or diet: ${list}`,
    fromInventory: (list: string) => `From your inventory: ${list}`,
    noneTitle: 'No suitable recipes this time',
    noneRejected: 'Some ideas were removed because they did not fit your dietary settings.',
    noneTry: 'Try selecting different ingredients.',
    cardMeta: (min: number, ingredients: number, toBuy: number) => `${min} min · ${ingredients} ingredients · ${toBuy} to buy`,
    usesExpiring: (list: string) => `Uses expiring: ${list}`,
    verifyDiet: 'Please verify ingredients for your diet',
    hidden: (n: number) => `${n} idea${n === 1 ? ' was' : 's were'} hidden because they conflicted with your allergies or diet.`,
    different: 'Generate different ideas',
    notFound: 'Recipe not found.',
    meta: (min: number, servings: number) => `${min} min · serves ${servings}`,
    verifyBefore: 'Please verify before cooking:',
    save: 'Save recipe',
    unsave: 'Remove from saved',
    ingredients: 'Ingredients',
    legend: '✓ from your inventory · ○ you need to buy',
    missing: 'Missing',
    swaps: 'Simple swaps',
    steps: 'Steps',
    savedEmptyTitle: 'No saved recipes yet',
    savedEmptyBody: 'Tap “Save recipe” on any recipe to keep it here.',
  },

  itemForm: {
    barcode: (code: string, brand?: string) => `Barcode ${code}${brand ? ` · ${brand}` : ''}`,
    name: 'Name',
    namePlaceholder: 'e.g. Milk',
    category: 'Category',
    storage: 'Storage',
    quantity: 'Quantity',
    unit: 'Unit',
    unitPlaceholder: 'pcs, g, L',
    expiry: 'Expiry date (YYYY-MM-DD)',
    today: 'Today',
    plus3: '+3 days',
    plus1w: '+1 week',
    plus1m: '+1 month',
    suggest: 'Suggest from storage reference',
    sourceQuestion: 'Where does this date come from?',
    errName: 'Enter a name',
    errDate: 'Enter a date as YYYY-MM-DD',
    errUnit: 'Enter a unit',
    errQty: 'Quantity must be more than 0',
    save: 'Confirm & save',
    filledMine: 'Filled from an item you saved before with this barcode. Check the details and set a new expiry date.',
    filledOff: 'Filled from Open Food Facts. Check the name and category before saving.',
  },

  item: {
    expiryLine: (date: string, source: string) => `Expiry date: ${date} (${source})`,
    quantity: (unit: string) => `Quantity (${unit})`,
    used: 'Mark as used up',
    thrown: 'Mark as thrown away',
    edit: 'Edit details',
    deleteTitle: 'Delete item?',
    deleteBody: 'This removes the item and its reminders.',
    confirmChanges: 'Confirm changes',
  },

  barcode: {
    cameraNeeded: 'PantryMate needs the camera to read barcodes. Photos are not taken in this mode.',
    allowCamera: 'Allow camera',
    enterManually: 'Enter manually',
    enterItemManually: 'Enter item manually',
    enterInstead: 'Enter manually instead',
    point: 'Point the camera at the barcode on the package.',
    lookingUp: (code: string) => `Looking up ${code}…`,
    notFound: (code: string) => `No product found for ${code}. You can enter it manually; the barcode is kept.`,
    scanAgain: 'Scan again',
    pocDecoded: (n: number) => `PoC-3 decoded barcodes: ${n}`,
  },

  photo: {
    intro: 'Take a photo of one or more ingredients. The AI suggests names and categories; you review every item before anything is saved.',
    analysing: 'Analysing photo…',
    retrySame: 'Retry with the same photo',
    take: 'Take a photo',
    library: 'Choose from library',
    manual: 'Enter items manually',
    cameraPermission: 'Camera permission is needed to take a photo. You can choose from your library instead.',
    shutter: 'Take photo',
  },

  confirm: {
    analysed: (seconds: string, kb: string) => `Analysed in ${seconds} s · photo ${kb} KB`,
    noneTitle: 'No ingredients recognised',
    noneBody: 'Try another photo with better light, or add items yourself.',
    retake: 'Retake photo',
    step1: 'Step 1 of 2 · Check each suggestion. Edit names, fix categories, remove wrong items or add missing ones.',
    step2: 'Step 2 of 2 · Set where each item is stored, how much, and its expiry date. Use the printed date, or a storage reference you can adjust.',
    ingredient: 'Ingredient',
    ingredientConfidence: (pct: number) => `Ingredient (AI confidence ${pct}%)`,
    remove: 'Remove',
    removeA11y: (name: string) => `Remove ${name}`,
    lowConfidence: 'Low confidence. Please double-check this one.',
    storageDays: 'Storage time (days, editable)',
    expiryFromRef: 'Expiry date (from storage reference, please check)',
    expiryPrinted: 'Expiry date printed on package (YYYY-MM-DD)',
    refOne: 'Storage reference for this item',
    addRow: '+ Add an ingredient',
    toInventory: (n: number) => `Add ${n} to inventory`,
    toRecipes: 'Find recipes with these',
    refAll: 'Suggest dates from storage reference',
    save: (n: number) => `Confirm & save ${n} item${n === 1 ? '' : 's'}`,
    back: 'Back to review',
    stillMissing: (list: string) => `Still missing: ${list}`,
    savedSome: (n: number) => `${n} item${n === 1 ? '' : 's'} saved. `,
    problem: { expiry: 'expiry date', quantity: 'quantity', unit: 'unit' },
    listSep: '; ',
  },

  /** Storage-time reference note (FR-F3-02, ADR-030), built from the API's structured answer. */
  shelfNote: (r: ShelfNoteInput): string => {
    const z = ZONE_IN[r.zone];
    const check = 'Reference only. Check the package date and the food itself; edit if needed.';
    const who = r.basis === 'product' && r.product ? `USDA FoodKeeper, ${r.product}` : null;
    if (who) {
      switch (r.status) {
        case 'days': {
          const min = r.days ?? 0;
          const max = r.maxDays ?? min;
          const range = min === max ? days(min) : `${min}–${max} days`;
          const when = min === 0 ? 'use the same day' : `suggested: ${days(min)}, the shorter time`;
          return `${who}: ${range} ${z} (${when}). ${check}`;
        }
        case 'use_by': return `${who}: use the package use-by date ${z}. Enter the printed date from the package.`;
        case 'ripe': return `${who}: keep ${z} until ripe; there is no fixed time. Enter a date you are comfortable with.`;
        case 'indef': return `${who}: keeps indefinitely ${z}. Enter the package date if there is one.`;
        case 'not_recommended': return `${who}: storing it ${z} is not recommended. Consider another storage area.`;
        default: break;
      }
    }
    if (r.days != null) return `General estimate for this category: about ${days(r.days)} ${z}. ${check}`;
    return `No storage reference for this item ${z}. Please enter the date yourself.`;
  },

  dietPage: {
    onboarding: 'Tell us what to avoid. Recipe ideas will follow these settings. You can change them later.',
    allergies: 'Allergies and intolerances',
    diet: 'Diet',
    notice: 'Recipes that clearly conflict with these settings are removed. Ingredients we cannot check are marked “please verify”. Always read product labels.',
    save: 'Save preferences',
    skip: 'Skip for now',
  },

  notif: {
    permission: 'Permission',
    allowed: 'Allowed',
    blocked: 'Blocked in system settings',
    notYet: 'Not allowed yet',
    turnOn: 'Turn on reminders',
    openSettings: 'Open system settings',
    withoutPermission: "Without permission the app still shows the expiry dashboard; you just won't get alerts.",
    when: 'When to remind me',
    daysBefore: 'Days before expiry',
    onDay: 'Also on the expiry day',
    time: 'Time of day',
    atHour: (h: number) => `At ${h}:00. Reminders are scheduled on this phone only; changing these settings updates all of them.`,
    onScheduled: (n: number) => `Reminders on. ${n} reminder(s) scheduled.`,
    onNoInventory: 'Reminders on, but the inventory could not be loaded. Reminders will be set up next time the app starts.',
    blockedMsg: 'Notifications are blocked in system settings.',
    saved: (n: number) => `Saved. ${n} reminder(s) scheduled on this phone.`,
    savedNoInventory: 'Saved, but reminders could not be updated (inventory not loaded). They will be updated next time the app starts.',
    count: (n: number) => `${n} reminder(s) currently scheduled on this phone.`,
  },

  /** Text of the local notifications themselves (F4). */
  reminder: {
    channel: 'Expiry reminders',
    leadTitle: (name: string, n: number) => `${name} expires in ${days(n)}`,
    leadBody: 'Plan to use it soon. Open PantryMate for recipe ideas.',
    dayTitle: (name: string) => `${name} expires today`,
    dayBody: 'Check the food before using it.',
  },

  /** Device-check screen. Log lines stay in English: they are copied into the test records. */
  poc: {
    notice: 'Use these checks on a physical phone and copy the results into the PoC test record. Results are not saved automatically.',
    env: 'Environment (PoC-1)',
    ping: 'Ping API',
    log: 'Log (newest first)',
    noResults: 'No results yet.',
    camera: 'Camera & compression (PoC-3)',
    takeCompress: 'Take photo and compress',
    pickCompress: 'Pick photo and compress',
    barcodeTest: 'Barcode decode test',
    notif: 'Local notifications (PoC-5)',
    in15: 'Schedule test in 15 s',
    in60: 'Schedule test in 60 s',
    cancelLast: 'Cancel last scheduled test',
    list: 'List scheduled notifications',
  },
};

export type Messages = typeof en;
