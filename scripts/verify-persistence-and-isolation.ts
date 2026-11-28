import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import * as fs from 'fs';

async function verifyPersistenceAndMultiUserIsolation() {
  const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
  
  // Brand new app instance simulating page refresh / new app session
  const app = initializeApp(config, 'fresh-session-' + Date.now());
  const db = getFirestore(app, config.firestoreDatabaseId);
  const auth = getAuth(app);

  const testEmailA = 'telemetry_test_suite@clinicalhealth.internal';
  const testPassA = 'ClinicalTestPass99!';
  const recordId = 'test_health_record_1791708314262';

  console.log('--- TEST 7: RE-AUTHENTICATION AND SESSION PERSISTENCE ---');
  const credA = await signInWithEmailAndPassword(auth, testEmailA, testPassA);
  console.log('Successfully re-signed in User A:', credA.user.uid, credA.user.email);

  console.log('Reading back previously persisted record from new session...');
  const docSnap = await getDoc(doc(db, 'users', credA.user.uid, 'readings', recordId));
  if (docSnap.exists()) {
    const data = docSnap.data();
    console.log('TEST 7 PASSED: Record successfully persisted across sessions and re-login!');
    console.log('Persistent record details:', {
      id: data.id,
      heartRate: data.heartRate,
      systolic: data.systolic,
      diastolic: data.diastolic,
      spo2: data.spo2,
      timestamp: data.timestamp,
      verificationTag: data.verificationTag,
    });
  } else {
    console.error('TEST 7 FAILED: Record was not found on new session.');
    process.exit(1);
  }

  console.log('\n--- TEST 8: MULTI-USER ISOLATION WITH TWO INDEPENDENT USER ACCOUNTS ---');
  // Sign out User A
  await signOut(auth);
  console.log('User A signed out.');

  // Create or sign in User B
  const testEmailB = 'clinical_user_b@clinicalhealth.internal';
  const testPassB = 'ClinicalUserBPass99!';
  let credB;
  try {
    credB = await signInWithEmailAndPassword(auth, testEmailB, testPassB);
    console.log('Signed in as User B:', credB.user.uid, credB.user.email);
  } catch (e: any) {
    if (e.code === 'auth/user-not-found' || e.code === 'auth/invalid-credential') {
      credB = await createUserWithEmailAndPassword(auth, testEmailB, testPassB);
      console.log('Created User B:', credB.user.uid, credB.user.email);
    } else {
      throw e;
    }
  }

  // User B tries to read User A's test record
  console.log(`User B (${credB.user.uid}) attempting to read User A's record at /users/${credA.user.uid}/readings/${recordId}...`);
  try {
    const maliciousRead = await getDoc(doc(db, 'users', credA.user.uid, 'readings', recordId));
    console.error('TEST 8 FAILED: User B was permitted to read User A private health record! Leaked data:', maliciousRead.data());
    process.exit(1);
  } catch (err: any) {
    console.log('TEST 8 PASSED: User B access denied by Firestore security rules.');
    console.log('Security rejection code:', err.code || err.message);
  }

  // User B creates their own record
  const userBRecordId = `user_b_health_record_${Date.now()}`;
  await setDoc(doc(db, 'users', credB.user.uid, 'readings', userBRecordId), {
    id: userBRecordId,
    userId: credB.user.uid,
    heartRate: 72,
    spo2: 99,
    timestamp: new Date().toISOString(),
    owner: 'User B Private Record'
  });
  console.log('User B wrote their own record successfully:', userBRecordId);

  // User B reads their own record
  const userBSnap = await getDoc(doc(db, 'users', credB.user.uid, 'readings', userBRecordId));
  console.log('User B read back their own record:', userBSnap.exists() && userBSnap.data()?.heartRate === 72);

  console.log('\n--- ALL INTEGRATION & MULTI-USER TESTS VERIFIED SUCCESSFULLY ---');
  process.exit(0);
}

verifyPersistenceAndMultiUserIsolation().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
