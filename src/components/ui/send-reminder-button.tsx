'use client';

import { useState } from 'react';
import { Bell, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { sendOperationReminderAction, type ReminderEntityType } from '@/lib/finance-client';

interface SendReminderButtonProps {
  entityType: ReminderEntityType;
  entityId: string;
  className?: string;
}

export function SendReminderButton({ entityType, entityId, className }: SendReminderButtonProps) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(true);
  };

  const handleRemind = async () => {
    setSending(true);
    try {
      await sendOperationReminderAction({ entityType, entityId });
      toast({
        title: 'Reminder Sent',
        description: 'The next approver has been notified.',
      });
      setOpen(false);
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
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={sending}
        onClick={handleOpen}
        className={className || 'h-7 px-2.5 text-[11px] font-bold rounded-lg gap-1 border-amber-500/40 text-amber-700 hover:bg-amber-500/10'}
        title="Send approval reminder to the next reviewer/approver"
      >
        {sending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3" />}
        Remind
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              Send Approval Reminder
            </DialogTitle>
            <DialogDescription>
              This will notify the next reviewer or approver in the queue to review this {entityType}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={sending}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleRemind}
              disabled={sending}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Bell className="h-4 w-4 mr-2" />}
              Send Reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
