import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { StudyStats } from '../types';

interface StatsViewProps {
  stats: StudyStats;
  pendingFocusSeconds: number;
  onRemoveWrongQuestion: (questionId: string) => void;
  onClearWrongQuestions: () => void;
  onResetStats: () => void;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

export const StatsView: React.FC<StatsViewProps> = ({
  stats,
  pendingFocusSeconds,
  onRemoveWrongQuestion,
  onClearWrongQuestions,
  onResetStats,
}) => {
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const accuracy =
    stats.totalAnswered > 0 ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100) : 0;

  const wrongList = stats.wrongQuestions;
  const safeCardIndex = Math.min(cardIndex, Math.max(0, wrongList.length - 1));
  const currentWrong = wrongList[safeCardIndex];

  // Build 20-week (140 days) heatmap grid ending on today's week
  const heatmap = useMemo(() => {
    const weeksCount = 20;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Sunday = 0 ... Saturday = 6
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + (6 - today.getDay()));

    const startDate = new Date(endOfWeek);
    startDate.setDate(endOfWeek.getDate() - (weeksCount * 7 - 1));

    const weeks: Array<
      Array<{
        dateKey: string;
        label: string;
        isFuture: boolean;
        questions: number;
        focusMinutes: number;
        score: number;
      }>
    > = [];

    const cursor = new Date(startDate);
    for (let w = 0; w < weeksCount; w++) {
      const week: (typeof weeks)[number] = [];
      for (let d = 0; d < 7; d++) {
        const key = toLocalDateKey(cursor);
        const isFuture = cursor > today;
        const entry = stats.activityByDate[key];
        const questions = entry?.questions ?? 0;
        const focusMinutes = entry?.focusMinutes ?? 0;
        const score = questions + Math.ceil(focusMinutes / 15);
        week.push({
          dateKey: key,
          label: cursor.toLocaleDateString('pt-BR'),
          isFuture,
          questions,
          focusMinutes,
          score,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }

    // Active days & current streak
    const activeDays = Object.values(stats.activityByDate).filter(
      (a) => a.questions > 0 || a.focusMinutes > 0
    ).length;

    let streak = 0;
    const check = new Date(today);
    while (true) {
      const k = toLocalDateKey(check);
      const a = stats.activityByDate[k];
      if (a && (a.questions > 0 || a.focusMinutes > 0)) {
        streak++;
        check.setDate(check.getDate() - 1);
      } else {
        break;
      }
    }

    return { weeks, activeDays, streak };
  }, [stats.activityByDate]);

  const getCellStyle = (score: number, isFuture: boolean): React.CSSProperties => {
    if (isFuture) {
      return { backgroundColor: 'transparent', borderColor: 'transparent' };
    }
    if (score <= 0) {
      return { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' };
    }
    if (score <= 2) {
      return { backgroundColor: 'rgba(41, 98, 255, 0.28)', borderColor: 'rgba(41, 98, 255, 0.35)' };
    }
    if (score <= 5) {
      return { backgroundColor: 'rgba(41, 98, 255, 0.52)', borderColor: 'rgba(41, 98, 255, 0.6)' };
    }
    if (score <= 9) {
      return { backgroundColor: 'rgba(41, 98, 255, 0.78)', borderColor: 'rgba(41, 98, 255, 0.85)' };
    }
    return { backgroundColor: 'var(--accent-blue)', borderColor: 'var(--accent-blue)' };
  };

  return (
    <div className="h-full overflow-y-auto px-8 pb-8 pt-2 select-text">
      <div className="max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">Estatísticas</h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Acompanhe seus acertos, erros, tempo de estudo no Pomodoro, presença e flashcards de revisão.
            </p>
          </div>

          <button
            type="button"
            onClick={onResetStats}
            className="px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-red-400 hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            Zerar estatísticas
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 mb-1">
              <CheckCircle2 size={14} />
              Acertos
            </div>
            <div className="text-2xl font-semibold text-[var(--text-primary)]">
              {stats.totalCorrect}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {accuracy}% de aproveitamento
            </div>
          </div>

          <div
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-1.5 text-xs text-red-400 mb-1">
              <XCircle size={14} />
              Erros
            </div>
            <div className="text-2xl font-semibold text-[var(--text-primary)]">
              {stats.totalWrong}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              de {stats.totalAnswered} respondidas
            </div>
          </div>

          <div
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-1.5 text-xs text-[var(--accent-blue)] mb-1">
              <Clock size={14} />
              Tempo de estudo
            </div>
            <div className="text-2xl font-semibold text-[var(--text-primary)]">
              {formatDuration(stats.totalStudySeconds)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {pendingFocusSeconds > 0
                ? `+${formatDuration(pendingFocusSeconds)} em andamento`
                : 'Pomodoros concluídos'}
            </div>
          </div>

          <div
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-1.5 text-xs text-amber-400 mb-1">
              <Flame size={14} />
              Presença
            </div>
            <div className="text-2xl font-semibold text-[var(--text-primary)]">
              {heatmap.activeDays} {heatmap.activeDays === 1 ? 'dia' : 'dias'}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Sequência: {heatmap.streak} {heatmap.streak === 1 ? 'dia' : 'dias'}
            </div>
          </div>
        </div>

        {/* Accuracy Progress Bar */}
        {stats.totalAnswered > 0 && (
          <div
            className="rounded-2xl p-4 border space-y-2"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">Proporção Acertos vs. Erros</span>
              <span className="text-[var(--text-primary)] font-medium">
                {stats.totalCorrect} acertos • {stats.totalWrong} erros
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-red-500/70">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${accuracy}%` }}
              />
            </div>
          </div>
        )}

        {/* Presence Heatmap */}
        <section
          className="rounded-2xl p-5 border space-y-3"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-[var(--text-primary)]">
                Mapa de presença (últimas 20 semanas)
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Conta dias com questões respondidas ou ciclos de foco do Pomodoro concluídos.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span>Menos</span>
              {[0, 1, 4, 7, 10].map((lvl) => (
                <span
                  key={lvl}
                  className="w-3 h-3 rounded-[3px] border inline-block"
                  style={getCellStyle(lvl, false)}
                />
              ))}
              <span>Mais</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1.5">
              <div className="grid grid-rows-7 gap-1 text-[10px] text-[var(--text-muted)] pr-1 select-none">
                <span className="h-3.5 leading-[14px]">Dom</span>
                <span className="h-3.5 leading-[14px]">Seg</span>
                <span className="h-3.5 leading-[14px]">Ter</span>
                <span className="h-3.5 leading-[14px]">Qua</span>
                <span className="h-3.5 leading-[14px]">Qui</span>
                <span className="h-3.5 leading-[14px]">Sex</span>
                <span className="h-3.5 leading-[14px]">Sáb</span>
              </div>

              <div className="flex gap-1">
                {heatmap.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-1">
                    {week.map((day) => (
                      <div
                        key={day.dateKey}
                        title={
                          day.isFuture
                            ? ''
                            : `${day.label}: ${day.questions} questões, ${day.focusMinutes} min de foco`
                        }
                        className="w-3.5 h-3.5 rounded-[3px] border transition-colors"
                        style={getCellStyle(day.score, day.isFuture)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Flashcards of Wrong Questions */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-[var(--text-primary)]">
                Flashcards — Questões que você errou ({wrongList.length})
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Revise o enunciado e clique para revelar a resposta correta e a explicação.
              </p>
            </div>
            {wrongList.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearWrongQuestions();
                  setCardIndex(0);
                  setIsFlipped(false);
                }}
                className="text-xs text-[var(--text-muted)] hover:text-red-400 transition-colors cursor-pointer flex items-center gap-1"
              >
                <Trash2 size={13} />
                Limpar todos
              </button>
            )}
          </div>

          {!currentWrong ? (
            <div
              className="rounded-2xl p-8 text-center border text-xs text-[var(--text-muted)]"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              Nenhuma questão errada salva ainda. Quando você errar alguma questão no treino, ela aparecerá aqui como flashcard para revisão!
            </div>
          ) : (
            <div
              className="rounded-2xl p-6 border space-y-4"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>
                  Flashcard {safeCardIndex + 1} de {wrongList.length}
                  {currentWrong.question.examName ? ` • ${currentWrong.question.examName}` : ''}
                  {currentWrong.question.topic ? ` • ${currentWrong.question.topic}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveWrongQuestion(currentWrong.question.id);
                    setIsFlipped(false);
                  }}
                  className="text-xs text-emerald-400 hover:underline cursor-pointer"
                >
                  Já dominei (remover)
                </button>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
                {currentWrong.question.statement}
              </p>

              <div className="space-y-1.5">
                {currentWrong.question.alternatives.map((alt) => {
                  const isCorrect = alt.letter === currentWrong.question.correctLetter;
                  const isUserWrong = alt.letter === currentWrong.userLetter && !isCorrect;

                  let style: React.CSSProperties = {
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  };
                  if (isFlipped) {
                    if (isCorrect) {
                      style = {
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        borderColor: '#10b981',
                      };
                    } else if (isUserWrong) {
                      style = {
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        borderColor: '#ef4444',
                      };
                    }
                  }

                  return (
                    <div
                      key={alt.letter}
                      className="px-3.5 py-2 rounded-xl border text-xs flex items-start gap-2.5"
                      style={style}
                    >
                      <span className="font-semibold text-[var(--text-primary)] shrink-0">
                        {alt.letter})
                      </span>
                      <span className="text-[var(--text-primary)] flex-1">{alt.text}</span>
                      {isFlipped && isCorrect && (
                        <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      {isFlipped && isUserWrong && (
                        <XCircle size={14} className="text-red-400 shrink-0 mt-0.5" />
                      )}
                    </div>
                  );
                })}
              </div>

              {isFlipped && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-1">
                  <div className="text-[var(--text-primary)]">
                    <strong>Gabarito:</strong> {currentWrong.question.correctLetter}{' '}
                    <span className="text-[var(--text-muted)]">
                      (Você marcou: {currentWrong.userLetter})
                    </span>
                  </div>
                  {currentWrong.question.explanation && (
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                      <strong>Explicação:</strong> {currentWrong.question.explanation}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeCardIndex === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setIsFlipped(false);
                    }}
                    className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] transition-colors disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    disabled={safeCardIndex >= wrongList.length - 1}
                    onClick={() => {
                      setCardIndex((i) => Math.min(wrongList.length - 1, i + 1));
                      setIsFlipped(false);
                    }}
                    className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] transition-colors disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFlipped((f) => !f)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-white bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  {isFlipped ? <EyeOff size={14} /> : <Eye size={14} />}
                  {isFlipped ? 'Ocultar resposta' : 'Revelar resposta'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
