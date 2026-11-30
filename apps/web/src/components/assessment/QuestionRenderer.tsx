/**
 * Phase 7: Assessment & Competency Tracking
 * Question Renderer Components for all question types
 */

'use client';

import dynamic from 'next/dynamic';
import { useState, useCallback } from 'react';

import { AssessmentQuestion, QuestionConfig, MultipleChoiceConfig, MultipleSelectConfig, TrueFalseConfig, ShortAnswerConfig, CodeQuestionConfig } from '@/lib/assessment/types';

// Lazy load Monaco editor adapter for code questions
const CodeEditor = dynamic(() => import('@/components/assessment/CodeEditorAdapter').then(mod => mod.CodeEditorAdapter), {
  ssr: false,
  loading: () => <div className="h-64 bg-gray-50 rounded border animate-pulse" />,
});

interface QuestionRendererProps {
  question: AssessmentQuestion;
  value: Record<string, unknown>;
  onChange: (answer: Record<string, unknown>) => void;
  disabled?: boolean;
  showFeedback?: boolean;
  isCorrect?: boolean | null;
  feedback?: string;
}

export function QuestionRenderer({
  question,
  value,
  onChange,
  disabled = false,
  showFeedback = false,
  isCorrect,
  feedback,
}: QuestionRendererProps) {
  switch (question.type) {
    case 'multiple_choice':
      return <MultipleChoiceRenderer question={question} value={value} onChange={onChange} disabled={disabled} showFeedback={showFeedback} isCorrect={isCorrect} feedback={feedback} />;
    case 'multiple_select':
      return <MultipleSelectRenderer question={question} value={value} onChange={onChange} disabled={disabled} showFeedback={showFeedback} isCorrect={isCorrect} feedback={feedback} />;
    case 'true_false':
      return <TrueFalseRenderer question={question} value={value} onChange={onChange} disabled={disabled} showFeedback={showFeedback} isCorrect={isCorrect} feedback={feedback} />;
    case 'short_answer':
      return <ShortAnswerRenderer question={question} value={value} onChange={onChange} disabled={disabled} showFeedback={showFeedback} isCorrect={isCorrect} feedback={feedback} />;
    case 'code':
      return <CodeQuestionRenderer question={question} value={value} onChange={onChange} disabled={disabled} showFeedback={showFeedback} isCorrect={isCorrect} feedback={feedback} />;
    default:
      return <div className="text-red-500">Unknown question type: {question.type}</div>;
  }
}

// Multiple Choice Renderer
function MultipleChoiceRenderer({
  question,
  value,
  onChange,
  disabled,
  showFeedback,
  isCorrect,
  feedback,
}: QuestionRendererProps) {
  const config = question.config as MultipleChoiceConfig;
  const selectedId = value.selected_option_id as string;

  const handleChange = (optionId: string) => {
    if (disabled) return;
    onChange({ selected_option_id: optionId });
  };

  const options = config.shuffle
    ? [...config.options].sort(() => Math.random() - 0.5)
    : config.options;

  return (
    <div className="space-y-3">
      <p className="text-gray-700 leading-relaxed">{question.prompt}</p>

      <div className="space-y-2" role="radiogroup" aria-label={question.prompt}>
        {options.map((option) => (
          <label
            key={option.id}
            className={`flex items-center p-3 border rounded-lg cursor-pointer transition-all ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-300 hover:bg-blue-50'
            } ${selectedId === option.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
          >
            <input
              type="radio"
              name={`question-${question.id}`}
              value={option.id}
              checked={selectedId === option.id}
              onChange={() => handleChange(option.id)}
              disabled={disabled}
              className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              aria-label={option.text}
            />
            <span className="ml-3 text-gray-900">{option.text}</span>

            {showFeedback && option.is_correct && (
              <svg className="ml-auto w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}

            {showFeedback && selectedId === option.id && !option.is_correct && (
              <svg className="ml-auto w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
          </label>
        ))}
      </div>

      {showFeedback && feedback && (
        <div className={`p-3 rounded-lg ${isCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {feedback}
        </div>
      )}

      {question.explanation && showFeedback && isCorrect && (
        <div className="p-3 bg-blue-50 text-blue-800 rounded-lg">
          <strong>Explanation:</strong> {question.explanation}
        </div>
      )}
    </div>
  );
}

// Multiple Select Renderer
function MultipleSelectRenderer({
  question,
  value,
  onChange,
  disabled,
  showFeedback,
  isCorrect,
  feedback,
}: QuestionRendererProps) {
  const config = question.config as MultipleSelectConfig;
  const selectedIds = (value.selected_option_ids as string[]) || [];

  const handleChange = (optionId: string) => {
    if (disabled) return;
    const newSelection = selectedIds.includes(optionId)
      ? selectedIds.filter((id) => id !== optionId)
      : [...selectedIds, optionId];

    // Enforce max selections
    if (newSelection.length > config.max_selections) return;

    onChange({ selected_option_ids: newSelection });
  };

  const options = config.shuffle
    ? [...config.options].sort(() => Math.random() - 0.5)
    : config.options;

  const correctIds = config.options.filter((o) => o.is_correct).map((o) => o.id);
  const isFullyCorrect = selectedIds.length === correctIds.length && correctIds.every((id) => selectedIds.includes(id));

  return (
    <div className="space-y-3">
      <p className="text-gray-700 leading-relaxed">{question.prompt}</p>
      <p className="text-sm text-gray-500">
        Select {config.min_selections}–{config.max_selections} option(s)
      </p>

      <div className="space-y-2" role="group" aria-label={question.prompt}>
        {options.map((option) => (
          <label
            key={option.id}
            className={`flex items-center p-3 border rounded-lg cursor-pointer transition-all ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-300 hover:bg-blue-50'
            } ${selectedIds.includes(option.id) ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
          >
            <input
              type="checkbox"
              value={option.id}
              checked={selectedIds.includes(option.id)}
              onChange={() => handleChange(option.id)}
              disabled={disabled}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              aria-label={option.text}
            />
            <span className="ml-3 text-gray-900">{option.text}</span>

            {showFeedback && option.is_correct && (
              <svg className="ml-auto w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}

            {showFeedback && selectedIds.includes(option.id) && !option.is_correct && (
              <svg className="ml-auto w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
          </label>
        ))}
      </div>

      {showFeedback && feedback && (
        <div className={`p-3 rounded-lg ${isFullyCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {feedback}
        </div>
      )}

      {question.explanation && showFeedback && isFullyCorrect && (
        <div className="p-3 bg-blue-50 text-blue-800 rounded-lg">
          <strong>Explanation:</strong> {question.explanation}
        </div>
      )}
    </div>
  );
}

// True/False Renderer
function TrueFalseRenderer({
  question,
  value,
  onChange,
  disabled,
  showFeedback,
  isCorrect,
  feedback,
}: QuestionRendererProps) {
  const config = question.config as TrueFalseConfig;
  const userAnswer = value.value as boolean | null;

  const handleChange = (val: boolean) => {
    if (disabled) return;
    onChange({ value: val });
  };

  return (
    <div className="space-y-3">
      <p className="text-gray-700 leading-relaxed">{question.prompt}</p>

      <div className="flex gap-4" role="radiogroup" aria-label={question.prompt}>
        {[
          { value: true, label: 'True' },
          { value: false, label: 'False' },
        ].map((option) => (
          <label
            key={String(option.value)}
            className={`flex-1 flex items-center justify-center p-4 border rounded-lg cursor-pointer transition-all ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-300 hover:bg-blue-50'
            } ${userAnswer === option.value ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
          >
            <input
              type="radio"
              name={`question-${question.id}`}
              value={String(option.value)}
              checked={userAnswer === option.value}
              onChange={() => handleChange(option.value)}
              disabled={disabled}
              className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 mr-2"
            />
            <span className="text-lg font-medium text-gray-900">{option.label}</span>

            {showFeedback && option.value === config.correct_answer && (
              <svg className="ml-2 w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}

            {showFeedback && userAnswer === option.value && option.value !== config.correct_answer && (
              <svg className="ml-2 w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
          </label>
        ))}
      </div>

      {showFeedback && feedback && (
        <div className={`p-3 rounded-lg ${isCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {feedback}
        </div>
      )}

      {question.explanation && showFeedback && isCorrect && (
        <div className="p-3 bg-blue-50 text-blue-800 rounded-lg">
          <strong>Explanation:</strong> {question.explanation}
        </div>
      )}
    </div>
  );
}

// Short Answer Renderer
function ShortAnswerRenderer({
  question,
  value,
  onChange,
  disabled,
  showFeedback,
  isCorrect,
  feedback,
}: QuestionRendererProps) {
  const config = question.config as ShortAnswerConfig;
  const [text, setText] = useState((value.text as string) || '');

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (disabled) return;
    const newText = e.target.value;
    setText(newText);
    onChange({ text: newText });
  }, [disabled, onChange]);

  return (
    <div className="space-y-3">
      <p className="text-gray-700 leading-relaxed">{question.prompt}</p>

      <textarea
        value={text}
        onChange={handleChange}
        disabled={disabled}
        rows={3}
        className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
          disabled ? 'bg-gray-50 cursor-not-allowed' : 'bg-white'
        } ${showFeedback && isCorrect ? 'border-green-300' : showFeedback && isCorrect === false ? 'border-red-300' : 'border-gray-300'}`}
        placeholder="Type your answer here..."
        aria-label={question.prompt}
      />

      {showFeedback && feedback && (
        <div className={`p-3 rounded-lg ${isCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {feedback}
        </div>
      )}

      {question.explanation && showFeedback && isCorrect && (
        <div className="p-3 bg-blue-50 text-blue-800 rounded-lg">
          <strong>Explanation:</strong> {question.explanation}
        </div>
      )}
    </div>
  );
}

// Code Question Renderer
function CodeQuestionRenderer({
  question,
  value,
  onChange,
  disabled,
  showFeedback,
  isCorrect,
  feedback,
}: QuestionRendererProps) {
  const config = question.config as CodeQuestionConfig;
  const [code, setCode] = useState((value.code as string) || config.starter_code);

  const handleCodeChange = useCallback((newCode: string) => {
    if (disabled) return;
    setCode(newCode);
    onChange({ code: newCode });
  }, [disabled, onChange]);

  const languageLabels: Record<string, string> = {
    python: 'Python',
    sql: 'SQL',
    javascript: 'JavaScript',
    typescript: 'TypeScript',
  };

  return (
    <div className="space-y-3">
      <p className="text-gray-700 leading-relaxed">{question.prompt}</p>

      <div className="mb-2 flex items-center gap-2">
        <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded">
          {languageLabels[config.language] || config.language}
        </span>
        {!showFeedback && (
          <span className="text-sm text-gray-500">
            Write your solution below
          </span>
        )}
      </div>

      <CodeEditor
        language={config.language}
        value={code}
        onChange={handleCodeChange}
        disabled={disabled || showFeedback}
        height={400}
        theme="vs-dark"
      />

      {showFeedback && feedback && (
        <div className={`p-3 rounded-lg ${isCorrect ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {feedback}
        </div>
      )}

      {question.explanation && showFeedback && isCorrect && (
        <div className="p-3 bg-blue-50 text-blue-800 rounded-lg">
          <strong>Explanation:</strong> {question.explanation}
        </div>
      )}
    </div>
  );
}