import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Loader2,
  Pencil,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { AiQuestionSet, AISettings, ExamDocument, Question } from '../types';
import { generateQuestionsWithAI } from '../services/aiService';

interface PracticeViewProps {
  mode: 'database' | 'ai';
  aiSettings: AISettings;
  dbAiPrompt: string;
  onChangeDbAiPrompt: (next: string) => void;
  dbQuestions: Question[];
  exams: ExamDocument[];
  aiSets: AiQuestionSet[];
  activeAiSetId: string | null;
  onSelectAiSet: (id: string | null) => void;
  onAddAiSet: (set: AiQuestionSet) => void;
  onUpdateAiSet: (id: string, updater: (prev: AiQuestionSet) => AiQuestionSet) => void;
  onDeleteAiSet: (id: string) => void;
  onReorderAiSets: (fromId: string, toId: string) => void;
  onClearAiSets: () => void;
  onGoToDatabase: () => void;
  onGoToOptions: () => void;
  onRecordAnswer: (
    question: Question,
    selectedLetter: 'A' | 'B' | 'C' | 'D' | 'E',
    isCorrect: boolean
  ) => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  mode,
  aiSettings,
  dbAiPrompt,
  onChangeDbAiPrompt,
  dbQuestions,
  exams,
  aiSets,
  activeAiSetId,
  onSelectAiSet,
  onAddAiSet,
  onUpdateAiSet,
  onDeleteAiSet,
  onReorderAiSets,
  onClearAiSets,
  onGoToDatabase,
  onGoToOptions,
  onRecordAnswer,
}) => {
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D' | 'E'>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [eliminated, setEliminated] = useState<Record<string, Record<string, boolean>>>({});

  // AI generator state
  const [topic, setTopic] = useState('');
  const [countInput, setCountInput] = useState('5');
  const [difficulty, setDifficulty] = useState<'Fácil' | 'Médio' | 'Difícil'>('Médio');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Right-side saved AI lists UI state
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [draggedSetId, setDraggedSetId] = useState<string | null>(null);
  const [dragOverSetId, setDragOverSetId] = useState<string | null>(null);

  const activeAiSet = useMemo(() => {
    if (mode !== 'ai') return null;
    return aiSets.find((s) => s.id === activeAiSetId) ?? null;
  }, [mode, aiSets, activeAiSetId]);

  const effectiveAnswers = mode === 'ai' ? (activeAiSet?.answers ?? {}) : answers;
  const effectiveRevealed = mode === 'ai' ? (activeAiSet?.revealed ?? {}) : revealed;
  const effectiveEliminated = mode === 'ai' ? (activeAiSet?.eliminated ?? {}) : eliminated;

  const activeQuestions = useMemo(() => {
    if (mode === 'database') {
      // Strictly only questions from previously added exams (never AI-generated)
      const onlyDb = dbQuestions.filter((q) => q.source === 'database');
      if (selectedExamId === 'all') return onlyDb;
      return onlyDb.filter((q) => q.examId === selectedExamId);
    }
    return activeAiSet?.questions ?? [];
  }, [mode, dbQuestions, selectedExamId, activeAiSet]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeQuestions.length - 1));
  const currentQuestion = activeQuestions[safeIndex];

  const stats = useMemo(() => {
    let correct = 0;
    let answered = 0;
    for (const q of activeQuestions) {
      if (effectiveRevealed[q.id] && effectiveAnswers[q.id]) {
        answered++;
        if (effectiveAnswers[q.id] === q.correctLetter) correct++;
      }
    }
    return { correct, answered };
  }, [activeQuestions, effectiveAnswers, effectiveRevealed]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    const finalCount = Math.max(1, Math.min(50, parseInt(countInput, 10) || 1));
    setCountInput(String(finalCount));
    setGenerating(true);
    setGenError(null);
    try {
      const cleanTopic = topic.trim();
      const generated = await generateQuestionsWithAI(aiSettings, cleanTopic, finalCount, difficulty);
      const newSet: AiQuestionSet = {
        id: `ais-${Date.now()}`,
        title: cleanTopic,
        topic: cleanTopic,
        difficulty,
        createdAt: Date.now(),
        questions: generated,
        answers: {},
        revealed: {},
        eliminated: {},
      };
      onAddAiSet(newSet);
      setTopic('');
      setCurrentIndex(0);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Erro ao gerar questões.');
    } finally {
      setGenerating(false);
    }
  };

  const handleResetAiQuestions = () => {
    onClearAiSets();
    setCurrentIndex(0);
    setGenError(null);
  };

  const handleToggleEliminate = (letter: 'A' | 'B' | 'C' | 'D' | 'E') => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    const nextEliminated = !effectiveEliminated[qId]?.[letter];

    if (mode === 'ai' && activeAiSet) {
      onUpdateAiSet(activeAiSet.id, (prev) => {
        const prevElim = prev.eliminated ?? {};
        const prevAns = { ...(prev.answers ?? {}) };
        const prevRev = prev.revealed ?? {};
        if (nextEliminated && prevAns[qId] === letter && !prevRev[qId]) {
          delete prevAns[qId];
        }
        return {
          ...prev,
          answers: prevAns,
          eliminated: {
            ...prevElim,
            [qId]: { ...prevElim[qId], [letter]: nextEliminated },
          },
        };
      });
      return;
    }

    setEliminated((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        [letter]: nextEliminated,
      },
    }));
    if (nextEliminated && answers[qId] === letter && !revealed[qId]) {
      setAnswers((prev) => {
        const copy = { ...prev };
        delete copy[qId];
        return copy;
      });
    }
  };

  const handleSelectOption = (letter: 'A' | 'B' | 'C' | 'D' | 'E') => {
    if (
      !currentQuestion ||
      effectiveRevealed[currentQuestion.id] ||
      effectiveEliminated[currentQuestion.id]?.[letter]
    ) {
      return;
    }

    if (mode === 'ai' && activeAiSet) {
      onUpdateAiSet(activeAiSet.id, (prev) => ({
        ...prev,
        answers: { ...(prev.answers ?? {}), [currentQuestion.id]: letter },
      }));
      return;
    }

    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: letter }));
  };

  const handleCheckAnswer = () => {
    if (
      !currentQuestion ||
      !effectiveAnswers[currentQuestion.id] ||
      effectiveRevealed[currentQuestion.id]
    ) {
      return;
    }
    const selectedLetter = effectiveAnswers[currentQuestion.id];
    const isCorrect = selectedLetter === currentQuestion.correctLetter;

    if (mode === 'ai' && activeAiSet) {
      onUpdateAiSet(activeAiSet.id, (prev) => ({
        ...prev,
        revealed: { ...(prev.revealed ?? {}), [currentQuestion.id]: true },
      }));
    } else {
      setRevealed((prev) => ({ ...prev, [currentQuestion.id]: true }));
    }

    onRecordAnswer(currentQuestion, selectedLetter, isCorrect);
  };

  const handleSaveRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateAiSet(id, (prev) => ({ ...prev, title: trimmed }));
    }
    setEditingSetId(null);
    setEditingTitle('');
  };

  return (
    <div className="h-full overflow-y-auto px-8 pb-8 pt-2 select-text">
      <div className={mode === 'ai' ? 'max-w-6xl space-y-5' : 'max-w-3xl space-y-5'}>
        <div className="flex flex-wrap items-center justify-between gap-3 max-w-3xl">
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              {mode === 'database'
                ? 'Treinar questões (Banco de Dados)'
                : 'Treinar questões (Geradas por IA)'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {mode === 'database'
                ? 'Apenas questões reais das provas adicionadas no Banco de Dados.'
                : 'Gere simulados inéditos com 5 alternativas sobre qualquer assunto.'}
            </p>
          </div>

          {activeQuestions.length > 0 && (
            <div className="text-xs px-3 py-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              Acertos: <strong className="text-[var(--text-primary)]">{stats.correct}</strong> /{' '}
              {stats.answered}
            </div>
          )}
        </div>

        <div className={mode === 'ai' ? 'flex flex-col lg:flex-row gap-6 items-start' : 'space-y-5'}>
          <div className={mode === 'ai' ? 'flex-1 min-w-0 w-full max-w-3xl space-y-5' : 'space-y-5'}>

        {/* Filter bar for DB mode */}
        {mode === 'database' && exams.length > 0 && (
          <div className="flex items-center gap-3">
            <select
              value={selectedExamId}
              onChange={(e) => {
                setSelectedExamId(e.target.value);
                setCurrentIndex(0);
              }}
              className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
            >
              <option value="all">Todas as provas ({dbQuestions.length})</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Exclusive AI instruction box for Database questions */}
        {mode === 'database' && (
          <div
            className="rounded-2xl p-4 border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Instruções da IA para questões do Banco de Dados
              </span>
              {dbAiPrompt.trim() && (
                <button
                  type="button"
                  onClick={() => onChangeDbAiPrompt('')}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Somente este campo influencia a IA ao extrair e adaptar as questões dos PDFs no Banco de Dados.
            </p>
            <textarea
              rows={2}
              value={dbAiPrompt}
              onChange={(e) => onChangeDbAiPrompt(e.target.value)}
              placeholder="Ex: Gere explicações detalhadas passo a passo; adapte questões com menos de 5 alternativas no estilo ENEM..."
              className="w-full p-2.5 rounded-xl text-xs bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none resize-y leading-relaxed"
            />
          </div>
        )}

        {/* AI Generator form */}
        {mode === 'ai' && (
          <form
            onSubmit={handleGenerate}
            className="rounded-2xl p-4 border space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Tema (ex: Funções quadráticas, Revolução Francesa, Crase...)"
                className="sm:col-span-6 px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
              />
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'Fácil' | 'Médio' | 'Difícil')}
                className="sm:col-span-3 px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
              >
                <option value="Fácil">Fácil</option>
                <option value="Médio">Médio</option>
                <option value="Difícil">Difícil</option>
              </select>
              <div className="sm:col-span-3 flex items-center gap-2 px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)] shrink-0">Qtd:</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={countInput}
                  onChange={(e) => setCountInput(e.target.value)}
                  onBlur={() => {
                    const normalized = Math.max(1, Math.min(50, parseInt(countInput, 10) || 1));
                    setCountInput(String(normalized));
                  }}
                  aria-label="Número de questões"
                  className="w-full bg-transparent text-[var(--text-primary)] outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={generating || !topic.trim()}
                className="px-4 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors disabled:opacity-40"
              >
                {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                {generating ? 'Gerando...' : 'Gerar questões com IA'}
              </button>

              <button
                type="button"
                onClick={handleResetAiQuestions}
                disabled={generating || aiSets.length === 0}
                title="Limpar todas as listas geradas por IA"
                className="px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <RotateCcw size={14} />
                Resetar questões
              </button>

              {!aiSettings.apiKey.trim() && (
                <button
                  type="button"
                  onClick={onGoToOptions}
                  className="text-xs text-[var(--accent-blue)] hover:underline cursor-pointer"
                >
                  Configurar API Key em Opções
                </button>
              )}
              {genError && <span className="text-xs text-red-400">{genError}</span>}
            </div>
          </form>
        )}

        {/* Question Card or Empty State */}
        {!currentQuestion ? (
          <div
            className="rounded-2xl p-8 text-center border space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <p className="text-sm text-[var(--text-secondary)]">
              {mode === 'database'
                ? 'Nenhuma questão encontrada no Banco de Dados.'
                : 'Digite um tema acima e clique em "Gerar questões com IA" para treinar.'}
            </p>
            {mode === 'database' && (
              <button
                type="button"
                onClick={onGoToDatabase}
                className="px-4 py-2 rounded-xl text-xs font-medium text-white cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors"
              >
                Ir para Banco de Dados
              </button>
            )}
          </div>
        ) : (
          <div
            className="rounded-2xl p-6 border space-y-5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>
                Questão {safeIndex + 1} de {activeQuestions.length}
                {currentQuestion.examName ? ` • ${currentQuestion.examName}` : ''}
                {currentQuestion.topic ? ` • ${currentQuestion.topic}` : ''}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
              {currentQuestion.statement}
            </p>

            <div className="space-y-2.5">
              {currentQuestion.alternatives.map((alt) => {
                const selected = effectiveAnswers[currentQuestion.id] === alt.letter;
                const isRevealed = effectiveRevealed[currentQuestion.id];
                const isCorrect = alt.letter === currentQuestion.correctLetter;
                const isEliminated = Boolean(effectiveEliminated[currentQuestion.id]?.[alt.letter]);

                let borderStyle = 'var(--border-subtle)';
                let bgStyle = 'var(--bg-surface)';
                if (isRevealed) {
                  if (isCorrect) {
                    borderStyle = '#10b981';
                    bgStyle = 'rgba(16, 185, 129, 0.12)';
                  } else if (selected && !isCorrect) {
                    borderStyle = '#ef4444';
                    bgStyle = 'rgba(239, 68, 68, 0.12)';
                  }
                } else if (selected) {
                  borderStyle = 'var(--accent-blue)';
                  bgStyle = 'rgba(41, 98, 255, 0.12)';
                }

                return (
                  <div key={alt.letter} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleEliminate(alt.letter)}
                      title={isEliminated ? 'Restaurar alternativa' : 'Eliminar alternativa'}
                      aria-label={isEliminated ? `Restaurar alternativa ${alt.letter}` : `Eliminar alternativa ${alt.letter}`}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                        isEliminated
                          ? 'border-[var(--accent-blue)] bg-[var(--bg-elevated)] text-[var(--accent-blue)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)]'
                      }`}
                    >
                      <Scissors size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectOption(alt.letter)}
                      className={`flex-1 text-left px-4 py-3 rounded-xl border text-sm flex items-start gap-3 transition-colors ${
                        isEliminated ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                      style={{
                        borderColor: borderStyle,
                        backgroundColor: bgStyle,
                      }}
                    >
                      <span className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                        {alt.letter}
                      </span>
                      <span
                        className={`flex-1 text-[var(--text-primary)] leading-snug pt-0.5 ${
                          isEliminated ? 'line-through' : ''
                        }`}
                      >
                        {alt.text}
                      </span>
                      {isRevealed && isCorrect && (
                        <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      {isRevealed && selected && !isCorrect && (
                        <XCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {effectiveRevealed[currentQuestion.id] && currentQuestion.explanation && (
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-[var(--text-primary)]">Explicação: </strong>
                {currentQuestion.explanation}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] transition-colors disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= activeQuestions.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(activeQuestions.length - 1, i + 1))}
                  className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] transition-colors disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {!effectiveRevealed[currentQuestion.id] ? (
                <button
                  type="button"
                  disabled={!effectiveAnswers[currentQuestion.id]}
                  onClick={handleCheckAnswer}
                  className="px-5 py-2 rounded-xl text-xs font-medium text-white cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors disabled:opacity-40"
                >
                  Confirmar resposta
                </button>
              ) : (
                safeIndex < activeQuestions.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => i + 1)}
                    className="px-5 py-2 rounded-xl text-xs font-medium text-white cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors"
                  >
                    Próxima questão
                  </button>
                )
              )}
            </div>
          </div>
        )}
        </div>

        {mode === 'ai' && (
          <aside
            className="w-full lg:w-72 shrink-0 rounded-2xl p-4 border space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Listas geradas ({aiSets.length})
              </h2>
              {aiSets.length > 0 && (
                <span className="text-[10px] text-[var(--text-muted)]">Arraste para ordenar</span>
              )}
            </div>

            {aiSets.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-3 text-center">
                Suas listas de questões geradas aparecerão aqui salvas automaticamente.
              </p>
            ) : (
              <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-0.5">
                {aiSets.map((set) => {
                  const isActive = set.id === activeAiSet?.id;
                  const isEditing = editingSetId === set.id;
                  const isDragOver = dragOverSetId === set.id && draggedSetId !== set.id;
                  const answeredCount = set.questions.filter(
                    (q) => set.revealed?.[q.id]
                  ).length;

                  return (
                    <div
                      key={set.id}
                      draggable={!isEditing}
                      onDragStart={() => setDraggedSetId(set.id)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (draggedSetId && draggedSetId !== set.id) {
                          setDragOverSetId(set.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverSetId === set.id) setDragOverSetId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedSetId && draggedSetId !== set.id) {
                          onReorderAiSets(draggedSetId, set.id);
                        }
                        setDraggedSetId(null);
                        setDragOverSetId(null);
                      }}
                      onDragEnd={() => {
                        setDraggedSetId(null);
                        setDragOverSetId(null);
                      }}
                      onClick={() => {
                        if (!isEditing) {
                          onSelectAiSet(set.id);
                          setCurrentIndex(0);
                        }
                      }}
                      className={`group rounded-xl p-2.5 border transition-colors cursor-pointer ${
                        isDragOver
                          ? 'border-[var(--accent-blue)] bg-[var(--bg-elevated-hover)]'
                          : isActive
                            ? 'border-[var(--accent-blue)] bg-[var(--bg-surface)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated-hover)]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          title="Arrastar para reordenar"
                          className="pt-0.5 text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
                        >
                          <GripVertical size={14} />
                        </span>

                        <div className="flex-1 min-w-0">
                          {isEditing ? (
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(set.id);
                                  if (e.key === 'Escape') setEditingSetId(null);
                                }}
                                className="w-full px-2 py-1 rounded-lg text-xs bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--accent-blue)] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRename(set.id)}
                                title="Salvar nome"
                                className="p-1 rounded text-emerald-400 hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSetId(null)}
                                title="Cancelar"
                                className="p-1 rounded text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {set.title}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                {answeredCount}/{set.questions.length} respondidas • {set.difficulty}
                              </div>
                            </>
                          )}
                        </div>

                        {!isEditing && (
                          <div
                            className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSetId(set.id);
                                setEditingTitle(set.title);
                              }}
                              title="Editar nome"
                              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAiSet(set.id)}
                              title="Excluir lista"
                              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}
        </div>
      </div>
    </div>
  );
};
