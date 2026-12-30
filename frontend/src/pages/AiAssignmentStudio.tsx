import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  FileText,
  Upload,
  CheckCircle,
  Plus,
  Trash2,
  RefreshCw,
  Printer,
  Layers,
  Sliders,
  CheckSquare,
  Shield,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '../components/ui/Button.js';
import { api } from '../lib/api.js';
import { MockCourse } from '../lib/mockData.js';
import { PdfQuestionPaper, QuestionPaperData } from '../components/domain/PdfQuestionPaper.js';

interface AiAssignmentStudioProps {
  courses: MockCourse[];
  teacherEmail?: string;
  initialDraftId?: string | null;
  onNavigateHome?: () => void;
  onRefreshData?: () => void;
}

interface ReferenceItem {
  id: string;
  title: string;
  filename: string;
  fileSizeBytes: number;
  fileType: string;
  sha256Hash: string;
  extractedText: string;
  conceptSummary: string;
  status: string;
  createdAt: string;
}

interface QuestionItem {
  id?: string;
  questionOrder: number;
  questionType: string;
  questionText: string;
  instructions?: string;
  marks: number;
  negativeMarks?: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topicTags?: string[];
  options?: any;
  answerKey?: any;
  markingRubric?: string;
  sourceCitation?: {
    document_id: string;
    filename: string;
    page_number: number;
    context: string;
  };
  codeConfig?: {
    language: string;
    starter_code: string;
  } | null;
}

interface SectionItem {
  id?: string;
  sectionTitle: string;
  instructions?: string;
  sectionOrder: number;
  sectionMarks: number;
  isCompulsory: boolean;
  attemptLimit?: number | null;
  questions: QuestionItem[];
}

export const TARGET_CLASSES = [
  { id: 'class_1_2', label: 'Class 1 – 2 (Primary / Foundational Stage - Ages 6–8)' },
  { id: 'class_3_5', label: 'Class 3 – 5 (Preparatory Stage / Elementary - Ages 8–11)' },
  { id: 'class_6_8', label: 'Class 6 – 8 (Middle School / Junior)' },
  { id: 'class_9_10', label: 'Class 9 – 10 (Secondary Education)' },
  { id: 'class_11_12', label: 'Class 11 – 12 (Higher Secondary / Pre-Univ)' },
  { id: 'undergrad_lower', label: 'Undergraduate (1st – 2nd Year)' },
  { id: 'undergrad_upper', label: 'Undergraduate (3rd – 4th Year / Senior)' },
  { id: 'postgrad', label: 'Postgraduate / Master\'s / Ph.D.' },
  { id: 'professional', label: 'Professional / Industry Certification' },
];

export const QUESTION_TYPES = [
  { id: 'mcq_single', label: 'MCQ (Single Choice)' },
  { id: 'mcq_multiple', label: 'MCQ (Multiple Answers)' },
  { id: 'true_false', label: 'True / False' },
  { id: 'fill_blank', label: 'Fill in the Blank' },
  { id: 'short_answer', label: 'Short Answer' },
  { id: 'long_answer', label: 'Long Answer / Essay' },
  { id: 'code_editor', label: 'Code Implementation' },
  { id: 'numerical', label: 'Numerical Value' },
  { id: 'assertion_reason', label: 'Assertion & Reasoning' },
  { id: 'match_following', label: 'Match the Following' },
];

export interface InitialSectionConfig {
  id: string;
  title: string;
  questionCount: number;
  isCompulsory: boolean;
  attemptLimit?: number | null;
}

export const AiAssignmentStudio: React.FC<AiAssignmentStudioProps> = ({
  courses,
  initialDraftId,
  onNavigateHome,
  onRefreshData,
}) => {
  // Navigation & Sub-views
  const [activeTab, setActiveTab] = useState<'builder' | 'materials' | 'pdf_preview'>('builder');

  // Editing existing draft state
  const [editingDraftId, setEditingDraftId] = useState<string | null>(initialDraftId || null);

  // Reference materials state
  const [referenceMaterials, setReferenceMaterials] = useState<ReferenceItem[]>([]);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [isUploadingMaterial, setIsUploadingMaterial] = useState(false);
  const [inspectingMaterial, setInspectingMaterial] = useState<ReferenceItem | null>(null);

  // Generation controls state
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>(courses[0]?.code || 'CCP-401');
  const [assignmentTitle, setAssignmentTitle] = useState('Assessment: Cloud Architecture & Security Governance');
  const [topicFocus, setTopicFocus] = useState('VPC Peering, Stateful Security Groups, IAM Policies');
  const [targetClass, setTargetClass] = useState<string>('undergrad_lower');
  const [bloomsLevel, setBloomsLevel] = useState<'conceptual' | 'application' | 'analytical' | 'evaluative'>('application');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [deliveryMode, setDeliveryMode] = useState<'interactive' | 'pdf'>('interactive');
  const [courseworkType, setCourseworkType] = useState<'assignment' | 'exam'>('assignment');
  const [isTimed, setIsTimed] = useState<boolean>(false);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);

  // Pre-generation Section Architecture configuration
  const [initialSectionsConfig, setInitialSectionsConfig] = useState<InitialSectionConfig[]>([
    {
      id: 'sec-init-1',
      title: 'Section A: Objective & Foundation Principles',
      questionCount: 5,
      isCompulsory: true,
      attemptLimit: null,
    },
    {
      id: 'sec-init-2',
      title: 'Section B: Analytical Design & Code Synthesis',
      questionCount: 3,
      isCompulsory: false,
      attemptLimit: 2,
    },
  ]);

  // Assignment Canonical Tree State
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [regeneratingQuestionId, setRegeneratingQuestionId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [successModal, setSuccessModal] = useState<{
    isOpen: boolean;
    status: 'draft' | 'published';
    title: string;
    courseCode: string;
    totalMarks: number;
    deliveryMode: string;
    courseworkType: string;
  } | null>(null);

  // Load existing reference materials
  const loadReferenceMaterials = async () => {
    try {
      const materials = await api.getReferenceMaterials();
      setReferenceMaterials(materials);
      if (materials.length > 0 && selectedMaterialIds.length === 0) {
        setSelectedMaterialIds([materials[0].id]);
      }
    } catch (err) {
      console.warn('Could not load reference materials from server:', err);
    }
  };

  // Restore canonical draft into AI studio if initialDraftId is provided
  useEffect(() => {
    if (!initialDraftId) return;
    const loadDraft = async () => {
      try {
        const canonical = await api.getCanonicalAssignment(initialDraftId);
        if (!canonical) return;
        setEditingDraftId(canonical.id);
        setAssignmentTitle(canonical.title || '');
        if (canonical.courseCode) setSelectedCourseCode(canonical.courseCode);
        if (canonical.courseworkType) setCourseworkType(canonical.courseworkType);
        setIsTimed(Boolean(canonical.isTimed));
        setTimeLimitMinutes(canonical.timeLimitMinutes || 0);
        if (canonical.deliveryMode) setDeliveryMode(canonical.deliveryMode);

        if (canonical.sections && Array.isArray(canonical.sections)) {
          const loadedSections: SectionItem[] = canonical.sections.map((s: any, sIdx: number) => ({
            id: s.id || ('sec-' + Math.random().toString(36).substring(2, 8)),
            sectionTitle: s.sectionTitle || s.section_title || `Section ${sIdx + 1}`,
            instructions: s.instructions || '',
            sectionOrder: s.sectionOrder || s.section_order || (sIdx + 1),
            sectionMarks: s.sectionMarks || s.section_marks || 0,
            isCompulsory: Boolean(s.isCompulsory ?? s.is_compulsory),
            attemptLimit: s.attemptLimit ?? s.attempt_limit ?? null,
            questions: (s.questions || []).map((q: any, qIdx: number) => ({
              id: q.id || ('q-' + Math.random().toString(36).substring(2, 8)),
              questionOrder: q.questionOrder || q.question_order || (qIdx + 1),
              questionType: q.questionType || q.question_type || 'short_answer',
              questionText: q.questionText || q.question_text || '',
              instructions: q.instructions || '',
              marks: q.marks || 1,
              negativeMarks: q.negativeMarks ?? q.negative_marks ?? 0,
              difficulty: q.difficulty || 'medium',
              topicTags: q.topicTags || q.topic_tags || [],
              options: q.options || null,
              answerKey: q.answerKey || q.answer_key || null,
              markingRubric: q.markingRubric || q.marking_rubric || '',
              sourceCitation: q.sourceCitation || q.source_citation || null,
              codeConfig: q.codeConfig || q.code_config || null,
            })),
          }));
          setSections(loadedSections);
        }
        setSaveStatus(`Restored draft: "${canonical.title}"`);
      } catch (err: any) {
        console.error('Failed to load canonical draft into AI studio:', err);
      }
    };
    loadDraft();
  }, [initialDraftId]);

  useEffect(() => {
    loadReferenceMaterials();
  }, []);

  // Upload reference document handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingMaterial(true);
    setSaveStatus(null);
    try {
      const selectedCourse = courses.find((c) => c.code === selectedCourseCode);
      const created = await api.uploadReferenceMaterial(file, selectedCourse?.code, file.name);
      setReferenceMaterials((prev) => [created, ...prev]);
      setSelectedMaterialIds((prev) => [...prev, created.id]);
      setSaveStatus(`Document "${file.name}" indexed and verified with SHA-256 hash.`);
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setIsUploadingMaterial(false);
    }
  };

  // Generate grounded assignment using AI
  const handleGenerateAssessment = async () => {
    setIsGenerating(true);
    setSaveStatus(null);
    try {
      const selectedCourse = courses.find((c) => c.code === selectedCourseCode);
      const effectiveTime = courseworkType === 'assignment' ? 0 : (isTimed ? (timeLimitMinutes || 45) : 0);
      const generated = await api.generateAssignment({
        courseId: selectedCourse?.code || 'CCP-401',
        title: assignmentTitle,
        topic: topicFocus,
        targetClass,
        referenceMaterialIds: selectedMaterialIds,
        sectionsConfig: initialSectionsConfig,
        bloomsTaxonomy: bloomsLevel,
        difficulty,
        deliveryMode,
        timeLimitMinutes: effectiveTime,
      });

      setAssignmentTitle(generated.title);
      if (courseworkType === 'assignment') {
        setIsTimed(false);
        setTimeLimitMinutes(0);
      } else if (typeof generated.time_limit_minutes === 'number') {
        if (generated.time_limit_minutes > 0) {
          setIsTimed(true);
          setTimeLimitMinutes(generated.time_limit_minutes);
        } else {
          setIsTimed(false);
        }
      }
      setDeliveryMode(generated.delivery_mode || 'interactive');

      const mappedSections: SectionItem[] = generated.sections.map((s: any, sIdx: number) => ({
        id: 'sec-' + Math.random().toString(36).substring(2, 8),
        sectionTitle: s.section_title,
        instructions: s.instructions,
        sectionOrder: sIdx + 1,
        sectionMarks: s.section_marks,
        isCompulsory: Boolean(s.is_compulsory),
        attemptLimit: s.attempt_limit,
        questions: s.questions.map((q: any, qIdx: number) => ({
          id: 'q-' + Math.random().toString(36).substring(2, 8),
          questionOrder: qIdx + 1,
          questionType: q.question_type,
          questionText: q.question_text,
          instructions: q.instructions,
          marks: q.marks,
          negativeMarks: q.negative_marks || 0,
          difficulty: q.difficulty || 'medium',
          topicTags: q.topic_tags || [],
          options: q.options,
          answerKey: q.answer_key,
          markingRubric: q.marking_rubric,
          sourceCitation: q.source_citation,
          codeConfig: q.code_config,
        })),
      }));

      setSections(mappedSections);
      setSaveStatus('AI Grounded Assessment synthesized successfully with source citations.');
    } catch (err: any) {
      alert(`Generation failed: ${err.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  // Refine assessment iteratively with AI instruction prompt
  const handleRefineWithAi = async (customPrompt?: string) => {
    const promptToUse = customPrompt || revisionPrompt.trim();
    if (!promptToUse) {
      alert('Please enter your revision instructions (e.g., "Make Section B questions more advanced", "Add coding questions").');
      return;
    }

    setIsRefining(true);
    setSaveStatus(null);
    try {
      const currentPayload = {
        title: assignmentTitle,
        description: `Grounded coursework on ${topicFocus}`,
        course_id: selectedCourseCode,
        delivery_mode: deliveryMode,
        total_marks: sections.reduce((acc, s) => acc + s.questions.reduce((qAcc, q) => qAcc + q.marks, 0), 0),
        passing_marks: Math.round(sections.reduce((acc, s) => acc + s.questions.reduce((qAcc, q) => qAcc + q.marks, 0), 0) * 0.5),
        time_limit_minutes: courseworkType === 'assignment' ? 0 : (isTimed ? timeLimitMinutes : 0),
        target_class: targetClass,
        sections: sections.map((s) => ({
          section_title: s.sectionTitle,
          instructions: s.instructions,
          section_marks: s.sectionMarks,
          is_compulsory: s.isCompulsory,
          attempt_limit: s.attemptLimit,
          questions: s.questions.map((q) => ({
            question_type: q.questionType,
            question_text: q.questionText,
            instructions: q.instructions,
            marks: q.marks,
            negative_marks: q.negativeMarks || 0,
            difficulty: q.difficulty,
            topic_tags: q.topicTags || [],
            options: q.options,
            answer_key: q.answerKey,
            marking_rubric: q.markingRubric,
            source_citation: q.sourceCitation,
            code_config: q.codeConfig,
          })),
        })),
      };

      const refined = await api.refineAssignment({
        currentAssignment: currentPayload,
        revisionInstructions: promptToUse,
        courseId: selectedCourseCode,
        targetClass,
        topic: topicFocus,
      });

      if (refined.title) setAssignmentTitle(refined.title);
      if (Array.isArray(refined.sections)) {
        const mappedSections: SectionItem[] = refined.sections.map((s: any, sIdx: number) => ({
          id: 'sec-' + Math.random().toString(36).substring(2, 8),
          sectionTitle: s.section_title,
          instructions: s.instructions,
          sectionOrder: sIdx + 1,
          sectionMarks: s.section_marks,
          isCompulsory: Boolean(s.is_compulsory),
          attemptLimit: s.attempt_limit,
          questions: (s.questions || []).map((q: any, qIdx: number) => ({
            id: 'q-' + Math.random().toString(36).substring(2, 8),
            questionOrder: qIdx + 1,
            questionType: q.question_type,
            questionText: q.question_text,
            instructions: q.instructions,
            marks: q.marks,
            negativeMarks: q.negative_marks || 0,
            difficulty: q.difficulty || 'medium',
            topicTags: q.topic_tags || [],
            options: q.options,
            answerKey: q.answer_key,
            markingRubric: q.marking_rubric,
            sourceCitation: q.source_citation,
            codeConfig: q.code_config,
          })),
        }));
        setSections(mappedSections);
      }

      setSaveStatus(`Assessment refined with AI instructions: "${promptToUse}"`);
      setRevisionPrompt('');
    } catch (err: any) {
      alert(`Refinement failed: ${err.message}`);
    } finally {
      setIsRefining(false);
    }
  };

  // Change question archetype dynamically and adapt schema cleanly
  const handleQuestionTypeChange = (sectionId: string, questionId: string, newType: string) => {
    setSections((prevSections) =>
      prevSections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          questions: sec.questions.map((q) => {
            if (q.id !== questionId) return q;

            let updatedOptions = q.options;
            let updatedAnswerKey = q.answerKey || {};
            let updatedCodeConfig = q.codeConfig;
            let updatedRubric = q.markingRubric;

            if (newType === 'true_false') {
              updatedOptions = [
                { id: 'true', text: 'True' },
                { id: 'false', text: 'False' },
              ];
              updatedAnswerKey = { correctOptionId: 'true' };
              updatedCodeConfig = null;
            } else if (newType === 'mcq_single') {
              if (!Array.isArray(updatedOptions) || updatedOptions.length < 2) {
                updatedOptions = [
                  { id: 'opt-a', text: 'Option A description' },
                  { id: 'opt-b', text: 'Option B description' },
                  { id: 'opt-c', text: 'Option C description' },
                  { id: 'opt-d', text: 'Option D description' },
                ];
              }
              updatedAnswerKey = { correctOptionId: updatedOptions[0]?.id || 'opt-a' };
              updatedCodeConfig = null;
            } else if (newType === 'mcq_multiple') {
              if (!Array.isArray(updatedOptions) || updatedOptions.length < 2) {
                updatedOptions = [
                  { id: 'opt-a', text: 'Option A description' },
                  { id: 'opt-b', text: 'Option B description' },
                  { id: 'opt-c', text: 'Option C description' },
                  { id: 'opt-d', text: 'Option D description' },
                ];
              }
              const firstId = updatedOptions[0]?.id || 'opt-a';
              updatedAnswerKey = { correctOptionIds: [firstId] };
              updatedCodeConfig = null;
            } else if (newType === 'fill_blank' || newType === 'one_word') {
              updatedOptions = null;
              updatedAnswerKey = { acceptedAnswers: ['canonical answer'] };
              updatedCodeConfig = null;
            } else if (newType === 'code_editor') {
              updatedOptions = null;
              updatedCodeConfig = {
                language: 'python',
                starter_code: '# Complete your solution below\ndef solution():\n    pass\n',
              };
            } else if (newType === 'numerical') {
              updatedOptions = null;
              updatedAnswerKey = { correctValue: 0, marginOfError: 0 };
              updatedCodeConfig = null;
            } else if (newType === 'short_answer' || newType === 'long_answer' || newType === 'descriptive_essay') {
              updatedOptions = null;
              updatedRubric = q.markingRubric || 'Evaluate technical accuracy, syllabus concepts, and clear terminology.';
              updatedCodeConfig = null;
            }

            return {
              ...q,
              questionType: newType,
              options: updatedOptions,
              answerKey: updatedAnswerKey,
              codeConfig: updatedCodeConfig,
              markingRubric: updatedRubric,
            };
          }),
        };
      })
    );
  };

  // Regenerate a single question without mutating other questions
  const handleRegenerateQuestion = async (sectionId: string, question: QuestionItem) => {
    setRegeneratingQuestionId(question.id || 'current');
    try {
      const regenerated = await api.regenerateQuestion({
        questionType: question.questionType,
        topic: topicFocus,
        difficulty,
        referenceMaterialIds: selectedMaterialIds,
      });

      setSections((prev) =>
        prev.map((sec) => {
          if (sec.id !== sectionId) return sec;
          return {
            ...sec,
            questions: sec.questions.map((q) => {
              if (q.id !== question.id) return q;
              return {
                ...q,
                questionText: regenerated.question_text,
                instructions: regenerated.instructions,
                options: regenerated.options,
                answerKey: regenerated.answer_key,
                markingRubric: regenerated.marking_rubric,
                sourceCitation: regenerated.source_citation,
                codeConfig: regenerated.code_config,
              };
            }),
          };
        })
      );
    } catch (err: any) {
      alert(`Question regeneration failed: ${err.message}`);
    } finally {
      setRegeneratingQuestionId(null);
    }
  };

  // Toggle section compulsory state
  const handleToggleSectionCompulsory = (sectionId: string) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== sectionId) return s;
        const nextCompulsory = !s.isCompulsory;
        const defaultLimit = Math.max(1, s.questions.length - 1);
        return {
          ...s,
          isCompulsory: nextCompulsory,
          attemptLimit: nextCompulsory ? null : (s.attemptLimit || defaultLimit),
          instructions: nextCompulsory
            ? 'Attempt all questions in this section.'
            : `Attempt any ${s.attemptLimit || defaultLimit} of ${s.questions.length} questions in this section.`,
        };
      })
    );
  };

  // Add a new section manually
  const handleAddSection = () => {
    const newSectionOrder = sections.length + 1;
    const newSection: SectionItem = {
      id: 'sec-' + Math.random().toString(36).substring(2, 8),
      sectionTitle: `Section ${String.fromCharCode(64 + newSectionOrder)}: Advanced Exploration`,
      instructions: 'Attempt all questions in this section.',
      sectionOrder: newSectionOrder,
      sectionMarks: 10,
      isCompulsory: true,
      questions: [],
    };
    setSections([...sections, newSection]);
  };

  // Add question to section manually
  const handleAddQuestionToSection = (sectionId: string) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const newOrder = sec.questions.length + 1;
        const newQ: QuestionItem = {
          id: 'q-' + Math.random().toString(36).substring(2, 8),
          questionOrder: newOrder,
          questionType: 'mcq_single',
          questionText: 'New question statement...',
          marks: 4,
          negativeMarks: 0,
          difficulty: 'medium',
          options: [
            { id: 'opt-a', text: 'Option A statement' },
            { id: 'opt-b', text: 'Option B statement' },
            { id: 'opt-c', text: 'Option C statement' },
            { id: 'opt-d', text: 'Option D statement' },
          ],
          answerKey: { correctOptionId: 'opt-a' },
          markingRubric: 'Full marks for selecting Option A.',
        };
        return {
          ...sec,
          questions: [...sec.questions, newQ],
        };
      })
    );
  };

  // Delete question
  const handleDeleteQuestion = (sectionId: string, questionId?: string) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          questions: sec.questions.filter((q) => q.id !== questionId),
        };
      })
    );
  };

  // Delete section
  const handleDeleteSection = (sectionId?: string) => {
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
  };

  // Save canonical assignment draft or publish
  const handleSaveAssignment = async (status: 'draft' | 'published') => {
    if (!assignmentTitle.trim()) {
      alert('Please enter an assignment title');
      return;
    }
    const totalMarks = sections.reduce(
      (secAcc, s) => secAcc + s.questions.reduce((qAcc, q) => qAcc + q.marks, 0),
      0
    );

    const effectiveTimeLimit = courseworkType === 'assignment' ? 0 : (isTimed ? timeLimitMinutes : 0);

    const payload = {
      id: editingDraftId || undefined,
      courseCode: selectedCourseCode,
      title: assignmentTitle,
      description: `Grounded coursework on ${topicFocus}. Delivery Mode: ${deliveryMode}.`,
      deadlineAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      totalMarks,
      maxMarks: totalMarks,
      passingMarks: Math.round(totalMarks * 0.5),
      timeLimitMinutes: effectiveTimeLimit,
      isTimed: courseworkType === 'exam' && isTimed,
      courseworkType,
      deliveryMode,
      status,
      sections: sections.map((s, sIdx) => ({
        id: s.id,
        section_title: s.sectionTitle,
        sectionTitle: s.sectionTitle,
        instructions: s.instructions,
        section_order: s.sectionOrder || (sIdx + 1),
        sectionOrder: s.sectionOrder || (sIdx + 1),
        section_marks: s.sectionMarks,
        sectionMarks: s.sectionMarks,
        is_compulsory: s.isCompulsory,
        isCompulsory: s.isCompulsory,
        attempt_limit: s.attemptLimit,
        attemptLimit: s.attemptLimit,
        questions: s.questions.map((q, qIdx) => ({
          id: q.id,
          question_order: q.questionOrder || (qIdx + 1),
          questionOrder: q.questionOrder || (qIdx + 1),
          question_type: q.questionType,
          questionType: q.questionType,
          question_text: q.questionText,
          questionText: q.questionText,
          instructions: q.instructions,
          marks: q.marks,
          negative_marks: q.negativeMarks || 0,
          negativeMarks: q.negativeMarks || 0,
          difficulty: q.difficulty,
          topic_tags: q.topicTags || [],
          options: q.options,
          answer_key: q.answerKey,
          answerKey: q.answerKey,
          marking_rubric: q.markingRubric,
          markingRubric: q.markingRubric,
          source_citation: q.sourceCitation,
          code_config: q.codeConfig,
        })),
      })),
    };

    try {
      await api.saveCanonicalAssignment(payload);
      setSaveStatus(`Assignment ${status === 'published' ? 'published to students' : 'saved as draft'}!`);
      if (onRefreshData) onRefreshData();
      setSuccessModal({
        isOpen: true,
        status,
        title: assignmentTitle,
        courseCode: selectedCourseCode,
        totalMarks,
        deliveryMode,
        courseworkType,
      });
    } catch (err: any) {
      alert(`Save failed: ${err.message}`);
    }
  };

  const selectedCourse = courses.find((c) => c.code === selectedCourseCode);

  // Question paper projection data
  const questionPaperData: QuestionPaperData = {
    courseCode: selectedCourseCode,
    courseTitle: selectedCourse?.title || 'Cloud Computing Practitioner',
    title: assignmentTitle,
    targetClass: TARGET_CLASSES.find((c) => c.id === targetClass)?.label || targetClass,
    totalMarks: sections.reduce(
      (secAcc, s) => secAcc + s.questions.reduce((qAcc, q) => qAcc + q.marks, 0),
      0
    ),
    timeLimitMinutes: courseworkType === 'assignment' ? 0 : (isTimed ? timeLimitMinutes : 0),
    sections: sections.map((s) => ({
      ...s,
      questions: s.questions.map((q) => ({
        id: q.id,
        questionOrder: q.questionOrder,
        questionType: q.questionType,
        questionText: q.questionText,
        instructions: q.instructions,
        marks: q.marks,
        options: q.options,
        codeConfig: q.codeConfig || undefined,
      })),
    })),
  };

  if (activeTab === 'pdf_preview') {
    return (
      <PdfQuestionPaper
        data={questionPaperData}
        onBack={() => setActiveTab('builder')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Studio Control Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl glass-nav border border-border/80 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-signal/15 dark:bg-lavender/20 border border-signal/30 flex items-center justify-center text-signal dark:text-lavender">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-serif font-bold text-text-primary tracking-tight">
                AI Assignment Studio
              </h1>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold bg-signal/15 text-signal dark:bg-lavender/20 dark:text-lavender border border-signal/30">
                Grounded 2.0
              </span>
            </div>
            <p className="text-xs text-text-secondary">
              Canonical Multi-Section Builder · 12 Question Archetypes · Lossless PDF ↔ Online Conversion
            </p>
          </div>
        </div>

        {/* View Switcher Capsule & Back Navigation */}
        <div className="flex items-center gap-2">
          {onNavigateHome && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={onNavigateHome}
              className="text-xs"
            >
              Back
            </Button>
          )}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface/80 border border-border/80">
            <button
              onClick={() => setActiveTab('builder')}
              className={clsx(
                'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all',
                activeTab === 'builder'
                  ? 'bg-forest text-cream dark:bg-lavender dark:text-forest shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Assignment Builder</span>
            </button>

            <button
              onClick={() => setActiveTab('materials')}
              className={clsx(
                'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all',
                activeTab === 'materials'
                  ? 'bg-forest text-cream dark:bg-lavender dark:text-forest shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              )}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Reference Library ({referenceMaterials.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('pdf_preview')}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-text-secondary hover:text-text-primary"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF Question Paper</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editing Canonical Draft Alert Banner */}
      {editingDraftId && (
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-forest/10 dark:bg-lavender/15 border border-forest/20 dark:border-lavender/30 text-xs font-mono animate-in fade-in">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-forest dark:text-lavender shrink-0" />
            <span className="font-semibold text-text-primary">
              Editing Canonical Draft: <span className="underline">{assignmentTitle}</span> (ID: {editingDraftId})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingDraftId(null);
              setAssignmentTitle('Assessment: Cloud Architecture & Security Governance');
              setSaveStatus(null);
            }}
            className="text-[11px] underline text-text-muted hover:text-text-primary cursor-pointer"
          >
            Create as New Coursework Instead
          </button>
        </div>
      )}

      {saveStatus && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-signal/10 border border-signal/30 text-xs font-medium text-text-primary animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-signal shrink-0" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* Main Studio Work Area */}
      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Generation Controls (Cols 1-4) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="p-5 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <div className="flex items-center gap-2 text-xs font-mono uppercase font-bold text-text-muted">
                  <Sliders className="w-4 h-4" />
                  <span>Generation Parameters</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-border font-semibold">
                  Grounded
                </span>
              </div>

              {/* Coursework Type Selector (Test vs Assignment) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary block">Coursework Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCourseworkType('assignment');
                      setIsTimed(false);
                      setTimeLimitMinutes(0);
                      if (assignmentTitle.startsWith('Examination:')) {
                        setAssignmentTitle(assignmentTitle.replace('Examination:', 'Assignment:'));
                      }
                    }}
                    className={clsx(
                      'py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-center',
                      courseworkType === 'assignment'
                        ? 'bg-signal/20 border-signal text-text-primary shadow-xs'
                        : 'bg-surface border-border text-text-muted hover:text-text-primary'
                    )}
                  >
                    Assignment
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCourseworkType('exam');
                      setIsTimed(true);
                      if (!timeLimitMinutes || timeLimitMinutes === 0) setTimeLimitMinutes(45);
                      if (assignmentTitle.startsWith('Assignment:')) {
                        setAssignmentTitle(assignmentTitle.replace('Assignment:', 'Examination:'));
                      }
                    }}
                    className={clsx(
                      'py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-center',
                      courseworkType === 'exam'
                        ? 'bg-signal/20 border-signal text-text-primary shadow-xs'
                        : 'bg-surface border-border text-text-muted hover:text-text-primary'
                    )}
                  >
                    Test / Exam
                  </button>
                </div>
              </div>

              {/* Target Student Class (Age & Grade Calibration) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-text-primary block">Target Student Class</label>
                  <span className="text-[10px] font-mono text-signal font-medium">Age Appropriate</span>
                </div>
                <select
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none"
                >
                  {TARGET_CLASSES.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Course Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary block">Target Course</label>
                <select
                  value={selectedCourseCode}
                  onChange={(e) => setSelectedCourseCode(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assignment Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary block">Title</label>
                <input
                  type="text"
                  value={assignmentTitle}
                  onChange={(e) => setAssignmentTitle(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none"
                  placeholder="e.g. Assessment 1: Cloud Architecture"
                />
              </div>

              {/* Topic & Concept Focus (The Syllabus Core) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-text-primary block">Core Concept Focus (Syllabus Core)</label>
                  <span className="text-[10px] font-mono text-signal font-semibold">Curriculum Base</span>
                </div>
                <input
                  type="text"
                  value={topicFocus}
                  onChange={(e) => setTopicFocus(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none"
                  placeholder="e.g. VPC Peering, NAT Gateways, IAM condition keys, digital art, etc."
                />
                <p className="text-[10px] text-text-muted">
                  The syllabus focus and your selected documents form the core foundation for generating the assignment.
                </p>
              </div>

              {/* Bloom's Taxonomy & Difficulty */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary block">Bloom's Level</label>
                  <select
                    value={bloomsLevel}
                    onChange={(e) => setBloomsLevel(e.target.value as any)}
                    className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none capitalize"
                  >
                    <option value="conceptual">Conceptual</option>
                    <option value="application">Application</option>
                    <option value="analytical">Analytical</option>
                    <option value="evaluative">Evaluative</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary block">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as any)}
                    className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none capitalize"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              {/* Delivery Mode & Time Allowed with Timed vs Untimed Toggle */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary block">Delivery Mode</label>
                  <select
                    value={deliveryMode}
                    onChange={(e) => setDeliveryMode(e.target.value as any)}
                    className="w-full text-xs p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none"
                  >
                    <option value="interactive">Interactive Online</option>
                    <option value="pdf">Downloadable PDF</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary block">Time Limit</label>
                  {courseworkType === 'assignment' ? (
                    <div
                      className="px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono font-medium text-text-muted flex items-center gap-1.5 shadow-xs"
                      title="Assignments are untimed self-paced practice"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Untimed (Practice Mode)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsTimed(!isTimed)}
                        className={clsx(
                          'px-2 py-2 rounded-lg text-[11px] font-mono font-semibold border transition-all shrink-0',
                          isTimed
                            ? 'bg-signal/20 border-signal text-text-primary'
                            : 'bg-surface border-border text-text-muted'
                        )}
                        title="Toggle timed vs untimed"
                      >
                        {isTimed ? 'Timed' : 'Untimed'}
                      </button>
                      {isTimed ? (
                        <input
                          type="number"
                          value={timeLimitMinutes || 45}
                          onChange={(e) => setTimeLimitMinutes(parseInt(e.target.value, 10) || 45)}
                          className="w-full text-xs p-2 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none"
                          min={5}
                          max={300}
                          placeholder="Mins"
                        />
                      ) : (
                        <span className="text-[11px] font-mono text-text-muted py-2">No Limit</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Section Architecture Controls (Pre-Generation) */}
              <div className="space-y-2.5 pt-3 border-t border-border/60">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-semibold text-text-primary block">Section Architecture</label>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface border border-border font-semibold">
                      {initialSectionsConfig.length} {initialSectionsConfig.length === 1 ? 'Section' : 'Sections'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextSecOrder = initialSectionsConfig.length + 1;
                      const nextLetter = String.fromCharCode(64 + nextSecOrder);
                      setInitialSectionsConfig([
                        ...initialSectionsConfig,
                        {
                          id: 'sec-init-' + Date.now(),
                          title: `Section ${nextLetter}: Applied Practice & Synthesis`,
                          questionCount: 3,
                          isCompulsory: true,
                          attemptLimit: null,
                        },
                      ]);
                    }}
                    className="text-[11px] font-semibold text-signal hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Section
                  </button>
                </div>

                <div className="space-y-2">
                  {initialSectionsConfig.map((sec, idx) => (
                    <div key={sec.id} className="p-2.5 rounded-xl bg-bg border border-border/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setInitialSectionsConfig((prev) =>
                              prev.map((s) => (s.id === sec.id ? { ...s, title: val } : s))
                            );
                          }}
                          className="flex-1 text-xs font-semibold bg-surface px-2 py-1 rounded border border-border/60 text-text-primary outline-none focus:border-signal"
                          placeholder={`Section ${String.fromCharCode(65 + idx)} title...`}
                        />
                        {initialSectionsConfig.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setInitialSectionsConfig((prev) => prev.filter((s) => s.id !== sec.id));
                            }}
                            className="text-text-muted hover:text-danger p-1"
                            title="Remove Section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 bg-surface px-2 py-1 rounded border border-border/60">
                          <span className="text-text-muted shrink-0">Questions:</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={sec.questionCount}
                            onChange={(e) => {
                              const val = Math.max(1, parseInt(e.target.value) || 1);
                              setInitialSectionsConfig((prev) =>
                                prev.map((s) => (s.id === sec.id ? { ...s, questionCount: val } : s))
                              );
                            }}
                            className="w-10 bg-transparent text-center font-bold font-mono text-text-primary outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setInitialSectionsConfig((prev) =>
                              prev.map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      isCompulsory: !s.isCompulsory,
                                      attemptLimit: !s.isCompulsory ? null : Math.max(1, s.questionCount - 1),
                                    }
                                  : s
                              )
                            );
                          }}
                          className={clsx(
                            'px-2 py-1 rounded border text-[11px] font-semibold text-center transition-all',
                            sec.isCompulsory
                              ? 'bg-signal/15 border-signal text-text-primary font-bold'
                              : 'bg-surface border-border text-text-secondary'
                          )}
                        >
                          {sec.isCompulsory ? '✓ Compulsory (All)' : 'Optional Skips'}
                        </button>
                      </div>

                      {!sec.isCompulsory && (
                        <div className="flex items-center justify-between text-[11px] bg-surface/70 px-2 py-1 rounded border border-border/50">
                          <span className="text-text-muted">Attempt Limit:</span>
                          <div className="flex items-center gap-1">
                            <span>Attempt any</span>
                            <input
                              type="number"
                              min={1}
                              max={sec.questionCount}
                              value={sec.attemptLimit || Math.max(1, sec.questionCount - 1)}
                              onChange={(e) => {
                                const val = Math.min(sec.questionCount, Math.max(1, parseInt(e.target.value) || 1));
                                setInitialSectionsConfig((prev) =>
                                  prev.map((s) => (s.id === sec.id ? { ...s, attemptLimit: val } : s))
                                );
                              }}
                              className="w-10 text-center font-bold font-mono bg-bg rounded border border-border px-1 py-0.5"
                            />
                            <span>of {sec.questionCount}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Grounding Source Materials Selection */}
              <div className="space-y-2 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-text-primary">Grounding Source Materials</label>
                  <span className="text-[10px] font-mono text-text-muted">
                    {selectedMaterialIds.length} selected
                  </span>
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {referenceMaterials.map((mat) => {
                    const isChecked = selectedMaterialIds.includes(mat.id);
                    return (
                      <div
                        key={mat.id}
                        onClick={() => {
                          if (isChecked) {
                            setSelectedMaterialIds(selectedMaterialIds.filter((id) => id !== mat.id));
                          } else {
                            setSelectedMaterialIds([...selectedMaterialIds, mat.id]);
                          }
                        }}
                        className={clsx(
                          'flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-colors',
                          isChecked
                            ? 'bg-signal/15 border-signal/40 text-text-primary font-medium'
                            : 'bg-surface/50 border-border text-text-secondary hover:bg-surface'
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <CheckSquare className={clsx('w-3.5 h-3.5 shrink-0', isChecked ? 'text-signal' : 'text-text-muted')} />
                          <span className="truncate">{mat.filename}</span>
                        </div>
                        <span className="text-[10px] font-mono text-text-muted shrink-0">
                          {Math.round(mat.fileSizeBytes / 1024)} KB
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Generation Button */}
              <Button
                variant="primary"
                className="w-full py-3"
                isLoading={isGenerating}
                onClick={handleGenerateAssessment}
                leftIcon={<Sparkles className="w-4 h-4 text-lavender" />}
              >
                Synthesize Grounded Assessment
              </Button>
            </div>
          </div>

          {/* Right Column: Multi-Section Question Builder (Cols 5-12) */}
          <div className="lg:col-span-8 space-y-6">
            {sections.length === 0 ? (
              <div className="p-12 text-center rounded-2xl glass-nav border border-dashed border-border/80 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-signal/10 mx-auto flex items-center justify-center text-signal">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif font-bold text-lg text-text-primary">
                    Ready to Generate Grounded Coursework
                  </h3>
                  <p className="text-xs text-text-secondary max-w-md mx-auto">
                    Select your reference materials, configure topics and Bloom's difficulty on the left, then click "Synthesize Grounded Assessment".
                  </p>
                </div>
                <Button
                  variant="primary"
                  onClick={handleGenerateAssessment}
                  isLoading={isGenerating}
                  leftIcon={<Sparkles className="w-4 h-4" />}
                >
                  Generate Initial Assessment
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Header Actions */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-bold uppercase text-text-muted">
                      {sections.length} Sections · {sections.reduce((acc, s) => acc + s.questions.length, 0)} Questions
                    </span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-forest text-cream dark:bg-lavender dark:text-forest font-bold">
                      {sections.reduce((secAcc, s) => secAcc + s.questions.reduce((qAcc, q) => qAcc + q.marks, 0), 0)} Total Marks
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={handleAddSection} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                      Add Section
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleSaveAssignment('draft')}>
                      Save Draft
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => handleSaveAssignment('published')}>
                      Publish to Students
                    </Button>
                  </div>
                </div>

                {/* Sections List */}
                {sections.map((section, sIdx) => (
                  <div
                    key={section.id || sIdx}
                    className="p-5 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-4"
                  >
                    {/* Section Bar */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                      <div className="flex-1 space-y-1 w-full">
                        <input
                          type="text"
                          value={section.sectionTitle}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSections(
                              sections.map((s) => (s.id === section.id ? { ...s, sectionTitle: val } : s))
                            );
                          }}
                          className="font-serif font-bold text-base text-text-primary bg-transparent outline-none w-full border-b border-transparent focus:border-border"
                        />
                        <input
                          type="text"
                          value={section.instructions || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSections(
                              sections.map((s) => (s.id === section.id ? { ...s, instructions: val } : s))
                            );
                          }}
                          placeholder="Section instructions (e.g. Attempt any 3 of 5)..."
                          className="text-xs text-text-muted bg-transparent outline-none w-full italic"
                        />
                        {/* Section Compulsory vs Optional Controls */}
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => handleToggleSectionCompulsory(section.id!)}
                            className={clsx(
                              'px-2.5 py-0.5 rounded-full font-mono font-semibold text-[11px] border transition-colors',
                              section.isCompulsory
                                ? 'bg-signal/15 border-signal/40 text-signal'
                                : 'bg-warning-tint border-warning/40 text-warning-text'
                            )}
                          >
                            {section.isCompulsory ? 'Compulsory (All Required)' : 'Optional Skips Allowed'}
                          </button>

                          {!section.isCompulsory && (
                            <div className="flex items-center gap-1.5 font-mono text-[11px] text-text-secondary">
                              <span>Max Attempts:</span>
                              <input
                                type="number"
                                value={section.attemptLimit ?? section.questions.length}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 1;
                                  setSections(
                                    sections.map((s) =>
                                      s.id === section.id
                                        ? {
                                            ...s,
                                            attemptLimit: Math.min(s.questions.length, Math.max(1, val)),
                                            instructions: `Attempt any ${Math.min(s.questions.length, Math.max(1, val))} of ${s.questions.length} questions in this section.`,
                                          }
                                        : s
                                    )
                                  );
                                }}
                                min={1}
                                max={section.questions.length || 1}
                                className="w-12 text-center p-0.5 rounded border border-border bg-bg text-text-primary font-bold text-xs"
                              />
                              <span>of {section.questions.length} questions</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleAddQuestionToSection(section.id!)}
                          leftIcon={<Plus className="w-3.5 h-3.5" />}
                        >
                          Add Question
                        </Button>
                        <button
                          onClick={() => handleDeleteSection(section.id)}
                          className="p-2 text-text-muted hover:text-danger rounded-lg transition-colors"
                          title="Delete Section"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Question Cards inside Section */}
                    <div className="space-y-4">
                      {section.questions.map((q, qIdx) => (
                        <div
                          key={q.id || qIdx}
                          className="p-4 rounded-xl bg-surface border border-border/80 space-y-3 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                                Q{q.questionOrder || qIdx + 1}
                              </span>
                              <select
                                value={q.questionType}
                                onChange={(e) => handleQuestionTypeChange(section.id!, q.id!, e.target.value)}
                                className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-lg bg-surface border border-border font-semibold text-text-primary focus:ring-1 focus:ring-signal outline-none cursor-pointer"
                              >
                                {QUESTION_TYPES.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender font-semibold">
                                {q.difficulty}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-1 text-xs font-mono font-semibold">
                                <span>Marks:</span>
                                <input
                                  type="number"
                                  value={q.marks}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 1;
                                    setSections(
                                      sections.map((s) => ({
                                        ...s,
                                        questions: s.questions.map((item) =>
                                          item.id === q.id ? { ...item, marks: val } : item
                                        ),
                                      }))
                                    );
                                  }}
                                  className="w-12 text-center p-1 rounded border border-border bg-bg text-text-primary font-bold text-xs"
                                  min={1}
                                  max={100}
                                />
                              </div>

                              <Button
                                variant="secondary"
                                size="sm"
                                isLoading={regeneratingQuestionId === q.id}
                                onClick={() => handleRegenerateQuestion(section.id!, q)}
                                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                              >
                                Regenerate
                              </Button>

                              <button
                                onClick={() => handleDeleteQuestion(section.id!, q.id)}
                                className="p-1.5 text-text-muted hover:text-danger rounded-lg transition-colors"
                                title="Delete Question"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Editable Question Statement */}
                          <textarea
                            value={q.questionText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSections(
                                sections.map((s) => ({
                                  ...s,
                                  questions: s.questions.map((item) =>
                                    item.id === q.id ? { ...item, questionText: val } : item
                                  ),
                                }))
                              );
                            }}
                            rows={2}
                            className="w-full text-xs p-2.5 rounded-xl bg-bg border border-border/80 text-text-primary font-serif leading-relaxed focus:ring-2 focus:ring-signal/40 outline-none resize-y"
                          />

                          {/* MCQ Options Full Interactive Editor */}
                          {q.options && Array.isArray(q.options) && (q.questionType === 'mcq_single' || q.questionType === 'mcq_multiple' || q.questionType === 'assertion_reason') && (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted">
                                <span>Options & Answer Key (Click check icon to toggle correct answer)</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextIdx = q.options.length;
                                    const newOptId = 'opt-' + String.fromCharCode(97 + nextIdx);
                                    const newOpt = { id: newOptId, text: `Option ${String.fromCharCode(65 + nextIdx)} text...` };
                                    setSections(
                                      sections.map((s) => ({
                                        ...s,
                                        questions: s.questions.map((item) =>
                                          item.id === q.id ? { ...item, options: [...item.options, newOpt] } : item
                                        ),
                                      }))
                                    );
                                  }}
                                  className="text-signal hover:underline flex items-center gap-1 font-semibold"
                                >
                                  <Plus className="w-3 h-3" /> Add Option
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt: any, optIdx: number) => {
                                  const isCorrect =
                                    q.answerKey?.correctOptionId === opt.id ||
                                    (q.answerKey?.correctOptionIds || []).includes(opt.id);
                                  return (
                                    <div
                                      key={opt.id || optIdx}
                                      className={clsx(
                                        'flex items-center gap-2 p-2 rounded-lg text-xs border font-sans transition-colors',
                                        isCorrect
                                          ? 'bg-success-tint/60 border-success/50 text-text-primary'
                                          : 'bg-surface border-border text-text-secondary'
                                      )}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSections(
                                            sections.map((s) => ({
                                              ...s,
                                              questions: s.questions.map((item) => {
                                                if (item.id !== q.id) return item;
                                                if (item.questionType === 'mcq_multiple') {
                                                  const currentIds = item.answerKey?.correctOptionIds || [];
                                                  const nextIds = currentIds.includes(opt.id)
                                                    ? currentIds.filter((id: string) => id !== opt.id)
                                                    : [...currentIds, opt.id];
                                                  return { ...item, answerKey: { ...item.answerKey, correctOptionIds: nextIds } };
                                                }
                                                return { ...item, answerKey: { ...item.answerKey, correctOptionId: opt.id } };
                                              }),
                                            }))
                                          );
                                        }}
                                        className={clsx(
                                          'w-5 h-5 rounded flex items-center justify-center shrink-0 border transition-all',
                                          isCorrect
                                            ? 'bg-success text-white border-success'
                                            : 'bg-bg text-text-muted border-border hover:border-signal'
                                        )}
                                        title={isCorrect ? 'Marked as correct answer' : 'Click to set as correct answer'}
                                      >
                                        <CheckCircle className="w-3.5 h-3.5" />
                                      </button>

                                      <span className="font-mono font-bold text-[11px] shrink-0">
                                        ({String.fromCharCode(65 + optIdx)})
                                      </span>

                                      <input
                                        type="text"
                                        value={opt.text}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setSections(
                                            sections.map((s) => ({
                                              ...s,
                                              questions: s.questions.map((item) => {
                                                if (item.id !== q.id) return item;
                                                const nextOpts = item.options.map((o: any) =>
                                                  o.id === opt.id ? { ...o, text: val } : o
                                                );
                                                return { ...item, options: nextOpts };
                                              }),
                                            }))
                                          );
                                        }}
                                        className="flex-1 bg-transparent border-b border-transparent focus:border-border outline-none text-xs text-text-primary"
                                        placeholder={`Option ${String.fromCharCode(65 + optIdx)} text...`}
                                      />

                                      {q.options.length > 2 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSections(
                                              sections.map((s) => ({
                                                ...s,
                                                questions: s.questions.map((item) => {
                                                  if (item.id !== q.id) return item;
                                                  return {
                                                    ...item,
                                                    options: item.options.filter((o: any) => o.id !== opt.id),
                                                  };
                                                }),
                                              }))
                                            );
                                          }}
                                          className="text-text-muted hover:text-danger p-1 rounded font-bold"
                                          title="Delete Option"
                                        >
                                          ×
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* True / False Assertion Editor */}
                          {q.questionType === 'true_false' && (
                            <div className="space-y-2 pt-1">
                              <span className="text-[11px] font-mono text-text-muted block">
                                Correct Assertion Key (Click to set canonical answer):
                              </span>
                              <div className="flex items-center gap-3">
                                {['true', 'false'].map((val) => {
                                  const isCorrect = String(q.answerKey?.correctOptionId || q.answerKey?.correctAnswer || '').toLowerCase() === val;
                                  return (
                                    <button
                                      key={val}
                                      type="button"
                                      onClick={() => {
                                        setSections(
                                          sections.map((s) => ({
                                            ...s,
                                            questions: s.questions.map((item) =>
                                              item.id === q.id
                                                ? {
                                                    ...item,
                                                    options: [
                                                      { id: 'true', text: 'True' },
                                                      { id: 'false', text: 'False' },
                                                    ],
                                                    answerKey: { correctOptionId: val },
                                                  }
                                                : item
                                            ),
                                          }))
                                        );
                                      }}
                                      className={clsx(
                                        'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-all',
                                        isCorrect
                                          ? 'bg-success-tint/60 border-success text-success font-bold shadow-xs'
                                          : 'bg-surface border-border text-text-secondary hover:border-signal'
                                      )}
                                    >
                                      <span className={clsx('w-4 h-4 rounded-full border flex items-center justify-center text-[10px]', isCorrect ? 'bg-success text-white border-success' : 'border-border')}>
                                        {isCorrect ? '✓' : ''}
                                      </span>
                                      <span className="capitalize">{val}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Fill in the Blank / One Word Keyword Editor */}
                          {(q.questionType === 'fill_blank' || q.questionType === 'one_word') && (
                            <div className="space-y-1.5 pt-1">
                              <label className="text-[11px] font-mono text-text-muted block">
                                Canonical Accepted Answer(s) (Exact match or comma-separated synonyms):
                              </label>
                              <input
                                type="text"
                                value={
                                  Array.isArray(q.answerKey?.acceptedAnswers)
                                    ? q.answerKey.acceptedAnswers.join(', ')
                                    : q.answerKey?.canonicalAnswer || q.answerKey?.exactMatch || ''
                                }
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const parts = val.split(',').map((s) => s.trim()).filter(Boolean);
                                  setSections(
                                    sections.map((s) => ({
                                      ...s,
                                      questions: s.questions.map((item) =>
                                        item.id === q.id
                                          ? {
                                              ...item,
                                              answerKey: {
                                                ...item.answerKey,
                                                acceptedAnswers: parts.length > 0 ? parts : [val],
                                                canonicalAnswer: val,
                                              },
                                            }
                                          : item
                                      ),
                                    }))
                                  );
                                }}
                                className="w-full text-xs p-2 rounded-lg bg-bg border border-border text-text-primary font-mono focus:border-signal outline-none"
                                placeholder="e.g. Condition, Condition Block, Condition Key"
                              />
                            </div>
                          )}

                          {/* Subjective Rubric & Evaluation Criteria */}
                          {(q.questionType === 'short_answer' || q.questionType === 'long_answer' || q.questionType === 'descriptive_essay') && (
                            <div className="space-y-1.5 pt-1">
                              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted">
                                <span>Instructor Evaluation Rubric & Sample Criteria</span>
                                <span className="text-[10px] text-signal font-semibold">Subjective Evaluation</span>
                              </div>
                              <textarea
                                value={q.markingRubric || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSections(
                                    sections.map((s) => ({
                                      ...s,
                                      questions: s.questions.map((item) =>
                                        item.id === q.id ? { ...item, markingRubric: val } : item
                                      ),
                                    }))
                                  );
                                }}
                                rows={2}
                                className="w-full text-xs p-2 rounded-lg bg-bg border border-border text-text-primary font-sans leading-relaxed focus:border-signal outline-none resize-y"
                                placeholder="Enter key evaluation criteria, essential technical terms, and marks breakdown..."
                              />
                            </div>
                          )}

                          {/* Numerical Value Editor */}
                          {q.questionType === 'numerical' && (
                            <div className="grid grid-cols-2 gap-3 pt-1">
                              <div className="space-y-1">
                                <label className="text-[11px] font-mono text-text-muted block">Correct Numerical Value</label>
                                <input
                                  type="number"
                                  step="any"
                                  value={q.answerKey?.correctValue ?? q.answerKey?.value ?? 0}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    setSections(
                                      sections.map((s) => ({
                                        ...s,
                                        questions: s.questions.map((item) =>
                                          item.id === q.id
                                            ? { ...item, answerKey: { ...item.answerKey, correctValue: val } }
                                            : item
                                        ),
                                      }))
                                    );
                                  }}
                                  className="w-full text-xs p-2 rounded-lg bg-bg border border-border text-text-primary font-mono focus:border-signal outline-none"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[11px] font-mono text-text-muted block">Allowed Margin of Error (±)</label>
                                <input
                                  type="number"
                                  step="any"
                                  value={q.answerKey?.marginOfError ?? 0}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    setSections(
                                      sections.map((s) => ({
                                        ...s,
                                        questions: s.questions.map((item) =>
                                          item.id === q.id
                                            ? { ...item, answerKey: { ...item.answerKey, marginOfError: val } }
                                            : item
                                        ),
                                      }))
                                    );
                                  }}
                                  className="w-full text-xs p-2 rounded-lg bg-bg border border-border text-text-primary font-mono focus:border-signal outline-none"
                                />
                              </div>
                            </div>
                          )}

                          {/* Code Implementation Editor */}
                          {q.questionType === 'code_editor' && (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted">
                                <div className="flex items-center gap-2">
                                  <span>Programming Language:</span>
                                  <select
                                    value={q.codeConfig?.language || 'python'}
                                    onChange={(e) => {
                                      const lang = e.target.value;
                                      setSections(
                                        sections.map((s) => ({
                                          ...s,
                                          questions: s.questions.map((item) =>
                                            item.id === q.id
                                              ? { ...item, codeConfig: { ...(item.codeConfig || { starter_code: '' }), language: lang } }
                                              : item
                                          ),
                                        }))
                                      );
                                    }}
                                    className="px-2 py-0.5 rounded bg-surface border border-border text-xs text-text-primary font-mono outline-none"
                                  >
                                    <option value="python">Python</option>
                                    <option value="javascript">JavaScript</option>
                                    <option value="typescript">TypeScript</option>
                                    <option value="sql">SQL</option>
                                    <option value="java">Java</option>
                                    <option value="cpp">C++</option>
                                    <option value="json">JSON Policy</option>
                                  </select>
                                </div>
                                <span className="text-[10px] text-signal font-semibold">Starter Stub Editor</span>
                              </div>
                              <textarea
                                value={q.codeConfig?.starter_code || ''}
                                onChange={(e) => {
                                  const code = e.target.value;
                                  setSections(
                                    sections.map((s) => ({
                                      ...s,
                                      questions: s.questions.map((item) =>
                                        item.id === q.id
                                          ? { ...item, codeConfig: { ...(item.codeConfig || { language: 'python' }), starter_code: code } }
                                          : item
                                      ),
                                    }))
                                  );
                                }}
                                rows={4}
                                className="w-full text-xs p-2.5 rounded-lg bg-bg border border-border text-text-primary font-mono focus:border-signal outline-none resize-y"
                                placeholder="// Provide starter code or signature for student candidate..."
                              />
                            </div>
                          )}

                          {/* Matching Matrix Display */}
                          {q.questionType === 'match_following' && q.options?.pairs && (
                            <div className="p-2.5 rounded-lg bg-bg border border-border text-xs space-y-1">
                              <span className="font-mono text-[10px] uppercase text-text-muted block">Canonical Pairs</span>
                              {q.options.pairs.map((p: any, idx: number) => (
                                <div key={p.id || idx} className="flex items-center justify-between text-xs py-0.5">
                                  <span className="font-medium text-text-primary">• {p.left}</span>
                                  <span className="text-text-muted font-mono">↔ {p.right}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Grounding Source Citation Pill */}
                          {q.sourceCitation && (
                            <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-text-muted">
                              <Shield className="w-3 h-3 text-signal shrink-0" />
                              <span className="font-semibold text-text-primary">Source:</span>
                              <span className="truncate">{q.sourceCitation.filename} (p. {q.sourceCitation.page_number})</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-signal/10 text-signal">
                                {q.sourceCitation.context}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Interactive AI Refinement Prompt Dock */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-surface/80 via-surface/50 to-surface/90 border border-signal/30 shadow-md space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-signal/15 text-signal">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-serif font-bold text-sm text-text-primary">
                          Refine Assignment with AI
                        </h4>
                        <p className="text-[11px] text-text-secondary">
                          Instruct the AI to customize questions, calibrate difficulty, add specific archetypes, or generate a fresh variant.
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-signal/10 text-signal border border-signal/20">
                      Iterative Grounded Engine
                    </span>
                  </div>

                  {/* Quick suggestion chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Make questions more challenging',
                      'Add 2 MCQs on foundational principles',
                      'Add a practical coding implementation challenge',
                      'Regenerate completely new questions',
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setRevisionPrompt(chip)}
                        className="px-2.5 py-1 rounded-lg bg-surface/70 border border-border text-[11px] text-text-secondary hover:text-text-primary hover:border-signal/40 hover:bg-signal/5 transition-all"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>

                  {/* Revision prompt textarea */}
                  <div className="space-y-1.5">
                    <textarea
                      rows={2}
                      value={revisionPrompt}
                      onChange={(e) => setRevisionPrompt(e.target.value)}
                      placeholder="e.g. Elevate Bloom's difficulty to analytical, add a real-world AWS incident scenario question, or make Section B require code synthesis..."
                      className="w-full text-xs p-3 rounded-xl bg-bg/80 border border-border text-text-primary placeholder:text-text-muted outline-none focus:border-signal focus:ring-1 focus:ring-signal/30 resize-none font-sans"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                    <p className="text-[10px] font-mono text-text-muted">
                      Uses active Admin AI Pool failover keys with non-repetition memory.
                    </p>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={isRefining}
                        onClick={() => handleRefineWithAi('Generate a completely new assessment with different questions and fresh problem scenarios.')}
                      >
                        Generate Fresh Test
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={isRefining}
                        leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => handleRefineWithAi()}
                      >
                        Apply AI Revisions
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reference Library Sub-View */}
      {activeTab === 'materials' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif font-bold text-lg text-text-primary">
                  Educational Reference Library
                </h2>
                <p className="text-xs text-text-secondary">
                  Institutional documents, digital textbooks, lecture slides, and scanned diagrams powering grounded AI assessments.
                </p>
              </div>

              <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest text-cream dark:bg-lavender dark:text-forest text-xs font-semibold cursor-pointer shadow-xs hover:opacity-90 transition-opacity">
                <Upload className="w-4 h-4" />
                <span>{isUploadingMaterial ? 'Extracting Text...' : 'Upload Reference Material'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={handleFileUpload}
                  accept=".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg"
                  disabled={isUploadingMaterial}
                />
              </label>
            </div>

            {/* Materials Table */}
            <div className="overflow-x-auto border border-border/80 rounded-xl">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="bg-surface/90 border-b border-border/80 text-left font-mono text-text-muted uppercase text-[10px]">
                    <th className="p-3">Document Title & Filename</th>
                    <th className="p-3">File Size</th>
                    <th className="p-3">Integrity SHA-256</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {referenceMaterials.map((mat) => (
                    <tr key={mat.id} className="hover:bg-surface/50 transition-colors">
                      <td className="p-3 font-medium text-text-primary">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-signal shrink-0" />
                          <div>
                            <p className="font-semibold">{mat.title}</p>
                            <p className="text-[11px] text-text-muted font-mono">{mat.filename}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-mono text-text-muted">
                        {Math.round(mat.fileSizeBytes / 1024)} KB
                      </td>
                      <td className="p-3 font-mono text-[10px] text-text-muted truncate max-w-[140px]" title={mat.sha256Hash}>
                        {mat.sha256Hash.substring(0, 16)}...
                      </td>
                      <td className="p-3">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-success-tint text-success font-semibold border border-success/30">
                          {mat.status}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => setInspectingMaterial(mat)}
                          className="px-2.5 py-1 rounded border border-border text-xs text-text-secondary hover:text-text-primary hover:bg-surface"
                        >
                          Inspect Text
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm(`Remove reference material "${mat.filename}"?`)) {
                              await api.deleteReferenceMaterial(mat.id);
                              setReferenceMaterials(referenceMaterials.filter((m) => m.id !== mat.id));
                            }
                          }}
                          className="p-1.5 text-text-muted hover:text-danger rounded"
                          title="Delete material"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Inspect Extracted Text Drawer / Modal */}
          {inspectingMaterial && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
              onClick={() => setInspectingMaterial(null)}
            >
              <div
                className="w-full max-w-2xl max-h-[80vh] flex flex-col bg-surface-solid dark:bg-[#1B2C23] border border-border rounded-xl shadow-2xl p-6 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div>
                    <h3 className="font-serif font-bold text-lg text-text-primary">
                      {inspectingMaterial.title}
                    </h3>
                    <p className="text-xs text-text-muted font-mono">{inspectingMaterial.filename}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setInspectingMaterial(null)}>
                    Close
                  </Button>
                </div>

                <div className="p-3 rounded-lg bg-surface border border-border text-xs space-y-1">
                  <span className="font-mono text-[10px] uppercase text-text-muted font-bold block">Concept Summary</span>
                  <p className="text-text-secondary">{inspectingMaterial.conceptSummary}</p>
                </div>

                <div className="flex-1 overflow-y-auto p-4 rounded-lg bg-bg border border-border font-mono text-xs text-text-secondary whitespace-pre-wrap leading-relaxed">
                  {inspectingMaterial.extractedText || 'No text extracted.'}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Assignment Published / Saved Draft Success Confirmation Modal */}
      {successModal?.isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-surface border border-border rounded-2xl shadow-2xl p-6 sm:p-7 space-y-5 animate-scale-up text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header Icon & Titles */}
            <div className="flex items-start gap-4">
              <div
                className={clsx(
                  'w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs',
                  successModal.status === 'published'
                    ? 'bg-success-tint border-success/30 text-success'
                    : 'bg-signal/15 border-signal/30 text-signal dark:bg-lavender/20 dark:text-lavender'
                )}
              >
                {successModal.status === 'published' ? (
                  <Sparkles className="w-6 h-6 animate-pulse" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-text-muted">
                  AI Assignment Studio Notice
                </span>
                <h3 className="font-serif font-bold text-lg text-text-primary">
                  {successModal.status === 'published'
                    ? 'Assignment Published!'
                    : 'Assignment Saved as Draft'}
                </h3>
              </div>
            </div>

            {/* Clear Message */}
            <div className="p-4 rounded-xl bg-bg/80 border border-border space-y-2">
              <p className="text-xs text-text-primary leading-relaxed">
                The Assignment: <strong className="font-semibold text-text-primary">"{successModal.title}"</strong> has been {successModal.status === 'published' ? 'published and is now visible to all enrolled students' : 'saved to your course drafts'}.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10px] font-mono font-bold text-text-primary">
                  {successModal.courseCode}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10px] font-mono font-bold text-text-primary">
                  {successModal.courseworkType === 'assignment' ? 'Online Practice Assignment · Untimed' : 'Exam · Timed'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10px] font-mono font-bold text-text-primary">
                  {successModal.totalMarks} Marks
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSuccessModal(null)}
              >
                Stay in Studio
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setSuccessModal(null);
                  if (onNavigateHome) {
                    onNavigateHome();
                  }
                }}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Go back to Dashboard
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
