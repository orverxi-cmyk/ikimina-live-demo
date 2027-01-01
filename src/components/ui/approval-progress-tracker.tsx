'use client';

import { CheckCircle2, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ApprovalProgressTrackerProps {
  status: string;
}

export function ApprovalProgressTracker({ status }: ApprovalProgressTrackerProps) {
  const s = (status || 'pending').toLowerCase();
  if (['rejected', 'cancelled', 'withdrawn', 'reversed'].includes(s)) {
    return null;
  }

  const seniorDone = ['pending_reviewer', 'reviewed', 'pending_approval', 'approved', 'verified', 'completed'].includes(s);
  const reviewerDone = ['reviewed', 'pending_approval', 'approved', 'verified', 'completed'].includes(s);
  const adminDone = ['approved', 'verified', 'completed'].includes(s);

  const steps = [
    { label: 'Senior Accountant', done: seniorDone, current: !seniorDone },
    { label: 'Compliance Reviewer', done: reviewerDone, current: seniorDone && !reviewerDone },
    { label: 'Administrator', done: adminDone, current: reviewerDone && !adminDone },
  ];

  return (
    <div className="p-3 rounded-xl bg-muted/40 border border-border space-y-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        Approval Progress
      </p>
      <div className="grid grid-cols-3 gap-2">
        {steps.map((step) => (
          <div
            key={step.label}
            className={cn(
              'p-2 rounded-lg border text-[11px] flex flex-col gap-1',
              step.done
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                : step.current
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400'
                : 'bg-background border-border text-muted-foreground'
            )}
          >
            <div className="flex items-center gap-1 font-bold">
              {step.done ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">{step.label}</span>
            </div>
            <span className="text-[10px] font-semibold">
              {step.done ? 'Approved' : step.current ? 'Awaiting' : 'Remaining'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
