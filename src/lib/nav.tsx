import { createContext, useContext } from 'react';

/**
 * Every page in the app, grouped into five sections:
 * Today (home), Fields (today = the plan, weather, field = soil and water,
 * fieldmoney), Animals (animals, lastprice), Money (money = overview, savings, owed, statement,
 * store) and Ask. Record and the design-system page sit outside them.
 *
 * "tasks", "alerts" and "health" were pages of their own; they now live inside
 * Today and Animals, and the names still work so old links land in the right
 * place.
 */
export type Tab =
  | 'home'
  | 'today'
  | 'weather'
  | 'field'
  | 'fieldmoney'
  | 'animals'
  | 'lastprice'
  | 'money'
  | 'savings'
  | 'owed'
  | 'statement'
  | 'store'
  | 'ask'
  | 'record'
  | 'design'
  | 'tasks'
  | 'alerts'
  | 'health';

export type SectionId = 'today' | 'fields' | 'animals' | 'money' | 'ask';

/** A field's money views, under Fields → Money. */
export type FieldMoneyView = 'budget' | 'shop' | 'records' | 'store';
/** "farm" is the Money overview; the rest are a field's money views. */
export type MoneyView = 'farm' | FieldMoneyView;
/** What the Record page can open straight to. */
export type RecordKind = 'eggs' | 'loss' | 'spent' | 'received' | 'rain' | 'water' | 'spray' | 'store' | 'job';

export const CROP_TABS: Tab[] = ['today', 'weather', 'field', 'fieldmoney'];
export const MONEY_TABS: Tab[] = ['money', 'savings', 'owed', 'statement', 'store'];

export const SECTION_OF: Record<Tab, SectionId | null> = {
  home: 'today',
  tasks: 'today',
  alerts: 'today',
  today: 'fields',
  weather: 'fields',
  field: 'fields',
  fieldmoney: 'fields',
  animals: 'animals',
  lastprice: 'animals',
  health: 'animals',
  money: 'money',
  savings: 'money',
  owed: 'money',
  statement: 'money',
  store: 'money',
  ask: 'ask',
  record: null,
  design: null,
};

/** Where to land inside a screen when another screen sends you there. */
export interface Intent {
  money?: MoneyView;
  /** Element id to scroll into view after the screen opens. */
  scrollTo?: string;
  /** Advisor: question to pre-fill (not sent until the farmer taps Send). */
  ask?: string;
  askMode?: 'ask' | 'photo';
  /** Animals and Last price: open this group. */
  groupId?: string;
  /** Animals: open the form for a new group. */
  addGroup?: boolean;
  /** Store: open this item. */
  itemId?: string;
  /** Today: open the new-task form. */
  addTask?: boolean;
  /** Record: open at this kind of entry, on credit if `credit`. */
  record?: RecordKind;
  credit?: boolean;
  /** Money owed: open the form for a new debt. */
  addDebt?: boolean;
  /** Savings: open the form for a new goal. */
  addGoal?: boolean;
}

/** Old page names, and Money's field views, resolved to where they live now. */
export function resolve(tab: Tab, intent?: Intent): { tab: Tab; intent?: Intent } {
  if (tab === 'tasks') return { tab: 'home', intent: { scrollTo: 'work', ...intent } };
  if (tab === 'alerts') return { tab: 'home', intent: { scrollTo: 'attention', ...intent } };
  if (tab === 'health') return { tab: 'animals', intent: { scrollTo: 'health', ...intent } };
  if (tab === 'money' && intent?.money && intent.money !== 'farm') return { tab: 'fieldmoney', intent };
  return { tab, intent };
}

export interface Nav {
  go: (tab: Tab, intent?: Intent) => void;
  /** Switches the chosen field, then opens a crop screen for it. */
  openField: (fieldId: string, tab?: Tab, intent?: Intent) => void;
  /** Opens the form that files this season and starts the next one on the same field. */
  startSeason: () => void;
  addField: () => void;
  backup: () => void;
  /** Opens the Record page, at one kind of entry if given; `credit` opens a money form on "on credit". */
  record: (kind?: RecordKind, credit?: boolean) => void;
}

export const NavContext = createContext<Nav>({ go: () => {}, openField: () => {}, startSeason: () => {}, addField: () => {}, backup: () => {}, record: () => {} });
export const useNav = () => useContext(NavContext);
