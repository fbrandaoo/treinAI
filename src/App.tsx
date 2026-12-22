import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  Cloud,
  Database,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiQuestionSet,
  AISettings,
  ChatMessage,
  Conversation,
  ExamDocument,
  PomodoroSettings,
  Question,
  StudyStats,
  TabId,
  ThemeMode,
} from './types';
import { DEFAULT_MODELS, DEFAULT_SYSTEM_PROMPT, sendChatMessage } from './services/aiService';
import { ChatView } from './components/ChatView';
import { DatabaseView } from './components/DatabaseView';
import { PracticeView } from './components/PracticeView';
import { OptionsView } from './components/OptionsView';
import { PomodoroWidget } from './components/PomodoroWidget';
import { StatsView } from './components/StatsView';
import {
  AuthUser,
  fetchCloudUserData,
  getEnvSupabaseConfig,
  getStoredSupabaseConfig,
  getSupabaseClient,
  isSupabaseConfigured,
  saveCloudUserData,
  saveSupabaseConfig,
  signInWithGoogle,
  signOutFromSupabase,
} from './services/supabaseClient';

declare global {
  interface Window {
    electronAPI?: {
      closeWindow: () => void;
      minimizeWindow: () => void;
      isElectron: boolean;
    };
  }
}

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const EMPTY_STATS: StudyStats = {
  totalAnswered: 0,
  totalCorrect: 0,
  totalWrong: 0,
  totalStudySeconds: 0,
  wrongQuestions: [],
  activityByDate: {},
};

function formatErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message?: unknown }).message || '').trim();
    if (msg) return msg;
  }
  return fallback;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('chat');
  const [theme, setTheme] = useState<ThemeMode>(() => loadStorage('treinai_theme', 'dark'));

  const [aiSettings, setAiSettings] = useState<AISettings>(() =>
    loadStorage('treinai_ai_settings', {
      provider: 'gemini',
      apiKey: '',
      model: DEFAULT_MODELS.gemini,
      customBaseUrl: '',
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
    })
  );

  const [pomodoroSettings, setPomodoroSettings] = useState<PomodoroSettings>(() =>
    loadStorage('treinai_pomodoro', { focusMinutes: 25, breakMinutes: 5 })
  );
  const [pomodoroMode, setPomodoroMode] = useState<'focus' | 'break'>('focus');
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState(
    () => loadStorage('treinai_pomodoro', { focusMinutes: 25, breakMinutes: 5 }).focusMinutes * 60
  );
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pendingFocusSeconds, setPendingFocusSeconds] = useState(0);
  const [studyStats, setStudyStats] = useState<StudyStats>(() =>
    loadStorage('treinai_study_stats', EMPTY_STATS)
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [supabaseReady, setSupabaseReady] = useState<boolean>(() => isSupabaseConfigured());
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [authError, setAuthError] = useState<string | null>(null);
  const cloudHydratedRef = useRef(false);
  const skipNextSyncRef = useRef(false);

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadStorage('treinai_conversations', [])
  );
  const [activeConvId, setActiveConvId] = useState<string | null>(() => {
    const saved = loadStorage<Conversation[]>('treinai_conversations', []);
    return saved[0]?.id ?? null;
  });

  const [exams, setExams] = useState<ExamDocument[]>(() => loadStorage('treinai_exams', []));
  const [dbQuestions, setDbQuestions] = useState<Question[]>(() =>
    loadStorage('treinai_db_questions', [])
  );
  const [dbAiPrompt, setDbAiPrompt] = useState<string>(() =>
    loadStorage('treinai_db_ai_prompt', '')
  );
  const [aiSets, setAiSets] = useState<AiQuestionSet[]>(() =>
    loadStorage('treinai_ai_sets', [])
  );
  const [activeAiSetId, setActiveAiSetId] = useState<string | null>(() => {
    const saved = loadStorage<AiQuestionSet[]>('treinai_ai_sets', []);
    return saved[0]?.id ?? null;
  });

  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('treinai_theme', JSON.stringify(theme));
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('treinai_ai_settings', JSON.stringify(aiSettings));
  }, [aiSettings]);

  useEffect(() => {
    localStorage.setItem('treinai_pomodoro', JSON.stringify(pomodoroSettings));
  }, [pomodoroSettings]);

  useEffect(() => {
    localStorage.setItem('treinai_study_stats', JSON.stringify(studyStats));
  }, [studyStats]);

  const commitStudySeconds = (seconds: number) => {
    if (seconds <= 0) return;
    const today = getTodayDateKey();
    const addedMinutes = Math.max(1, Math.round(seconds / 60));
    setStudyStats((prev) => {
      const currentDay = prev.activityByDate[today] ?? { questions: 0, focusMinutes: 0 };
      return {
        ...prev,
        totalStudySeconds: prev.totalStudySeconds + seconds,
        activityByDate: {
          ...prev.activityByDate,
          [today]: {
            ...currentDay,
            focusMinutes: currentDay.focusMinutes + addedMinutes,
          },
        },
      };
    });
  };

  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = window.setTimeout(() => {
      if (pomodoroSecondsLeft <= 1) {
        if (pomodoroMode === 'focus') {
          commitStudySeconds(pendingFocusSeconds + 1);
          setPendingFocusSeconds(0);
        }
        const nextMode = pomodoroMode === 'focus' ? 'break' : 'focus';
        setPomodoroMode(nextMode);
        setPomodoroRunning(false);
        setPomodoroSecondsLeft(
          (nextMode === 'focus' ? pomodoroSettings.focusMinutes : pomodoroSettings.breakMinutes) * 60
        );
      } else {
        setPomodoroSecondsLeft((prev) => prev - 1);
        if (pomodoroMode === 'focus') {
          setPendingFocusSeconds((p) => p + 1);
        }
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pomodoroRunning, pomodoroSecondsLeft, pomodoroMode, pomodoroSettings, pendingFocusSeconds]);

  const handleUpdatePomodoro = (next: PomodoroSettings) => {
    setPomodoroSettings(next);
    setPomodoroRunning(false);
    setPendingFocusSeconds(0);
    setPomodoroSecondsLeft((pomodoroMode === 'focus' ? next.focusMinutes : next.breakMinutes) * 60);
  };

  const handleResetPomodoro = () => {
    setPomodoroRunning(false);
    setPendingFocusSeconds(0);
    setPomodoroSecondsLeft(
      (pomodoroMode === 'focus' ? pomodoroSettings.focusMinutes : pomodoroSettings.breakMinutes) * 60
    );
  };

  const handleSwitchPomodoroMode = () => {
    const nextMode = pomodoroMode === 'focus' ? 'break' : 'focus';
    setPomodoroRunning(false);
    setPendingFocusSeconds(0);
    setPomodoroMode(nextMode);
    setPomodoroSecondsLeft(
      (nextMode === 'focus' ? pomodoroSettings.focusMinutes : pomodoroSettings.breakMinutes) * 60
    );
  };

  const handleRecordAnswer = (
    question: Question,
    selectedLetter: 'A' | 'B' | 'C' | 'D' | 'E',
    isCorrect: boolean
  ) => {
    const today = getTodayDateKey();
    setStudyStats((prev) => {
      const currentDay = prev.activityByDate[today] ?? { questions: 0, focusMinutes: 0 };
      const nextWrong = isCorrect
        ? prev.wrongQuestions
        : [
            { question, userLetter: selectedLetter, timestamp: Date.now() },
            ...prev.wrongQuestions.filter((w) => w.question.id !== question.id),
          ];

      return {
        ...prev,
        totalAnswered: prev.totalAnswered + 1,
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
        totalWrong: prev.totalWrong + (isCorrect ? 0 : 1),
        wrongQuestions: nextWrong,
        activityByDate: {
          ...prev.activityByDate,
          [today]: {
            ...currentDay,
            questions: currentDay.questions + 1,
          },
        },
      };
    });
  };

  const handleExportBackup = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      theme,
      aiSettings,
      pomodoroSettings,
      conversations,
      exams,
      dbQuestions,
      aiSets,
      studyStats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `treinai-backup-${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File): Promise<{ ok: boolean; msg: string }> => {
    try {
      const text = await file.text();
      const data = JSON.parse(text) as Record<string, unknown>;
      if (!data || typeof data !== 'object') {
        return { ok: false, msg: 'Arquivo de backup inválido.' };
      }

      const hasKnownKey =
        'conversations' in data ||
        'exams' in data ||
        'dbQuestions' in data ||
        'studyStats' in data ||
        'aiSettings' in data;
      if (!hasKnownKey) {
        return { ok: false, msg: 'Este JSON não parece ser um backup do TreinAI.' };
      }

      if (data.theme === 'dark' || data.theme === 'light') setTheme(data.theme);
      if (data.aiSettings && typeof data.aiSettings === 'object') {
        setAiSettings(data.aiSettings as AISettings);
      }
      if (data.pomodoroSettings && typeof data.pomodoroSettings === 'object') {
        setPomodoroSettings(data.pomodoroSettings as PomodoroSettings);
      }
      if (Array.isArray(data.conversations)) {
        const list = data.conversations as Conversation[];
        setConversations(list);
        setActiveConvId(list[0]?.id ?? null);
      }
      if (Array.isArray(data.exams)) setExams(data.exams as ExamDocument[]);
      if (Array.isArray(data.dbQuestions)) setDbQuestions(data.dbQuestions as Question[]);
      if (Array.isArray(data.aiSets)) {
        const sets = data.aiSets as AiQuestionSet[];
        setAiSets(sets);
        setActiveAiSetId(sets[0]?.id ?? null);
      }
      if (data.studyStats && typeof data.studyStats === 'object') {
        setStudyStats({ ...EMPTY_STATS, ...(data.studyStats as Partial<StudyStats>) });
      }

      return { ok: true, msg: 'Backup restaurado com sucesso!' };
    } catch {
      return { ok: false, msg: 'Não foi possível ler o arquivo JSON.' };
    }
  };

  const pomodoroNode = (
    <PomodoroWidget
      settings={pomodoroSettings}
      onUpdateSettings={handleUpdatePomodoro}
      mode={pomodoroMode}
      secondsLeft={pomodoroSecondsLeft}
      isRunning={pomodoroRunning}
      onToggleRun={() => setPomodoroRunning((r) => !r)}
      onReset={handleResetPomodoro}
      onSwitchMode={handleSwitchPomodoroMode}
    />
  );

  useEffect(() => {
    localStorage.setItem('treinai_conversations', JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    localStorage.setItem('treinai_exams', JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    localStorage.setItem('treinai_db_questions', JSON.stringify(dbQuestions));
  }, [dbQuestions]);

  useEffect(() => {
    localStorage.setItem('treinai_db_ai_prompt', JSON.stringify(dbAiPrompt));
  }, [dbAiPrompt]);

  useEffect(() => {
    localStorage.setItem('treinai_ai_sets', JSON.stringify(aiSets));
  }, [aiSets]);

  // Listen to Supabase Auth state
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getSession().then(({ data }) => {
      setAuthUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
      if (!session?.user) {
        cloudHydratedRef.current = false;
        setSyncStatus('idle');
      }
    });
    return () => subscription.unsubscribe();
  }, [supabaseReady]);

  // Hydrate from cloud on sign-in (or upload local data if cloud is empty)
  const authUserId = authUser?.id ?? null;
  useEffect(() => {
    if (!authUserId) return;
    let cancelled = false;
    setSyncStatus('syncing');
    setAuthError(null);

    fetchCloudUserData(authUserId)
      .then(async (cloud) => {
        if (cancelled) return;
        if (cloud) {
          skipNextSyncRef.current = true;
          setTheme(cloud.theme);
          if (cloud.pomodoroSettings) setPomodoroSettings(cloud.pomodoroSettings);
          if (Array.isArray(cloud.conversations)) {
            setConversations(cloud.conversations);
            setActiveConvId(cloud.conversations[0]?.id ?? null);
          }
          if (Array.isArray(cloud.exams)) setExams(cloud.exams);
          if (Array.isArray(cloud.dbQuestions)) setDbQuestions(cloud.dbQuestions);
          if (Array.isArray(cloud.aiSets) && cloud.aiSets.length > 0) {
            setAiSets((prevLocal) => {
              const cloudIds = new Set(cloud.aiSets!.map((s) => s.id));
              return [...cloud.aiSets!, ...prevLocal.filter((s) => !cloudIds.has(s.id))];
            });
            setActiveAiSetId((prevId) => prevId ?? cloud.aiSets![0]?.id ?? null);
          }
          if (cloud.studyStats) setStudyStats({ ...EMPTY_STATS, ...cloud.studyStats });
          cloudHydratedRef.current = true;
          setSyncStatus('synced');
        } else {
          await saveCloudUserData(authUserId, {
            theme,
            pomodoroSettings,
            conversations,
            exams,
            dbQuestions,
            aiSets,
            studyStats,
          });
          if (!cancelled) {
            cloudHydratedRef.current = true;
            setSyncStatus('synced');
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSyncStatus('error');
          setAuthError(formatErrorMessage(err, 'Erro ao carregar dados da nuvem.'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authUserId]);

  // Debounced auto-sync to Supabase when signed in
  useEffect(() => {
    if (!authUser || !cloudHydratedRef.current) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    setSyncStatus('syncing');
    const timer = window.setTimeout(() => {
      saveCloudUserData(authUser.id, {
        theme,
        pomodoroSettings,
        conversations,
        exams,
        dbQuestions,
        aiSets,
        studyStats,
      })
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('error'));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [authUser, theme, pomodoroSettings, conversations, exams, dbQuestions, aiSets, studyStats]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    if (!isSupabaseConfigured()) {
      setActiveTab('options');
      setAuthError('Preencha a URL e a Anon Key do Supabase abaixo para entrar com Google.');
      return;
    }
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao entrar com Google.');
    }
  };

  const handleSaveSupabaseConfig = (url: string, anonKey: string) => {
    saveSupabaseConfig(url, anonKey);
    setSupabaseReady(isSupabaseConfigured());
    setAuthError(null);
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOutFromSupabase();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao sair da conta.');
    }
  };

  const handleSyncNow = async () => {
    if (!authUser) return;
    setSyncStatus('syncing');
    setAuthError(null);
    try {
      await saveCloudUserData(authUser.id, {
        theme,
        pomodoroSettings,
        conversations,
        exams,
        dbQuestions,
        aiSets,
        studyStats,
      });
      cloudHydratedRef.current = true;
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setAuthError(formatErrorMessage(err, 'Erro ao sincronizar dados na nuvem.'));
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeConvId) || null;

  const handleNewConversation = () => {
    setActiveConvId(null);
    setChatError(null);
    setActiveTab('chat');
  };

  const handleDeleteConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(null);
    }
  };

  const handleSendMessage = async (text: string) => {
    setChatError(null);
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    let targetId = activeConvId;
    let updatedHistory: ChatMessage[] = [];

    if (!targetId) {
      targetId = `conv-${Date.now()}`;
      const newConv: Conversation = {
        id: targetId,
        title: text.slice(0, 38) + (text.length > 38 ? '...' : ''),
        messages: [userMsg],
        updatedAt: Date.now(),
      };
      updatedHistory = [userMsg];
      setConversations((prev) => [newConv, ...prev]);
      setActiveConvId(targetId);
    } else {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === targetId) {
            updatedHistory = [...c.messages, userMsg];
            return { ...c, messages: updatedHistory, updatedAt: Date.now() };
          }
          return c;
        })
      );
    }

    setChatLoading(true);
    try {
      const replyText = await sendChatMessage(aiSettings, updatedHistory);
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        content: replyText,
        timestamp: Date.now(),
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? { ...c, messages: [...c.messages, assistantMsg], updatedAt: Date.now() }
            : c
        )
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleAddExam = (exam: ExamDocument, extractedQuestions: Question[]) => {
    setExams((prev) => [exam, ...prev]);
    setDbQuestions((prev) => [...prev, ...extractedQuestions]);
  };

  const handleDeleteExam = (examId: string) => {
    setExams((prev) => prev.filter((e) => e.id !== examId));
    setDbQuestions((prev) => prev.filter((q) => q.examId !== examId));
  };

  const handleAddAiSet = (newSet: AiQuestionSet) => {
    setAiSets((prev) => [newSet, ...prev]);
    setActiveAiSetId(newSet.id);
  };

  const handleUpdateAiSet = (id: string, updater: (prev: AiQuestionSet) => AiQuestionSet) => {
    setAiSets((prev) => prev.map((s) => (s.id === id ? updater(s) : s)));
  };

  const handleDeleteAiSet = (id: string) => {
    setAiSets((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeAiSetId === id) {
        setActiveAiSetId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleReorderAiSets = (fromId: string, toId: string) => {
    setAiSets((prev) => {
      const fromIndex = prev.findIndex((s) => s.id === fromId);
      const toIndex = prev.findIndex((s) => s.id === toId);
      if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const handleClearAiSets = () => {
    setAiSets([]);
    setActiveAiSetId(null);
  };

  const handleCloseApp = () => {
    if (window.electronAPI?.closeWindow) {
      window.electronAPI.closeWindow();
    } else {
      window.close();
    }
  };

  const navItems: Array<{
    id: TabId;
    label: string;
    sublabel?: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'chat',
      label: 'Chat',
      icon: <MessageSquare size={15} />,
    },
    {
      id: 'database',
      label: 'Banco de Dados',
      icon: <Database size={15} />,
    },
    {
      id: 'practice-db',
      label: 'Treinar questões',
      sublabel: 'Banco de Dados',
      icon: <BookOpenCheck size={15} />,
    },
    {
      id: 'practice-ai',
      label: 'Treinar questões (IA)',
      icon: <Sparkles size={15} />,
    },
    {
      id: 'stats',
      label: 'Estatísticas',
      icon: <BarChart3 size={15} />,
    },
    {
      id: 'options',
      label: 'Opções',
      icon: <SlidersHorizontal size={15} />,
    },
  ];

  return (
    <div
      className={`h-screen w-screen flex overflow-hidden ${
        theme === 'light' ? 'theme-light' : ''
      }`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Left Sidebar */}
      <aside
        className="w-[240px] shrink-0 flex flex-col border-r pt-5 pb-4"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Top Navigation Pills */}
        <nav className="px-3.5 space-y-2 drag-region">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`no-drag w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-[var(--bg-elevated-hover)] border-[var(--accent-blue)]'
                    : 'bg-[var(--bg-elevated)] border-transparent hover:bg-[var(--bg-elevated-hover)]'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-blue)' : 'rgba(156, 163, 175, 0.25)',
                    color: isActive ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {item.icon}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {item.label}
                  </span>
                  {item.sublabel && (
                    <span className="block text-[10px] text-[var(--text-muted)] truncate">
                      {item.sublabel}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Divider */}
        <div
          className="my-4 mx-3.5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        />

        {/* Histórico de conversas */}
        <div className="px-4 flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Histórico de conversas
          </span>
          <button
            type="button"
            onClick={handleNewConversation}
            title="Nova conversa"
            className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 space-y-1">
          {conversations.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-[var(--text-muted)]">
              Suas conversas aparecerão aqui.
            </p>
          ) : (
            conversations.map((conv) => {
              const isSelected = conv.id === activeConvId && activeTab === 'chat';
              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    setActiveConvId(conv.id);
                    setActiveTab('chat');
                  }}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-all duration-200 ease-out ${
                    isSelected
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated-hover)] hover:text-[var(--text-primary)] hover:translate-x-0.5'
                  }`}
                >
                  <span className="truncate">{conv.title}</span>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConversation(conv.id, e)}
                    title="Excluir conversa"
                    className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--text-muted)] hover:text-red-400 transition-opacity cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div
          className="mt-3 mx-3.5 pt-3 border-t shrink-0 flex justify-center"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {pomodoroNode}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Window Header (Draggable + Auth + Theme Toggle + Close Button) */}
        <header className="h-14 shrink-0 px-6 flex items-center justify-end gap-2.5 drag-region">
          {authUser ? (
            <div className="no-drag flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
              <Cloud
                size={13}
                className={
                  syncStatus === 'synced'
                    ? 'text-emerald-400'
                    : syncStatus === 'error'
                      ? 'text-red-400'
                      : 'text-[var(--accent-blue)]'
                }
              />
              <span className="text-[var(--text-primary)] max-w-[140px] truncate">
                {(authUser.user_metadata?.full_name as string) || authUser.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sair da conta"
                className="text-[var(--text-muted)] hover:text-red-400 transition-colors cursor-pointer"
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="no-drag px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Cloud size={13} className="text-[var(--accent-blue)]" />
              Entrar com Google
            </button>
          )}

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            className="no-drag w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated-hover)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button
            type="button"
            onClick={handleCloseApp}
            title="Fechar programa"
            className="no-drag w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-red-500/80 hover:text-white"
          >
            <X size={15} />
          </button>
        </header>

        {/* Active View */}
        <div className="flex-1 min-h-0">
          {activeTab === 'chat' && (
            <ChatView
              messages={activeConversation?.messages ?? []}
              isLoading={chatLoading}
              error={chatError}
              onSendMessage={handleSendMessage}
              hasApiKey={Boolean(aiSettings.apiKey.trim())}
              onGoToOptions={() => setActiveTab('options')}
            />
          )}

          {activeTab === 'database' && (
            <DatabaseView
              aiSettings={aiSettings}
              dbAiPrompt={dbAiPrompt}
              exams={exams}
              questions={dbQuestions}
              onAddExam={handleAddExam}
              onDeleteExam={handleDeleteExam}
            />
          )}

          {activeTab === 'practice-db' && (
            <PracticeView
              mode="database"
              aiSettings={aiSettings}
              dbAiPrompt={dbAiPrompt}
              onChangeDbAiPrompt={setDbAiPrompt}
              dbQuestions={dbQuestions}
              exams={exams}
              aiSets={aiSets}
              activeAiSetId={activeAiSetId}
              onSelectAiSet={setActiveAiSetId}
              onAddAiSet={handleAddAiSet}
              onUpdateAiSet={handleUpdateAiSet}
              onDeleteAiSet={handleDeleteAiSet}
              onReorderAiSets={handleReorderAiSets}
              onClearAiSets={handleClearAiSets}
              onGoToDatabase={() => setActiveTab('database')}
              onGoToOptions={() => setActiveTab('options')}
              onRecordAnswer={handleRecordAnswer}
            />
          )}

          {activeTab === 'practice-ai' && (
            <PracticeView
              mode="ai"
              aiSettings={aiSettings}
              dbAiPrompt={dbAiPrompt}
              onChangeDbAiPrompt={setDbAiPrompt}
              dbQuestions={dbQuestions}
              exams={exams}
              aiSets={aiSets}
              activeAiSetId={activeAiSetId}
              onSelectAiSet={setActiveAiSetId}
              onAddAiSet={handleAddAiSet}
              onUpdateAiSet={handleUpdateAiSet}
              onDeleteAiSet={handleDeleteAiSet}
              onReorderAiSets={handleReorderAiSets}
              onClearAiSets={handleClearAiSets}
              onGoToDatabase={() => setActiveTab('database')}
              onGoToOptions={() => setActiveTab('options')}
              onRecordAnswer={handleRecordAnswer}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              stats={studyStats}
              pendingFocusSeconds={pendingFocusSeconds}
              onRemoveWrongQuestion={(qId) =>
                setStudyStats((prev) => ({
                  ...prev,
                  wrongQuestions: prev.wrongQuestions.filter((w) => w.question.id !== qId),
                }))
              }
              onClearWrongQuestions={() =>
                setStudyStats((prev) => ({ ...prev, wrongQuestions: [] }))
              }
              onResetStats={() => setStudyStats(EMPTY_STATS)}
            />
          )}

          {activeTab === 'options' && (
            <OptionsView
              settings={aiSettings}
              onSaveSettings={setAiSettings}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              isSupabaseConfigured={supabaseReady}
              hasEnvSupabase={Boolean(getEnvSupabaseConfig().url && getEnvSupabaseConfig().anonKey)}
              initialSupabaseUrl={getStoredSupabaseConfig().url}
              initialSupabaseKey={getStoredSupabaseConfig().anonKey}
              onSaveSupabaseConfig={handleSaveSupabaseConfig}
              authUserEmail={authUser?.email ?? null}
              authUserName={(authUser?.user_metadata?.full_name as string | undefined) ?? null}
              syncStatus={syncStatus}
              authError={authError}
              onGoogleSignIn={handleGoogleSignIn}
              onSignOut={handleSignOut}
              onSyncNow={handleSyncNow}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
