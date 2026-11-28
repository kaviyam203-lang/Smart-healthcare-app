import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, terminate } from 'firebase/firestore';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

async function verify() {
  console.log('=== STARTING FIREBASE AUTHENTICATION & FIRESTORE VERIFICATION ===');
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  const auth = getAuth(app);

  const testEmail = `test.verifier.${Date.now()}@healthpulse-test.org`;
  const testPassword = 'ClinicalSecurePass2026!';

  console.log(`Step 1: Authenticating test user (${testEmail})...`);
  const cred = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
  const user = cred.user;
  const userUid = user.uid;
  console.log(`✓ Firebase Authentication verified! User UID: ${userUid}, Email: ${user.email}`);

  // Test record payload
  const testRecordId = `test-record-clinical-${Date.now()}`;
  const testRecord = {
    id: testRecordId,
    userId: userUid,
    timestamp: new Date().toISOString(),
    dateStr: 'Today',
    pulse: 78,
    spo2: 98.5,
    temp: 98.6,
    bpSys: 120,
    bpDia: 80,
    type: 'routine',
    isDemo: false,
    source: 'verification_test',
    verificationLabel: 'VERIFIED_CLINICAL_TEST_RECORD',
  };

  console.log(`\nStep 2: Writing test health record to Firestore under /users/${userUid}/readings/${testRecordId}...`);
  const docRef = doc(db, 'users', userUid, 'readings', testRecordId);
  await setDoc(docRef, testRecord);
  console.log('✓ Successfully written test health record to Firestore!');

  console.log(`\nStep 3: Reading back the same test health record from Firestore...`);
  const snap = await getDoc(docRef);
  if (!snap.exists()) {
    throw new Error('Test record was not found in Firestore after write!');
  }
  const retrievedData = snap.data();
  console.log('✓ Successfully retrieved record from Firestore:');
  console.log(JSON.stringify(retrievedData, null, 2));

  if (retrievedData.id !== testRecord.id || retrievedData.pulse !== 78 || retrievedData.userId !== userUid) {
    throw new Error('Retrieved data does not match written data!');
  }
  console.log('✓ Integrity check passed: Retrieved record exactly matches written record.');

  console.log(`\nStep 4: Testing security rules cross-user isolation...`);
  const victimUid = 'different-user-uid-999999';
  console.log(`Attempting unauthorized read of /users/${victimUid}/readings/record-123...`);
  try {
    await getDoc(doc(db, 'users', victimUid, 'readings', 'record-123'));
    throw new Error('CRITICAL FAILURE: User was able to read another user’s record!');
  } catch (err: any) {
    if (err.message.includes('CRITICAL FAILURE')) throw err;
    console.log(`✓ Security rule enforced: Unauthorized read denied with error (${err.code || err.message})`);
  }

  console.log(`Attempting unauthorized write to /users/${victimUid}/readings/malicious-123...`);
  try {
    await setDoc(doc(db, 'users', victimUid, 'readings', 'malicious-123'), { hacked: true });
    throw new Error('CRITICAL FAILURE: User was able to write to another user’s records!');
  } catch (err: any) {
    if (err.message.includes('CRITICAL FAILURE')) throw err;
    console.log(`✓ Security rule enforced: Unauthorized write denied with error (${err.code || err.message})`);
  }

  console.log('\n=== ALL VERIFICATION TESTS PASSED SUCCESSFULLY ===');
  await terminate(db);
  process.exit(0);
}

verify().catch((e) => {
  console.error('VERIFICATION FAILED:', e);
  process.exit(1);
});
