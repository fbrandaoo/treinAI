import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, Sparkles } from 'lucide-react';
import { ChatMessage } from '../types';
import { MarkdownMessage } from './MarkdownMessage';

interface ChatViewProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  onSendMessage: (text: string) => void;
  hasApiKey: boolean;
  onGoToOptions: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  isLoading,
  error,
  onSendMessage,
  hasApiKey,
  onGoToOptions,
}) => {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col h-full px-8 pb-7 pt-2">
      {!hasApiKey && (
        <div className="flex items-start justify-end shrink-0 mb-4">
          <button
            onClick={onGoToOptions}
            className="no-drag text-xs px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles size={13} className="text-[var(--accent-blue)]" />
            Conectar API de IA em Opções
          </button>
        </div>
      )}

      {/* Chat messages scroll area */}
      <div className="flex-1 overflow-y-auto pr-2 space-y-4 select-text">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto pb-8">
            <div className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center mb-3 text-[var(--text-secondary)]">
              <Sparkles size={18} />
            </div>
            <h2 className="text-base font-medium text-[var(--text-primary)] mb-1">
              Como posso ajudar nos seus estudos hoje?
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Tire dúvidas sobre matérias, peça resumos, planos de revisão ou explicações passo a passo na barra abaixo.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[var(--accent-blue)] text-white rounded-br-sm whitespace-pre-wrap'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-bl-sm border border-[var(--border-subtle)]'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <MarkdownMessage content={msg.content} />
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm text-[var(--text-secondary)] flex items-center gap-2">
              <Loader2 size={14} className="animate-spin" />
              Pensando...
            </div>
          </div>
        )}

        {error && (
          <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3.5 py-2 max-w-xl">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom rounded pill input bar with blue send button */}
      <form
        onSubmit={handleSubmit}
        className="no-drag mt-4 mx-auto w-full max-w-3xl rounded-full px-4 py-2 flex items-center gap-3 border transition-colors"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Escreva sua dúvida ou peça sugestões de estudo..."
          className="flex-1 bg-transparent resize-none outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] py-1.5 max-h-28"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          title="Enviar mensagem"
          className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-white transition-colors cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isLoading ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}
        </button>
      </form>
    </div>
  );
};
