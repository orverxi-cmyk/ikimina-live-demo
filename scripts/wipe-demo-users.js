/**
 * TERMINAL SCRIPT: Wipe Demo Users & Disable Demo Login Widget
 *
 * Run before transferring the app to an owner:
 *   npm run wipe-demo
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const serviceAccountPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.join(__dirname, '..', 'service-account.json');

if (fs.existsSync(serviceAccountPath)) {
  const serviceAccount = require(path.resolve(serviceAccountPath));
  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }
} else if (admin.apps.length === 0) {
  admin.initializeApp();
}

const DEMO_EMAILS = ['demo.admin@ikimina.rw', 'demo.member@ikimina.rw', 'demo.accountant@ikimina.rw', 'demo.reviewer@ikimina.rw'];

async function wipeDemoUsers() {
  const db = admin.firestore();
  console.log('\n🧹 Starting demo user cleanup...\n');

  for (const email of DEMO_EMAILS) {
    // 1. Delete from Firebase Authentication
    try {
      const userRecord = await admin.auth().getUserByEmail(email);
      await admin.auth().deleteUser(userRecord.uid);
      console.log(`✅ Deleted Firebase Auth account: ${email} (${userRecord.uid})`);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        console.log(`ℹ️  Auth account not found (already removed): ${email}`);
      } else {
        console.error(`❌ Failed to delete Auth account ${email}:`, err.message);
      }
    }

    // 2. Delete from Firestore 'users' collection
    const snap = await db.collection('users').where('email', '==', email).get();
    if (snap.empty) {
      console.log(`ℹ️  No Firestore user document found for: ${email}`);
    } else {
      const batch = db.batch();
      snap.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
      console.log(`✅ Deleted ${snap.size} Firestore user document(s) for: ${email}`);
    }
  }

  // 3. Disable the demo login widget in settings/financials
  await db.collection('settings').doc('financials').set(
    {
      showDemoLogins: false,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  console.log('✅ Set showDemoLogins = false in settings/financials');

  console.log('\n🎉 Demo cleanup complete! The app is ready for owner handover.\n');
  process.exit(0);
}

wipeDemoUsers().catch((err) => {
  console.error('\n❌ Demo cleanup failed:', err);
  process.exit(1);
});
