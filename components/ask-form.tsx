import { ArrowUp } from 'lucide-react';
import { askQuestion } from '@/app/study-actions';
import { SubmitButton } from './submit-button';

export function AskForm({ groupId, chatId }: { groupId: string; chatId?: string }) {
  return (
    <form action={askQuestion} className="ask">
      <input type="hidden" name="groupId" value={groupId} />
      {chatId && <input type="hidden" name="chatId" value={chatId} />}
      <input name="question" placeholder={chatId ? 'Ask a follow-up…' : 'Ask your notes anything…'}
        aria-label="Question" maxLength={1000} autoComplete="off" required />
      <SubmitButton className="btn primary send" pending="…"><ArrowUp size={18} aria-label="Ask" /></SubmitButton>
    </form>
  );
}
