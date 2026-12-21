import React, { useState } from 'react';
import { FileText, Loader2, Plus, Trash2, Upload, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { AISettings, ExamDocument, Question } from '../types';
import { extractTextFromPdf, parseExamLocally } from '../services/pdfService';
import { extractQuestionsWithAI } from '../services/aiService';

interface DatabaseViewProps {
  aiSettings: AISettings;
  dbAiPrompt: string;
  exams: ExamDocument[];
  questions: Question[];
  onAddExam: (exam: ExamDocument, extractedQuestions: Question[]) => void;
  onDeleteExam: (examId: string) => void;
}

export const DatabaseView: React.FC<DatabaseViewProps> = ({
  aiSettings,
  dbAiPrompt,
  exams,
  questions,
  onAddExam,
  onDeleteExam,
}) => {
  const [examFile, setExamFile] = useState<File | null>(null);
  const [gabaritoFile, setGabaritoFile] = useState<File | null>(null);
  const [gabaritoTextInput, setGabaritoTextInput] = useState('');
  const [examName, setExamName] = useState('');
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);

  const handleProcess = async () => {
    if (!examFile) {
      setErrorMsg('Selecione o PDF da prova primeiro.');
      return;
    }

    setProcessing(true);
    setErrorMsg(null);
    setStatusMsg('Lendo PDF da prova...');

    try {
      const examText = await extractTextFromPdf(examFile);
      if (!examText) {
        throw new Error('Não foi possível extrair texto deste PDF (pode ser imagem escaneada).');
      }

      let gabaritoText = gabaritoTextInput.trim();
      if (gabaritoFile) {
        setStatusMsg('Lendo PDF do gabarito...');
        const gabPdfText = await extractTextFromPdf(gabaritoFile);
        gabaritoText = [gabPdfText, gabaritoText].filter(Boolean).join('\n');
      }

      const examId = `exam-${Date.now()}`;
      const finalName = examName.trim() || examFile.name.replace(/\.pdf$/i, '');

      let extracted: Question[] = [];
      if (aiSettings.apiKey.trim()) {
        setStatusMsg('IA preparando e estruturando questões com 5 alternativas...');
        extracted = await extractQuestionsWithAI(
          aiSettings,
          examText,
          gabaritoText,
          examId,
          finalName,
          dbAiPrompt
        );
      } else {
        setStatusMsg('Sem API Key conectada — usando extrator local...');
        extracted = parseExamLocally(examText, gabaritoText, examId, finalName);
      }

      if (extracted.length === 0) {
        throw new Error(
          aiSettings.apiKey.trim()
            ? 'Nenhuma questão com 5 alternativas foi encontrada no PDF.'
            : 'Não foi possível extrair questões automaticamente no modo local. Conecte uma API de IA em Opções para extração inteligente.'
        );
      }

      const doc: ExamDocument = {
        id: examId,
        name: finalName,
        createdAt: Date.now(),
        questionCount: extracted.length,
        rawTextPreview: examText.slice(0, 180),
      };

      onAddExam(doc, extracted);
      setExamFile(null);
      setGabaritoFile(null);
      setGabaritoTextInput('');
      setExamName('');
      setStatusMsg(`${extracted.length} questões adicionadas ao Banco de Dados!`);
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar PDF.');
      setStatusMsg(null);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-8 pb-8 pt-2 select-text">
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Banco de Dados</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Envie PDFs de provas e gabaritos para estruturar questões com 5 alternativas (A–E).
          </p>
        </div>

        {/* Upload Card */}
        <section
          className="rounded-2xl p-5 border space-y-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Nome da prova (opcional)</span>
            <input
              type="text"
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Ex: ENEM 2024 - 1º Dia"
              className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-blue)] transition-colors cursor-pointer text-center">
              <Upload size={18} className="text-[var(--text-secondary)] mb-1.5" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {examFile ? examFile.name : 'Enviar PDF da Prova'}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] mt-0.5">Obrigatório (.pdf)</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setExamFile(e.target.files?.[0] || null)}
              />
            </label>

            <label className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-blue)] transition-colors cursor-pointer text-center">
              <FileText size={18} className="text-[var(--text-secondary)] mb-1.5" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {gabaritoFile ? gabaritoFile.name : 'Enviar PDF do Gabarito'}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] mt-0.5">Opcional (.pdf)</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setGabaritoFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">
              Ou cole o gabarito em texto (opcional)
            </span>
            <input
              type="text"
              value={gabaritoTextInput}
              onChange={(e) => setGabaritoTextInput(e.target.value)}
              placeholder="Ex: 1-C, 2-A, 3-E, 4-B..."
              className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleProcess}
              disabled={processing || !examFile}
              className="px-4 py-2.5 rounded-xl text-xs font-medium text-white flex items-center gap-2 cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {processing ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              {processing ? 'Processando...' : 'Preparar questões'}
            </button>

            {statusMsg && (
              <span className="text-xs text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                {statusMsg}
              </span>
            )}
            {errorMsg && <span className="text-xs text-red-400">{errorMsg}</span>}
          </div>
        </section>

        {/* Saved Exams List */}
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Provas cadastradas ({exams.length}) — Total de {questions.length} questões
          </h2>

          {exams.length === 0 ? (
            <div
              className="rounded-2xl p-6 text-center text-xs text-[var(--text-muted)] border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              Nenhuma prova adicionada ainda. Envie um PDF acima para começar.
            </div>
          ) : (
            exams.map((exam) => {
              const examQs = questions.filter((q) => q.examId === exam.id);
              const isOpen = expandedExamId === exam.id;

              return (
                <div
                  key={exam.id}
                  className="rounded-2xl border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {exam.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {examQs.length} questões • Adicionada em{' '}
                        {new Date(exam.createdAt).toLocaleDateString('pt-BR')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedExamId(isOpen ? null : exam.id)}
                        title="Ver questões"
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                      >
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExam(exam.id)}
                        title="Remover prova"
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red-400 hover:bg-[var(--bg-surface)] cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-[var(--border-subtle)] px-4 py-3 space-y-3 bg-[var(--bg-surface)] max-h-72 overflow-y-auto">
                      {examQs.map((q, i) => (
                        <div key={q.id} className="text-xs space-y-1 pb-2 border-b border-[var(--border-subtle)] last:border-0">
                          <div className="font-medium text-[var(--text-primary)]">
                            {i + 1}. {q.statement}
                          </div>
                          <div className="text-[11px] text-emerald-400">
                            Gabarito: {q.correctLetter}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};
