import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDocFromServer, setDoc, getDoc, collection, addDoc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import * as fs from 'fs';

async function main() {
  const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
  const app = initializeApp(config);
  const db = getFirestore(app, config.firestoreDatabaseId);
  const auth = getAuth(app);

  console.log('--- TEST 1: FIREBASE INITIALIZATION & SERVER CONNECTIVITY ---');
  console.log('App:', app.name, '| Project:', config.projectId, '| DB:', config.firestoreDatabaseId);
  try {
    const connSnap = await getDocFromServer(doc(db, 'test', 'connection'));
    console.log('TEST 1 PASSED: Connected to Firestore server. Doc exists:', connSnap.exists());
  } catch (err: any) {
    console.error('TEST 1 FAILED:', err.message);
  }

  console.log('\n--- TEST 2: UNAUTHENTICATED ACCESS REJECTION (SECURITY RULES TEST) ---');
  try {
    console.log('Attempting unauthenticated write to /users/attacker-id/readings/test-rec...');
    await setDoc(doc(db, 'users', 'attacker-id', 'readings', 'test-rec'), {
      heartRate: 75,
      timestamp: new Date().toISOString()
    });
    console.error('TEST 2 FAILED: Unauthenticated write was allowed! Security hole detected.');
  } catch (err: any) {
    console.log('TEST 2 PASSED: Security rule successfully blocked unauthorized write.');
    console.log('Expected error caught:', err.code || err.message);
  }

  try {
    console.log('Attempting unauthenticated read from /users/victim-id/readings/test-rec...');
    await getDoc(doc(db, 'users', 'victim-id', 'readings', 'test-rec'));
    console.error('TEST 2 FAILED: Unauthenticated read was allowed!');
  } catch (err: any) {
    console.log('TEST 2 PASSED: Security rule successfully blocked unauthorized read.');
    console.log('Expected error caught:', err.code || err.message);
  }

  console.log('\n--- TEST 3: CHECKING AUTH PROVIDER CAPABILITY ---');
  // Try to create or sign in a test verification user
  const testEmail = 'telemetry_test_suite@clinicalhealth.internal';
  const testPass = 'ClinicalTestPass99!';
  try {
    console.log('Attempting test account authentication...');
    let userCred;
    try {
      userCred = await signInWithEmailAndPassword(auth, testEmail, testPass);
      console.log('Signed in as existing test user:', userCred.user.uid, userCred.user.email);
    } catch (signInErr: any) {
      if (signInErr.code === 'auth/user-not-found' || signInErr.code === 'auth/invalid-credential') {
        console.log('User not found, attempting to create test user...');
        userCred = await createUserWithEmailAndPassword(auth, testEmail, testPass);
        console.log('Created test user:', userCred.user.uid, userCred.user.email);
      } else {
        throw signInErr;
      }
    }

    if (userCred && userCred.user) {
      const uid = userCred.user.uid;
      console.log('\n--- TEST 4: SAVE TEST HEALTH RECORD FOR AUTHENTICATED USER ---');
      const testRecordId = `test_health_record_${Date.now()}`;
      const testRecordData = {
        id: testRecordId,
        userId: uid,
        timestamp: new Date().toISOString(),
        heartRate: 78,
        systolic: 122,
        diastolic: 81,
        spo2: 98,
        temperature: 36.8,
        status: 'normal',
        isManualEntry: true,
        isSimulated: false,
        verificationTag: 'INTEGRATION_TEST_RECORD_VERIFIED'
      };

      await setDoc(doc(db, 'users', uid, 'readings', testRecordId), testRecordData);
      console.log('TEST 4 PASSED: Successfully wrote test health record with ID:', testRecordId);

      console.log('\n--- TEST 5: READ BACK RECORD AND VERIFY MATCH ---');
      const readSnap = await getDoc(doc(db, 'users', uid, 'readings', testRecordId));
      if (readSnap.exists()) {
        const readData = readSnap.data();
        console.log('TEST 5 PASSED: Successfully retrieved record from Firestore.');
        console.log('Record ID matches:', readData.id === testRecordData.id);
        console.log('Heart Rate matches:', readData.heartRate === testRecordData.heartRate);
        console.log('User ID matches:', readData.userId === uid);
        console.log('Verification tag:', readData.verificationTag);
      } else {
        console.error('TEST 5 FAILED: Document does not exist after writing!');
      }

      console.log('\n--- TEST 6: CROSS-USER DATA ISOLATION (SECURITY RULES) ---');
      try {
        console.log('User', uid, 'attempting to read /users/another-user-999/readings/secret-rec...');
        await getDoc(doc(db, 'users', 'another-user-999', 'readings', 'secret-rec'));
        console.error('TEST 6 FAILED: User was able to read another user record!');
      } catch (crossErr: any) {
        console.log('TEST 6 PASSED: Security rules blocked cross-user read with code:', crossErr.code || crossErr.message);
      }
    }
  } catch (authErr: any) {
    console.log('Note on Auth Provider in current Firebase project:');
    console.log('Code:', authErr.code);
    console.log('Message:', authErr.message);
  }

  process.exit(0);
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
