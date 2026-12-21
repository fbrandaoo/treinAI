import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Question, QuestionAlternative } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pagesText: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pagesText.push(strings.join(' '));
  }

  return pagesText.join('\n\n').trim();
}

const LETTERS: Array<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];

/**
 * Fallback local parser for Brazilian exam PDFs when no AI API key is configured.
 * Extracts numbered questions with 5 alternatives (A-E) and matches gabarito entries.
 */
export function parseExamLocally(
  examText: string,
  answerKeyText: string,
  examId: string,
  examName: string
): Question[] {
  const gabaritoMap = new Map<number, 'A' | 'B' | 'C' | 'D' | 'E'>();
  const gabRegex = /(\d{1,3})\s*[-:.)\s]+([A-Ea-e])\b/g;
  let gabMatch: RegExpExecArray | null;
  while ((gabMatch = gabRegex.exec(answerKeyText)) !== null) {
    const num = parseInt(gabMatch[1], 10);
    const letter = gabMatch[2].toUpperCase() as 'A' | 'B' | 'C' | 'D' | 'E';
    gabaritoMap.set(num, letter);
  }

  const normalized = examText
    .replace(/\r/g, '')
    .replace(/(Quest[aã]o\s+\d+)/gi, '\n$1')
    .replace(/(\b\d{1,3}\s*[.)]\s+)/g, '\n$1');

  const blocks = normalized
    .split(/\n(?=(?:Quest[aã]o\s+\d+|\d{1,3}\s*[.)]\s+))/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 25);

  const questions: Question[] = [];

  blocks.forEach((block, idx) => {
    const numMatch = block.match(/^(?:Quest[aã]o\s+)?(\d{1,3})/i);
    const qNum = numMatch ? parseInt(numMatch[1], 10) : idx + 1;

    // Try to locate alternatives A..E
    const altMatches: Record<string, string> = {};
    const altRegex = /(?:^|\n|\s)([A-Ea-e])\s*[).:-]\s+([\s\S]*?)(?=(?:\n|\s)[A-Ea-e]\s*[).:-]\s+|$)/g;
    let firstAltIndex = -1;
    let m: RegExpExecArray | null;

    while ((m = altRegex.exec(block)) !== null) {
      const letter = m[1].toUpperCase();
      if (LETTERS.includes(letter as 'A' | 'B' | 'C' | 'D' | 'E') && !altMatches[letter]) {
        if (firstAltIndex === -1) firstAltIndex = m.index;
        altMatches[letter] = m[2].trim().replace(/\s+/g, ' ');
      }
    }

    if (LETTERS.every((l) => Boolean(altMatches[l]))) {
      const statement = (firstAltIndex > 0 ? block.slice(0, firstAltIndex) : block)
        .replace(/^(?:Quest[aã]o\s+)?\d{1,3}\s*[).:-]?\s*/i, '')
        .trim();

      const alternatives: QuestionAlternative[] = LETTERS.map((letter) => ({
        letter,
        text: altMatches[letter],
      }));

      questions.push({
        id: `${examId}-q-${idx + 1}`,
        examId,
        examName,
        source: 'database',
        statement: statement || `Questão ${qNum}`,
        alternatives,
        correctLetter: gabaritoMap.get(qNum) ?? 'A',
      });
    }
  });

  return questions;
}
