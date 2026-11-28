import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, terminate } from 'firebase/firestore';
import { getAuth, signInAnonymously, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

async function run() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  const auth = getAuth(app);

  console.log('Testing unauthenticated write to /users/unauth/readings/test-1...');
  try {
    await setDoc(doc(db, 'users', 'unauth', 'readings', 'test-1'), { test: true });
    console.log('UNEXPECTED: Unauthenticated write succeeded!');
  } catch (e: any) {
    console.log('EXPECTED: Unauthenticated write blocked with:', e.code || e.message);
  }

  console.log('\nTesting Auth providers...');
  // Test Anonymous
  try {
    const anonRes = await signInAnonymously(auth);
    console.log('Anonymous auth succeeded! UID:', anonRes.user.uid);
  } catch (e: any) {
    console.log('Anonymous auth failed:', e.code || e.message);
  }

  // Test Email/Password
  const testEmail = `test.clinical.verification.${Date.now()}@healthpulse-test.org`;
  const testPass = 'ClinicalPass2026!';
  try {
    const cred = await createUserWithEmailAndPassword(auth, testEmail, testPass);
    console.log('Email/Password create user succeeded! UID:', cred.user.uid);
  } catch (e: any) {
    console.log('Email/Password createUser failed:', e.code || e.message);
  }

  await terminate(db);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
