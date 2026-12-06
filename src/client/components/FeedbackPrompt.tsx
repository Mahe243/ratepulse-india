import { useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';

export function FeedbackPrompt({ context }: { context: string }) {
  const [choice, setChoice] = useState<'yes' | 'no' | null>(null);

  function submitFeedback(helpful: boolean) {
    setChoice(helpful ? 'yes' : 'no');
    fetch('/api/v1/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, helpful }),
    }).catch(() => {});
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
      <span className="font-medium">Did this {context} answer your question?</span>
      {choice ? (
        <span className="font-semibold text-emerald-800">
          Thanks for your feedback!
        </span>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => submitFeedback(true)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded border border-slate-300 px-2.5 font-medium hover:bg-slate-50"
          >
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> Yes
          </button>
          <button
            type="button"
            onClick={() => submitFeedback(false)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded border border-slate-300 px-2.5 font-medium hover:bg-slate-50"
          >
            <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" /> No
          </button>
        </div>
      )}
    </div>
  );
}
