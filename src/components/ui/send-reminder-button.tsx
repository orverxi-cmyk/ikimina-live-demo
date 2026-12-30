'use client';

import { useState } from 'react';
import { Bell, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { sendOperationReminderAction, type ReminderEntityType } from '@/lib/finance-client';

interface SendReminderButtonProps {
  entityType: ReminderEntityType;
  entityId: string;
  className?: string;
}

export function SendReminderButton({ entityType, entityId, className }: SendReminderButtonProps) {
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  const handleRemind = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setSending(true);
    try {
      await sendOperationReminderAction({ entityType, entityId });
      toast({
        title: 'Reminder Sent',
        description: 'The next approver has been notified.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Reminder Not Sent',
        description: err.message || 'Could not send reminder.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={sending}
      onClick={handleRemind}
      className={className || 'h-7 px-2.5 text-[11px] font-bold rounded-lg gap-1 border-amber-500/40 text-amber-700 hover:bg-amber-500/10'}
      title="Send approval reminder to the next reviewer/approver"
    >
      {sending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3" />}
      Remind
    </Button>
  );
}
