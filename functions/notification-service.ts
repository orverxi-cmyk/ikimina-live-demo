import * as admin from 'firebase-admin';

export interface NotificationPayload {
    recipientId?: string | null;
    recipientRole?: 'admin' | 'senior_accountant' | 'reviewer' | 'accountant' | 'auditor' | 'member' | null;
    title: string;
    message: string;
    type?: 'loan' | 'contribution' | 'expense' | 'interest' | 'payout' | 'system' | 'account';
    severity?: 'info' | 'success' | 'warning' | 'destructive';
    actionUrl?: string;
    metadata?: Record<string, any>;
}

/**
 * Creates an authoritative in-app notification in the Firestore 'notifications' collection.
 */
export async function createNotification(
    db: admin.firestore.Firestore,
    payload: NotificationPayload
): Promise<string> {
    try {
        if (payload.recipientRole && !payload.recipientId) {
            await notifyRoles(db, [payload.recipientRole as any], payload);
            return '';
        }

        const notifRef = db.collection('notifications').doc();
        await notifRef.set({
            recipientId: payload.recipientId || null,
            recipientRole: payload.recipientRole || null,
            title: payload.title.trim(),
            message: payload.message.trim(),
            type: payload.type || 'system',
            severity: payload.severity || 'info',
            actionUrl: payload.actionUrl || '/messages',
            metadata: payload.metadata || {},
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        return notifRef.id;
    } catch (e) {
        console.warn('Failed to dispatch notification:', e);
        return '';
    }
}

/**
 * Dispatches notifications across multiple staff roles simultaneously,
 * delivering an individual notification record to each user possessing the specified roles.
 */
export async function notifyRoles(
    db: admin.firestore.Firestore,
    roles: Array<'admin' | 'senior_accountant' | 'reviewer' | 'accountant' | 'auditor'>,
    payload: Omit<NotificationPayload, 'recipientRole' | 'recipientId'>
): Promise<void> {
    try {
        const usersSnap = await db.collection('users')
            .where('role', 'in', roles)
            .get();

        const recipientUserIds = new Set<string>();
        usersSnap.forEach(doc => recipientUserIds.add(doc.id));

        const promises = Array.from(recipientUserIds).map(userId => 
            createNotification(db, { ...payload, recipientId: userId })
        );
        await Promise.all(promises);
    } catch (e) {
        console.warn('Failed to dispatch notifications to roles:', e);
    }
}


import { onCall, HttpsError } from 'firebase-functions/v2/https';

const ENTITY_COLLECTION_MAP: Record<string, { collection: string; label: string; actionUrl: string }> = {
    contribution: { collection: 'contributions', label: 'Contribution', actionUrl: '/admin/approvals?tab=contributions' },
    loan: { collection: 'loans', label: 'Loan Application', actionUrl: '/admin/approvals?tab=loans' },
    repayment: { collection: 'repayments', label: 'Loan Repayment', actionUrl: '/admin/approvals?tab=repayments' },
    expense: { collection: 'expenses', label: 'Expense Request', actionUrl: '/admin/approvals?tab=expenses' },
    interest_distribution: { collection: 'interest_distribution_requests', label: 'Interest Distribution', actionUrl: '/admin/approvals?tab=interest' },
    final_payout: { collection: 'final_payouts', label: 'Final Payout', actionUrl: '/admin/final-payouts' },
    contribution_batch: { collection: 'contribution_batches', label: 'Contribution Batch', actionUrl: '/admin/approvals?tab=batches' },
    member_batch: { collection: 'member_registration_batches', label: 'Member Enrollment Batch', actionUrl: '/admin/approvals?tab=members' },
    account_deletion: { collection: 'account_deletion_requests', label: 'Account Deletion Request', actionUrl: '/admin/approvals?tab=deletions' },
};

export const sendOperationReminder = onCall({ cors: true }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Authentication required.');

    const { entityType, entityId, targetRole, customMessage, repeatDaily } = request.data || {};
    const cfg = ENTITY_COLLECTION_MAP[String(entityType || '')];
    if (!cfg || !entityId) {
        throw new HttpsError('invalid-argument', 'Valid entityType and entityId are required.');
    }

    const db = admin.firestore();
    const callerSnap = await db.collection('users').doc(request.auth.uid).get();
    const callerData = callerSnap.data() || {};
    const callerRole = callerData.role || 'member';
    const isStaff = ['admin', 'management', 'senior_accountant', 'reviewer', 'accountant'].includes(callerRole);

    const docRef = db.collection(cfg.collection).doc(String(entityId));
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
        throw new HttpsError('not-found', `${cfg.label} not found.`);
    }

    const docData = docSnap.data()!;
    const ownerId = docData.memberId || docData.userId || docData.initiatedBy || docData.requestedBy;
    if (!isStaff && ownerId !== request.auth.uid) {
        throw new HttpsError('permission-denied', 'You can only send reminders for your own pending requests.');
    }

    const status = String(docData.status || 'pending');
    if (['approved', 'verified', 'rejected', 'completed', 'cancelled', 'withdrawn', 'reversed'].includes(status)) {
        throw new HttpsError('failed-precondition', `This ${cfg.label.toLowerCase()} is already ${status}.`);
    }

    // 12-hour cooldown per item
    const lastRemindedAt = docData.lastRemindedAt?.toMillis?.() || 0;
    const twelveHoursMs = 12 * 60 * 60 * 1000;
    if (lastRemindedAt && Date.now() - lastRemindedAt < twelveHoursMs) {
        throw new HttpsError('resource-exhausted', 'A reminder was already sent recently. Please wait 12 hours before sending another.');
    }

    type StaffRole = 'admin' | 'accountant' | 'reviewer' | 'auditor' | 'senior_accountant';
    const allowedTargetRoles: StaffRole[] = ['senior_accountant', 'reviewer', 'admin'];
    let targetRoles: StaffRole[] = ['admin'];
    if (targetRole && allowedTargetRoles.includes(targetRole)) {
        targetRoles = [targetRole as StaffRole];
    } else if (['pending', 'requested', 'pending_review', 'revision_requested'].includes(status)) {
        targetRoles = ['senior_accountant'];
    } else if (status === 'pending_reviewer') {
        targetRoles = ['reviewer'];
    } else if (['reviewed', 'pending_approval'].includes(status)) {
        targetRoles = ['admin'];
    }

    const senderName = callerData.name || callerData.email || 'A user';
    const amt = docData.amount !== undefined ? `${Number(docData.amount).toLocaleString()} RWF` : '';
    const subjectName = docData.memberName || docData.userName || docData.title || docData.description || '';
    const humanSummary = [amt, subjectName ? `for ${subjectName}` : ''].filter(Boolean).join(' ');
    const targetUrl = `${cfg.actionUrl}${cfg.actionUrl.includes('?') ? '&' : '?'}highlight=${encodeURIComponent(String(entityId))}`;
    const trimmedMessage = typeof customMessage === 'string' ? customMessage.trim() : '';

    await notifyRoles(db, targetRoles, {
        title: `Approval Reminder: ${cfg.label}`,
        message: `${senderName} has sent you a reminder on the ${cfg.label}${humanSummary ? ` (${humanSummary})` : ''}. Please review/approve the request.${trimmedMessage ? ` Note: "${trimmedMessage}"` : ''}`,
        type: 'system',
        severity: 'warning',
        actionUrl: targetUrl,
        metadata: { entityType, entityId, remindedBy: request.auth.uid, repeatDaily: Boolean(repeatDaily) },
    });

    await docRef.update({
        lastRemindedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastRemindedBy: request.auth.uid,
        reminderRepeatDaily: Boolean(repeatDaily),
        reminderTargetRole: targetRole && allowedTargetRoles.includes(targetRole) ? targetRole : null,
        reminderCustomMessage: trimmedMessage || null,
    });

    await db.collection('audit_logs').add({
        adminId: request.auth.uid,
        action: 'SEND_APPROVAL_REMINDER',
        justification: `Sent approval reminder for ${cfg.label} (${entityId})`,
        details: { entityType, entityId, status, targetRoles },
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, targetRoles };
});
