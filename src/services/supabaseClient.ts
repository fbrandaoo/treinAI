import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  AiQuestionSet,
  Conversation,
  ExamDocument,
  PomodoroSettings,
  Question,
  StudyStats,
  ThemeMode,
} from '../types';

const STORAGE_KEY = 'treinai_supabase_config';

interface StoredSupabaseConfig {
  url: string;
  anonKey: string;
}

export function getEnvSupabaseConfig(): StoredSupabaseConfig {
  return {
    url: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '',
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
  };
}

export function getStoredSupabaseConfig(): StoredSupabaseConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { url: '', anonKey: '' };
    const parsed = JSON.parse(raw) as Partial<StoredSupabaseConfig>;
    return {
      url: String(parsed.url || '').trim(),
      anonKey: String(parsed.anonKey || '').trim(),
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

function getEffectiveConfig(): StoredSupabaseConfig {
  const env = getEnvSupabaseConfig();
  if (env.url && env.anonKey) return env;
  return getStoredSupabaseConfig();
}

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getEffectiveConfig();
  if (!url || !anonKey) return null;
  const nextKey = `${url}::${anonKey}`;
  if (cachedClient && cachedKey === nextKey) return cachedClient;
  cachedKey = nextKey;
  cachedClient = createClient(url, anonKey);
  return cachedClient;
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getEffectiveConfig();
  return Boolean(url && anonKey);
}

export function saveSupabaseConfig(url: string, anonKey: string): SupabaseClient | null {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
  cachedKey = '';
  cachedClient = null;
  return getSupabaseClient();
}

export interface CloudUserData {
  theme: ThemeMode;
  pomodoroSettings: PomodoroSettings;
  conversations: Conversation[];
  exams: ExamDocument[];
  dbQuestions: Question[];
  aiSets?: AiQuestionSet[];
  studyStats: StudyStats;
}

export async function signInWithGoogle(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Preencha a URL e a Anon Key do Supabase (em Opções ou no .env) para entrar com Google.'
    );
  }
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw error;
}

export async function signOutFromSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function fetchCloudUserData(userId: string): Promise<CloudUserData | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  let hasAiSetsColumn = true;
  let { data, error } = await client
    .from('user_data')
    .select('theme, pomodoro_settings, conversations, exams, db_questions, ai_sets, study_stats')
    .eq('user_id', userId)
    .maybeSingle();

  if (error && String(error.message || '').includes('ai_sets')) {
    hasAiSetsColumn = false;
    const fallback = await client
      .from('user_data')
      .select('theme, pomodoro_settings, conversations, exams, db_questions, study_stats')
      .eq('user_id', userId)
      .maybeSingle();
    data = fallback.data ? { ...fallback.data, ai_sets: undefined } : null;
    error = fallback.error;
  }

  if (error) throw error;
  if (!data) return null;

  return {
    theme: data.theme === 'light' ? 'light' : 'dark',
    pomodoroSettings: data.pomodoro_settings as PomodoroSettings,
    conversations: (data.conversations as Conversation[]) ?? [],
    exams: (data.exams as ExamDocument[]) ?? [],
    dbQuestions: (data.db_questions as Question[]) ?? [],
    aiSets: hasAiSetsColumn ? ((data.ai_sets as AiQuestionSet[]) ?? []) : undefined,
    studyStats: data.study_stats as StudyStats,
  };
}

export async function saveCloudUserData(userId: string, payload: CloudUserData): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const baseRow = {
    user_id: userId,
    theme: payload.theme,
    pomodoro_settings: payload.pomodoroSettings,
    conversations: payload.conversations,
    exams: payload.exams,
    db_questions: payload.dbQuestions,
    study_stats: payload.studyStats,
    updated_at: new Date().toISOString(),
  };

  const { error } = await client
    .from('user_data')
    .upsert({ ...baseRow, ai_sets: payload.aiSets }, { onConflict: 'user_id' });

  if (error && String(error.message || '').includes('ai_sets')) {
    const fallback = await client.from('user_data').upsert(baseRow, { onConflict: 'user_id' });
    if (fallback.error) throw fallback.error;
    return;
  }
  if (error) throw error;
}

export type AuthUser = User;
