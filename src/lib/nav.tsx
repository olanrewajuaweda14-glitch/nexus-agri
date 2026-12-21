import { createContext, useContext } from 'react';
import type { NetView } from './net/shared';

/** Every screen in the app. "today", "weather" and "field" are the crop screens for the chosen field. */
export type Tab = 'home' | 'tasks' | 'today' | 'weather' | 'field' | 'animals' | 'health' | 'store' | 'money' | 'ask' | 'alerts' | 'network';
export type MoneyView = 'farm' | 'budget' | 'shop' | 'records' | 'store';
/** What the Record sheet can open straight to. */
export type RecordKind = 'eggs' | 'loss' | 'spent' | 'received' | 'rain' | 'water' | 'store' | 'job';

export const CROP_TABS: Tab[] = ['today', 'weather', 'field'];

/** Where to land inside a screen when another screen sends you there. */
export interface Intent {
  money?: MoneyView;
  /** Element id to scroll into view after the screen opens. */
  scrollTo?: string;
  /** Advisor: question to pre-fill (not sent until the farmer taps Send). */
  ask?: string;
  askMode?: 'ask' | 'photo';
  /** Animals: open this group. */
  groupId?: string;
  /** Animals: open the form for a new group. */
  addGroup?: boolean;
  /** Store: open this item. */
  itemId?: string;
  /** Agromoni: open this part of the network. */
  net?: NetView;
  /** Tasks: open the new-task form. */
  addTask?: boolean;
}

export interface Nav {
  go: (tab: Tab, intent?: Intent) => void;
  /** Switches the chosen field, then opens a crop screen for it. */
  openField: (fieldId: string, tab?: Tab, intent?: Intent) => void;
  /** Opens the form that files this season and starts the next one on the same field. */
  startSeason: () => void;
  addField: () => void;
  backup: () => void;
  /** Opens the Record sheet, at one kind of entry if given. */
  record: (kind?: RecordKind) => void;
}

export const NavContext = createContext<Nav>({ go: () => {}, openField: () => {}, startSeason: () => {}, addField: () => {}, backup: () => {}, record: () => {} });
export const useNav = () => useContext(NavContext);
