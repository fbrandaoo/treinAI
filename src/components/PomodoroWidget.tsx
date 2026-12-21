import React, { useState } from 'react';
import { Pause, Play, RotateCcw, Settings2, Check } from 'lucide-react';
import { PomodoroSettings } from '../types';

interface PomodoroWidgetProps {
  settings: PomodoroSettings;
  onUpdateSettings: (next: PomodoroSettings) => void;
  mode: 'focus' | 'break';
  secondsLeft: number;
  isRunning: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onSwitchMode: () => void;
}

export const PomodoroWidget: React.FC<PomodoroWidgetProps> = ({
  settings,
  onUpdateSettings,
  mode,
  secondsLeft,
  isRunning,
  onToggleRun,
  onReset,
  onSwitchMode,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftFocus, setDraftFocus] = useState(settings.focusMinutes);
  const [draftBreak, setDraftBreak] = useState(settings.breakMinutes);

  const totalSeconds = (mode === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60;
  const progress = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleSave = () => {
    const cleanFocus = Math.max(1, Math.min(120, Number(draftFocus) || 25));
    const cleanBreak = Math.max(1, Math.min(60, Number(draftBreak) || 5));
    onUpdateSettings({ focusMinutes: cleanFocus, breakMinutes: cleanBreak });
    setDraftFocus(cleanFocus);
    setDraftBreak(cleanBreak);
    setIsEditing(false);
  };

  return (
    <div
      className="no-drag w-[172px] h-[172px] rounded-2xl p-3.5 flex flex-col justify-between relative overflow-hidden border transition-colors"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Subtle bottom progress bar */}
      <div
        className="absolute bottom-0 left-0 h-1 transition-all duration-500"
        style={{
          width: `${progress}%`,
          backgroundColor: mode === 'focus' ? 'var(--accent-blue)' : '#10b981',
        }}
      />

      {isEditing ? (
        <div className="flex flex-col justify-between h-full">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              Pomodoro
            </span>
            <button
              onClick={handleSave}
              title="Salvar"
              className="p-1 rounded-lg bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white transition-colors cursor-pointer"
            >
              <Check size={13} />
            </button>
          </div>
          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
              <span>Foco (min)</span>
              <input
                type="number"
                min={1}
                max={120}
                value={draftFocus}
                onChange={(e) => setDraftFocus(Number(e.target.value))}
                className="w-12 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-primary)] text-center outline-none border border-[var(--border-subtle)]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
              <span>Pausa (min)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={draftBreak}
                onChange={(e) => setDraftBreak(Number(e.target.value))}
                className="w-12 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-primary)] text-center outline-none border border-[var(--border-subtle)]"
              />
            </label>
          </div>
          <span className="text-[10px] text-[var(--text-muted)] text-center">
            Clique em ✓ para aplicar
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <button
              onClick={onSwitchMode}
              title="Alternar Foco / Pausa"
              className="text-[11px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  mode === 'focus' ? 'rgba(41, 98, 255, 0.16)' : 'rgba(16, 185, 129, 0.16)',
                color: mode === 'focus' ? '#60a5fa' : '#34d399',
              }}
            >
              {mode === 'focus' ? 'Foco' : 'Pausa'}
            </button>
            <button
              onClick={() => {
                setDraftFocus(settings.focusMinutes);
                setDraftBreak(settings.breakMinutes);
                setIsEditing(true);
              }}
              title="Configurar Pomodoro"
              className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <Settings2 size={14} />
            </button>
          </div>

          <div className="text-center select-none">
            <div className="text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
              {mins}:{secs}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              onClick={onToggleRun}
              title={isRunning ? 'Pausar' : 'Iniciar'}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors cursor-pointer"
            >
              {isRunning ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
            </button>
            <button
              onClick={onReset}
              title="Reiniciar"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
