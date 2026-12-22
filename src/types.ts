export type TabId = 'chat' | 'database' | 'practice-db' | 'practice-ai' | 'stats' | 'options';

export type ThemeMode = 'dark' | 'light';

export type AIProvider = 'gemini' | 'openai' | 'anthropic' | 'custom';

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  customBaseUrl: string;
  systemPrompt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface PomodoroSettings {
  focusMinutes: number;
  breakMinutes: number;
}

export interface QuestionAlternative {
  letter: 'A' | 'B' | 'C' | 'D' | 'E';
  text: string;
}

export interface Question {
  id: string;
  examId?: string;
  examName?: string;
  source: 'database' | 'ai';
  statement: string;
  alternatives: QuestionAlternative[];
  correctLetter: 'A' | 'B' | 'C' | 'D' | 'E';
  explanation?: string;
  topic?: string;
}

export interface ExamDocument {
  id: string;
  name: string;
  createdAt: number;
  questionCount: number;
  rawTextPreview: string;
}

export interface WrongQuestionEntry {
  question: Question;
  userLetter: 'A' | 'B' | 'C' | 'D' | 'E';
  timestamp: number;
}

export interface DailyStudyActivity {
  questions: number;
  focusMinutes: number;
}

export interface StudyStats {
  totalAnswered: number;
  totalCorrect: number;
  totalWrong: number;
  totalStudySeconds: number;
  wrongQuestions: WrongQuestionEntry[];
  activityByDate: Record<string, DailyStudyActivity>;
}

export interface AiQuestionSet {
  id: string;
  title: string;
  topic: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  createdAt: number;
  questions: Question[];
  answers?: Record<string, 'A' | 'B' | 'C' | 'D' | 'E'>;
  revealed?: Record<string, boolean>;
  eliminated?: Record<string, Record<string, boolean>>;
}
