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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { sendOperationReminderAction, type ReminderEntityType } from '@/lib/finance-client';

interface SendReminderButtonProps {
  entityType: ReminderEntityType;
  entityId: string;
  className?: string;
}

type ApproverTarget = 'auto' | 'senior_accountant' | 'reviewer' | 'admin';

export function SendReminderButton({ entityType, entityId, className }: SendReminderButtonProps) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [target, setTarget] = useState<ApproverTarget>('auto');
  const [customMessage, setCustomMessage] = useState('');
  const [repeatDaily, setRepeatDaily] = useState(false);
  const { toast } = useToast();

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(true);
  };

  const handleRemind = async () => {
    setSending(true);
    try {
      await sendOperationReminderAction({
        entityType,
        entityId,
        targetRole: target === 'auto' ? undefined : target,
        customMessage: customMessage.trim() || undefined,
        repeatDaily,
      });
      toast({
        title: 'Reminder Sent',
        description: repeatDaily
          ? 'The selected approver has been notified and will receive daily reminders until approved.'
          : 'The selected approver has been notified.',
      });
      setOpen(false);
      setCustomMessage('');
      setRepeatDaily(false);
      setTarget('auto');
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
        <DialogContent className="sm:max-w-md rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xl" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              Send Approval Reminder
            </DialogTitle>
            <DialogDescription>
              Choose who to remind, add an optional note, and decide whether to repeat daily until approved.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select Approver
              </Label>
              <div className="grid gap-2">
                {[
                  { value: 'auto', label: 'Next in queue (Auto)' },
                  { value: 'senior_accountant', label: 'Senior Accountant' },
                  { value: 'reviewer', label: 'Compliance Reviewer' },
                  { value: 'admin', label: 'Administrator' },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm cursor-pointer hover:bg-muted/50"
                  >
                    <input
                      type="radio"
                      name={`reminder-target-${entityId}`}
                      value={opt.value}
                      checked={target === opt.value}
                      onChange={() => setTarget(opt.value as ApproverTarget)}
                      className="h-4 w-4 accent-amber-600"
                    />
                    <span className="font-medium">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor={`reminder-msg-${entityId}`} className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Custom Message (Optional)
              </Label>
              <Textarea
                id={`reminder-msg-${entityId}`}
                placeholder="Add a short note for the approver..."
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                rows={3}
                className="resize-none rounded-xl"
              />
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm cursor-pointer hover:bg-muted/50">
              <Checkbox
                checked={repeatDaily}
                onCheckedChange={(checked) => setRepeatDaily(Boolean(checked))}
              />
              <span className="font-medium">Repeat reminder daily until approval is done</span>
            </label>
          </div>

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
