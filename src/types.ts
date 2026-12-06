/** Shapes of the two JSON files the page reads, and of the computed groups. */

export type Lang = 'ar' | 'en';
export type ViewName = 'dash' | 'week' | 'month' | 'log';
export type ReportKind = 'week' | 'month';

export interface Account {
  login: string;
  name: string | null;
  avatar_url: string | null;
  html_url: string;
  bio: string | null;
  public_repos: number;
}

export interface Repo {
  name: string;
  full_name: string;
  url: string;
  pages_url: string | null;
  description: string | null;
  language: string | null;
  stars: number;
  created_at: string;
  pushed_at: string;
  default_branch: string;
  topics: string[];
}

export interface Commit {
  repo: string;
  sha: string;
  short: string;
  /** ISO timestamp (UTC) */
  date: string;
  subject: string;
  /** number of files this commit changed */
  files: number;
  bot: boolean;
  url: string;
}

export interface Snapshot {
  schema: number;
  generated_at: string;
  source: string;
  account: Account;
  repos: Repo[];
  commits: Commit[];
  files_source: string;
}

export interface LogEntry {
  id: string;
  /** Cairo calendar day, YYYY-MM-DD */
  date: string;
  ts?: string;
  project: string;
  project_kind: 'repo' | 'other';
  text: string;
  ar?: string | null;
  en?: string | null;
  source: 'commit' | 'manual';
  refs: string[];
}

export interface LogFile {
  schema: number;
  private: boolean;
  about: string;
  fields: Record<string, string>;
  entries: LogEntry[];
}

/** A commit with its Cairo calendar day attached. */
export interface DayCommit extends Commit {
  day: string;
}

/** One bar pair in the 14-day chart. */
export interface DayBucket {
  key: string;
  /** changes */
  c: number;
  /** files touched */
  f: number;
}

export interface RepoGroup extends Repo {
  commits: DayCommit[];
  weekCs: DayCommit[];
  todayCs: DayCommit[];
  monthCs: DayCommit[];
  lastIso: string;
  daysIdle: number;
  weekFiles: number;
}

/** Everything computed from the commit dates: today / this week / this month. */
export interface Model {
  now: number;
  today: string;
  days: DayBucket[];
  commits: DayCommit[];
  week: DayCommit[];
  prev: DayCommit[];
  month: DayCommit[];
  repos: RepoGroup[];
  active: RepoGroup[];
  idle: RepoGroup[];
  commitsToday: number;
  filesWeek: number;
  filesMonth: number;
  filesToday: number;
  fromWeek: string;
  fromMonth: string;
  to: string;
}

export interface State {
  lang: Lang;
  view: ViewName;
  logProject: string;
  logLimit: number;
  snap: Snapshot;
  log: LogFile;
  model: Model;
}

/** [name, count, isOtherBucket?] */
export type DistItem = [string, number, boolean?];
