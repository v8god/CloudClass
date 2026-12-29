import React, { useState } from 'react';
import { Printer, ArrowLeft, Download, CheckCircle } from 'lucide-react';
import { Button } from '../ui/Button.js';

export interface QuestionPaperQuestion {
  id?: string;
  questionOrder: number;
  questionType: string;
  questionText: string;
  instructions?: string;
  marks: number;
  options?: any;
  codeConfig?: { language?: string; starter_code?: string };
}

export interface QuestionPaperSection {
  id?: string;
  sectionTitle: string;
  instructions?: string;
  sectionOrder: number;
  sectionMarks: number;
  isCompulsory?: boolean;
  attemptLimit?: number | null;
  questions: QuestionPaperQuestion[];
}

export interface QuestionPaperData {
  courseCode: string;
  courseTitle: string;
  title: string;
  targetClass?: string;
  totalMarks: number;
  timeLimitMinutes: number;
  sections: QuestionPaperSection[];
}

interface PdfQuestionPaperProps {
  data: QuestionPaperData;
  onBack?: () => void;
}

/**
 * Escapes characters for PDF string literals
 */
function escapePdfText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/[^\x20-\x7E\t\n]/g, ' ');
}

/**
 * Wraps text into lines that fit within maxChars width
 */
function wrapText(text: string, maxChars: number = 78): string[] {
  const result: string[] = [];
  const rawParagraphs = text.split('\n');

  for (const para of rawParagraphs) {
    if (!para.trim()) {
      result.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let currentLine = '';

    for (const w of words) {
      if (!currentLine) {
        currentLine = w;
      } else if (currentLine.length + 1 + w.length <= maxChars) {
        currentLine += ' ' + w;
      } else {
        result.push(currentLine);
        currentLine = w;
      }
    }
    if (currentLine) {
      result.push(currentLine);
    }
  }
  return result;
}

/**
 * Compiles canonical QuestionPaperData into a valid multi-page PDF Blob
 */
export function compileQuestionPaperToPdfBlob(data: QuestionPaperData): Blob {
  const pageHeight = 842;
  const margin = 48;

  interface PdfLine {
    text: string;
    font: 'F1' | 'F2'; // F1 = Helvetica, F2 = Helvetica-Bold
    size: number;
    indent?: number;
    spacingBefore?: number;
    spacingAfter?: number;
    alignRight?: boolean;
    rightText?: string;
  }

  const documentLines: PdfLine[] = [];

  // 1. Institutional Header
  documentLines.push({ text: 'CloudClass   |   Autonomous Examination Portal', font: 'F2', size: 10 });
  documentLines.push({ text: 'DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING', font: 'F2', size: 14, spacingBefore: 4 });
  documentLines.push({ text: 'End-Term Academic Examination · Academic Session 2026-2027', font: 'F1', size: 10, spacingBefore: 2, spacingAfter: 10 });

  // Course Details Table summary
  documentLines.push({
    text: `Course Code: ${data.courseCode}                    Time Allowed: ${data.timeLimitMinutes > 0 ? `${data.timeLimitMinutes} Minutes` : 'Untimed (No Limit)'}`,
    font: 'F2',
    size: 9.5,
    spacingBefore: 4,
  });
  documentLines.push({
    text: `Course Title: ${data.courseTitle.substring(0, 35)}      Maximum Marks: ${data.totalMarks} Marks`,
    font: 'F2',
    size: 9.5,
    spacingAfter: 8,
  });

  // General Instructions
  documentLines.push({ text: 'General Instructions:', font: 'F2', size: 9.5, spacingBefore: 4 });
  documentLines.push({ text: '1. Read each question carefully before attempting. Verify that all sections are legible.', font: 'F1', size: 8.5, indent: 8 });
  documentLines.push({ text: '2. Candidates must not possess unauthorized electronic communication devices or external notes.', font: 'F1', size: 8.5, indent: 8 });
  documentLines.push({ text: '3. Figures in brackets to the right indicate maximum marks for that question.', font: 'F1', size: 8.5, indent: 8 });
  documentLines.push({ text: '4. Clearly specify assumptions in descriptive, analytical, and architectural responses.', font: 'F1', size: 8.5, indent: 8, spacingAfter: 12 });

  // Exam Title
  documentLines.push({ text: data.title.toUpperCase(), font: 'F2', size: 12, spacingBefore: 6, spacingAfter: 10 });

  // Sections and Questions
  for (const sec of data.sections) {
    const compulsoryLabel = sec.isCompulsory !== false ? 'Compulsory (Attempt all questions)' : `Optional (Max ${sec.attemptLimit || sec.questions.length} questions)`;
    documentLines.push({
      text: `${sec.sectionTitle.toUpperCase()}   [${sec.sectionMarks} Marks]`,
      font: 'F2',
      size: 11,
      spacingBefore: 12,
    });
    if (sec.instructions) {
      documentLines.push({
        text: `Instructions: ${sec.instructions} (${compulsoryLabel})`,
        font: 'F1',
        size: 8.5,
        indent: 4,
        spacingAfter: 6,
      });
    }

    for (const q of sec.questions) {
      const qPrefix = `Q${q.questionOrder}. `;
      const wrappedQ = wrapText(q.questionText, 70);

      documentLines.push({
        text: qPrefix + (wrappedQ[0] || ''),
        font: 'F2',
        size: 9.5,
        spacingBefore: 8,
        rightText: `[${q.marks} Marks]`,
      });

      for (let i = 1; i < wrappedQ.length; i++) {
        documentLines.push({
          text: wrappedQ[i],
          font: 'F1',
          size: 9.5,
          indent: 16,
        });
      }

      if (q.instructions && q.instructions !== q.questionText) {
        documentLines.push({
          text: `(${q.instructions})`,
          font: 'F1',
          size: 8,
          indent: 16,
          spacingAfter: 2,
        });
      }

      // Options
      if (q.options && Array.isArray(q.options)) {
        for (let optIdx = 0; optIdx < q.options.length; optIdx++) {
          const opt = q.options[optIdx];
          const label = `(${String.fromCharCode(65 + optIdx)}) `;
          const wrappedOpt = wrapText(opt.text || '', 65);
          documentLines.push({
            text: label + (wrappedOpt[0] || ''),
            font: 'F1',
            size: 9,
            indent: 20,
          });
          for (let oi = 1; oi < wrappedOpt.length; oi++) {
            documentLines.push({
              text: wrappedOpt[oi],
              font: 'F1',
              size: 9,
              indent: 32,
            });
          }
        }
      }

      // Matching table
      if (q.questionType === 'match_following' && q.options?.pairs) {
        documentLines.push({ text: 'Column I                                Column II', font: 'F2', size: 8.5, indent: 20, spacingBefore: 3 });
        q.options.pairs.forEach((p: any, idx: number) => {
          documentLines.push({
            text: `(${idx + 1}) ${p.left.padEnd(35, ' ')} (${String.fromCharCode(65 + idx)}) ${p.right}`,
            font: 'F1',
            size: 8.5,
            indent: 20,
          });
        });
      }

      // Code block
      if (q.codeConfig?.starter_code) {
        const codeLines = q.codeConfig.starter_code.split('\n').slice(0, 8);
        documentLines.push({ text: '// Starter Code Block:', font: 'F2', size: 8, indent: 20, spacingBefore: 3 });
        for (const cl of codeLines) {
          documentLines.push({ text: cl.substring(0, 75), font: 'F1', size: 8, indent: 24 });
        }
      }
    }
  }

  // End of paper marker
  documentLines.push({
    text: '--- END OF EXAMINATION QUESTION PAPER ---',
    font: 'F2',
    size: 9,
    spacingBefore: 18,
  });

  // 2. Paginate document lines into page streams
  const pagesContent: string[] = [];
  let currentPageStream: string[] = [];
  let currentY = pageHeight - margin;

  function flushCurrentPage() {
    currentPageStream.push('ET');
    // Draw footer
    currentPageStream.push('BT\n/F1 8 Tf');
    currentPageStream.push(`1 0 0 1 ${margin} 30 Tm (${escapePdfText(`CloudClass Autonomous Portal · Course: ${data.courseCode} · Verified Academic Paper`)}) Tj`);
    currentPageStream.push('ET');
    pagesContent.push(currentPageStream.join('\n'));
    currentPageStream = [];
    currentY = pageHeight - margin;
  }

  currentPageStream.push('BT');

  for (const line of documentLines) {
    const lineHeight = line.size * 1.35;
    const spaceBefore = line.spacingBefore || 0;
    const spaceAfter = line.spacingAfter || 0;
    const totalNeeded = lineHeight + spaceBefore + spaceAfter;

    if (currentY - totalNeeded < margin + 25) {
      flushCurrentPage();
      currentPageStream.push('BT');
    }

    currentY -= spaceBefore;
    const fontTag = line.font === 'F2' ? '/F2' : '/F1';
    currentPageStream.push(`${fontTag} ${line.size} Tf`);

    const x = margin + (line.indent || 0);
    currentPageStream.push(`1 0 0 1 ${x} ${currentY.toFixed(1)} Tm (${escapePdfText(line.text)}) Tj`);

    if (line.rightText) {
      currentPageStream.push(`/F2 9 Tf`);
      currentPageStream.push(`1 0 0 1 ${595 - margin - 60} ${currentY.toFixed(1)} Tm (${escapePdfText(line.rightText)}) Tj`);
    }

    currentY -= (lineHeight + spaceAfter);
  }

  flushCurrentPage();

  // 3. Assemble PDF 1.4 objects
  const totalPages = pagesContent.length;
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];

  function appendObj(content: string) {
    offsets.push(pdf.length);
    pdf += content;
  }

  appendObj('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Pages root
  const pageObjIds: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    pageObjIds.push(3 + i);
  }
  const kidsStr = pageObjIds.map((id) => `${id} 0 R`).join(' ');
  appendObj(`2 0 obj\n<< /Type /Pages /Kids [${kidsStr}] /Count ${totalPages} >>\nendobj\n`);

  // Fonts at IDs: 3 + totalPages and 4 + totalPages
  const fontRegularId = 3 + totalPages;
  const fontBoldId = 4 + totalPages;
  const firstContentId = 5 + totalPages;

  // Page objects
  for (let i = 0; i < totalPages; i++) {
    const pId = pageObjIds[i];
    const cId = firstContentId + i;
    appendObj(
      `${pId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${cId} 0 R >>\nendobj\n`
    );
  }

  // Fonts
  appendObj(`${fontRegularId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  appendObj(`${fontBoldId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);

  // Content Streams
  for (let i = 0; i < totalPages; i++) {
    const cId = firstContentId + i;
    const stream = pagesContent[i];
    const byteLength = new TextEncoder().encode(stream).length;
    appendObj(`${cId} 0 obj\n<< /Length ${byteLength} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  const startxref = pdf.length;
  const totalObjects = 5 + totalPages + totalPages; // 1(catalog) + 1(pages) + totalPages(page) + 2(fonts) + totalPages(content)
  pdf += `xref\n0 ${totalObjects}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += String(off).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;

  return new Blob([pdf], { type: 'application/pdf' });
}

/**
 * Direct PDF download trigger for students and instructors
 */
export function downloadQuestionPaperPdf(data: QuestionPaperData, customFilename?: string): void {
  const blob = compileQuestionPaperToPdfBlob(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeCourse = (data.courseCode || 'COURSE').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeTitle = (data.title || 'Question_Paper').replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = customFilename || `${safeCourse}_${safeTitle}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const PdfQuestionPaper: React.FC<PdfQuestionPaperProps> = ({ data, onBack }) => {
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const handleDownloadPdf = () => {
    try {
      const blob = compileQuestionPaperToPdfBlob(data);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeCourse = (data.courseCode || 'COURSE').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeTitle = (data.title || 'Question_Paper').replace(/[^a-zA-Z0-9_-]/g, '_');
      a.href = url;
      a.download = `${safeCourse}_${safeTitle}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err: any) {
      alert(`Could not compile PDF: ${err.message}`);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Action Toolbar (hidden during print) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl glass-nav border border-border/80 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
          {onBack && (
            <Button variant="secondary" size="sm" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Back to Studio
            </Button>
          )}
          <div>
            <span className="text-xs font-mono uppercase text-text-muted font-bold">Academic Format Projection</span>
            <h2 className="text-sm font-semibold text-text-primary">Formal Institutional PDF Question Paper</h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {downloadSuccess && (
            <span className="text-xs font-mono text-success flex items-center gap-1 font-semibold animate-in fade-in">
              <CheckCircle className="w-3.5 h-3.5" /> PDF Downloaded
            </span>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadPdf}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Download PDF
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            Print Directly
          </Button>
        </div>
      </div>

      {/* Formal Academic Paper Sheet */}
      <div className="max-w-4xl mx-auto bg-white text-[#1C2D24] border border-[#AEB8A0]/40 rounded-xl shadow-lg p-8 sm:p-12 print:p-0 print:border-none print:shadow-none print:max-w-full">
        {/* Institutional Header */}
        <div className="border-b-2 border-[#344E41] pb-6 mb-8 text-center space-y-2">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="font-serif font-bold text-2xl text-[#344E41] tracking-tight">CloudClass</span>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded border border-[#344E41] text-[#344E41] font-bold">
              Autonomous Examination Portal
            </span>
          </div>
          <h1 className="font-serif text-xl sm:text-2xl font-bold uppercase tracking-wide text-[#1C2D24]">
            Department of Computer Science & Engineering
          </h1>
          <p className="font-sans text-sm font-semibold text-[#3B4D43]">
            End-Term Academic Examination · Academic Session 2026-2027
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-4 text-xs font-mono border-t border-[#AEB8A0]/30 mt-4 text-left">
            <div>
              <span className="text-gray-500 block">Course Code:</span>
              <span className="font-bold">{data.courseCode}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Course Title:</span>
              <span className="font-bold truncate block">{data.courseTitle}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Target Class:</span>
              <span className="font-bold truncate block">{data.targetClass || 'Undergraduate'}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Time Allowed:</span>
              <span className="font-bold">{data.timeLimitMinutes > 0 ? `${data.timeLimitMinutes} Minutes` : 'Untimed (Practice)'}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Maximum Marks:</span>
              <span className="font-bold">{data.totalMarks} Marks</span>
            </div>
          </div>

          <div className="mt-4 p-3 bg-gray-50 border border-gray-200 rounded text-left text-xs leading-relaxed text-gray-700">
            <span className="font-bold block text-gray-900 mb-0.5 font-mono">General Instructions:</span>
            <ol className="list-decimal pl-5 space-y-0.5">
              <li>Read each question carefully before attempting. Verify that all sections are legible.</li>
              <li>Candidates must not possess unauthorized electronic devices, calculators, or programmable watches.</li>
              <li>Figures in brackets to the right indicate full marks for that question.</li>
              <li>Clearly specify assumptions, if any, in descriptive and architectural responses.</li>
            </ol>
          </div>
        </div>

        {/* Paper Title */}
        <div className="text-center mb-8">
          <h2 className="font-serif font-bold text-lg text-[#344E41] underline underline-offset-4">
            {data.title}
          </h2>
        </div>

        {/* Sections and Questions */}
        <div className="space-y-8">
          {data.sections.map((section, sIdx) => (
            <div key={section.id || sIdx} className="space-y-4">
              {/* Section Header */}
              <div className="border-b border-[#344E41]/30 pb-2 flex items-center justify-between">
                <div>
                  <h3 className="font-serif font-bold text-base text-[#344E41] uppercase tracking-wide">
                    {section.sectionTitle}
                  </h3>
                  {section.instructions && (
                    <p className="text-xs italic text-gray-600 font-sans mt-0.5">
                      {section.instructions}
                      {section.isCompulsory === false && section.attemptLimit ? ` (Attempt any ${section.attemptLimit} questions)` : ' (Compulsory)'}
                    </p>
                  )}
                </div>
                <span className="font-mono font-bold text-xs bg-gray-100 px-2.5 py-1 rounded border border-gray-300">
                  [{section.sectionMarks} Marks]
                </span>
              </div>

              {/* Section Questions */}
              <div className="space-y-6 pt-1">
                {section.questions.map((q, qIdx) => (
                  <div key={q.id || qIdx} className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-bold font-mono text-sm text-[#344E41]">Q{q.questionOrder || qIdx + 1}.</span>
                        <div className="font-serif text-sm leading-relaxed text-gray-900 whitespace-pre-line">
                          {q.questionText}
                        </div>
                      </div>

                      {q.instructions && (
                        <p className="text-[11px] font-sans text-gray-500 italic pl-6">
                          ({q.instructions})
                        </p>
                      )}

                      {/* Render question options if MCQ */}
                      {q.options && Array.isArray(q.options) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6 pt-1">
                          {q.options.map((opt: any, optIdx: number) => {
                            const label = String.fromCharCode(65 + optIdx);
                            return (
                              <div key={opt.id || optIdx} className="flex items-start gap-2 text-xs text-gray-800">
                                <span className="font-bold font-mono">({label})</span>
                                <span>{opt.text}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Render matching pairs if match_following */}
                      {q.questionType === 'match_following' && q.options?.pairs && (
                        <div className="pl-6 pt-2 overflow-x-auto">
                          <table className="min-w-full text-xs border border-gray-300">
                            <thead>
                              <tr className="bg-gray-100 font-mono text-left">
                                <th className="p-2 border border-gray-300">Column I (Concept)</th>
                                <th className="p-2 border border-gray-300">Column II (Paradigm / Mechanism)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {q.options.pairs.map((p: any, idx: number) => (
                                <tr key={p.id || idx} className="border-t border-gray-300">
                                  <td className="p-2 border border-gray-300 font-medium">({idx + 1}) {p.left}</td>
                                  <td className="p-2 border border-gray-300">({String.fromCharCode(65 + idx)}) {p.right}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Code editor block */}
                      {q.codeConfig?.starter_code && (
                        <div className="pl-6 pt-1">
                          <pre className="p-3 bg-gray-100 border border-gray-300 rounded font-mono text-[11px] text-gray-800 overflow-x-auto">
                            {q.codeConfig.starter_code}
                          </pre>
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 pt-0.5">
                      <span className="font-mono text-xs font-bold text-gray-600">
                        [{q.marks}]
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Paper Footer */}
        <div className="border-t border-gray-300 pt-6 mt-12 text-center text-xs font-mono text-gray-500 flex items-center justify-between">
          <span>End of Question Paper · CloudClass @AgenXAI_Corp.</span>
          <span>Verified Canonical Projection</span>
        </div>
      </div>
    </div>
  );
};
