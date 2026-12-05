export type Calendar = 'persian' | 'gregorian';
export type EntryType = 'savings' | 'spending';

export interface Entry {
  type: EntryType;
  date: string; // ISO Gregorian yyyy-mm-dd
  item: string;
  category: string;
  amount: number; // whole Toman
  row: number; // 1-based sheet row
  goal?: number; // monthly savings goal, when the sheet has one
  income?: number;
  note?: string; // e.g. major spending for the month
}

export interface Unparsed {
  tab: string;
  row: number;
  reason: string;
}

export interface MonthKey {
  y: number;
  m: number; // 1-12 in the selected calendar
}

export interface ColumnMap {
  date: number;
  item: number;
  category: number;
  amount: number;
}

export interface SheetMapping {
  savingsTab: string;
  spendingTab: string;
}

export interface CategoryTotal {
  name: string;
  amount: number;
}

export interface MonthSummary {
  cal: Calendar;
  month: MonthKey;
  saved: number;
  spent: number;
  prevSaved: number;
  prevSpent: number;
  totalSaved: number;
  categories: CategoryTotal[];
  prevCategories: CategoryTotal[];
  prev3Avg: Record<string, number>;
  purchases: Entry[];
  savingsEntries: Entry[];
  goal: number;
  income: number;
  estimatedSpent: number;
  prevEstimatedSpent: number;
  savingsHistory: { month: MonthKey; amount: number }[];
  earlierMonths: number; // how many earlier months have any data
  biggestNewPurchase: Entry | null;
}

export interface Review {
  headline: string;
  wentWell: string[];
  watchOut: string[];
  tips: string[];
  didWell: string;
  added: string;
  source: string;
}

export interface ImportRow {
  date: string;
  amount: number;
  item: string;
}

export interface Finding {
  row: ImportRow;
  status: 'missing';
}
