import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  getDocFromServer
} from 'firebase/firestore';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  GoogleAuthProvider
} from 'firebase/auth';
import * as fs from 'fs';

interface TestReport {
  testId: string;
  name: string;
  passed: boolean;
  actualResult: any;
  error?: string;
}

const testResults: TestReport[] = [];

function recordTest(testId: string, name: string, passed: boolean, actualResult: any, error?: string) {
  testResults.push({ testId, name, passed, actualResult, error });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`[${status}] ${testId}: ${name}`);
  if (error) console.log(`   Error: ${error}`);
  else console.log(`   Result:`, typeof actualResult === 'object' ? JSON.stringify(actualResult) : actualResult);
}

async function runFullVerification() {
  console.log('================================================================');
  console.log('SMART HEALTH: END-TO-END FIREBASE & SECURITY VERIFICATION');
  console.log('Timestamp:', new Date().toISOString());
  console.log('================================================================\n');

  const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

  // -------------------------------------------------------------
  // TEST 1: Firebase Initialization & Server Connection
  // -------------------------------------------------------------
  let app = initializeApp(config, 'e2e-session-primary');
  let db = getFirestore(app, config.firestoreDatabaseId);
  let auth = getAuth(app);

  try {
    const handshake = await getDocFromServer(doc(db, 'test', 'connection'));
    recordTest('TEST-1', 'Firebase Initialization & Cloud Server Handshake', true, {
      projectId: config.projectId,
      firestoreDatabaseId: config.firestoreDatabaseId,
      connectedToServer: true,
      testDocExists: handshake.exists()
    });
  } catch (err: any) {
    recordTest('TEST-1', 'Firebase Initialization & Cloud Server Handshake', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 2: Email/Password Sign Up with New Test Account
  // -------------------------------------------------------------
  const now = Date.now();
  const testEmail1 = `telemetry_patient_${now}@clinicalhealth.internal`;
  const testPass1 = 'ClinicalE2E!Pass2026';
  const testName1 = `Patient Alpha ${now.toString().slice(-4)}`;
  let user1Uid = '';

  try {
    const userCred = await createUserWithEmailAndPassword(auth, testEmail1, testPass1);
    await updateProfile(userCred.user, { displayName: testName1 });
    user1Uid = userCred.user.uid;

    recordTest('TEST-2', 'Email/Password Sign Up & Auth Registration', true, {
      uid: user1Uid,
      email: userCred.user.email,
      displayName: userCred.user.displayName,
      authProvider: 'password'
    });
  } catch (err: any) {
    recordTest('TEST-2', 'Email/Password Sign Up & Auth Registration', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 3A: Login with Valid Credentials
  // -------------------------------------------------------------
  try {
    await signOut(auth);
    const loginCred = await signInWithEmailAndPassword(auth, testEmail1, testPass1);
    recordTest('TEST-3A', 'Login with Valid Credentials', loginCred.user.uid === user1Uid, {
      uid: loginCred.user.uid,
      email: loginCred.user.email,
      authenticated: true
    });
  } catch (err: any) {
    recordTest('TEST-3A', 'Login with Valid Credentials', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 3B: Rejection of Invalid Credentials (Negative Test)
  // -------------------------------------------------------------
  try {
    await signOut(auth);
    let rejectedAsExpected = false;
    let caughtErrorCode = '';
    try {
      await signInWithEmailAndPassword(auth, testEmail1, 'WRONG_INVALID_PASSWORD_999!');
    } catch (invErr: any) {
      rejectedAsExpected = true;
      caughtErrorCode = invErr.code || invErr.message;
    }

    recordTest('TEST-3B', 'Invalid Credentials Rejection', rejectedAsExpected, {
      expectedRejection: true,
      firebaseErrorCode: caughtErrorCode
    });
  } catch (err: any) {
    recordTest('TEST-3B', 'Invalid Credentials Rejection', false, null, err.message);
  }

  // Re-sign in User 1 for subsequent authorized operations
  await signInWithEmailAndPassword(auth, testEmail1, testPass1);

  // -------------------------------------------------------------
  // TEST 4A: Save Emergency Contacts and Profile to Cloud Firestore
  // -------------------------------------------------------------
  const emergencyContacts = [
    {
      id: `contact_${now}_1`,
      userId: user1Uid,
      name: 'Dr. Evelyn Reed (Cardiology On-Call)',
      relationship: 'Attending Cardiologist',
      phoneNumber: '+1-555-019-2831',
      priorityOrder: 1,
      notifyOnThresholdViolation: true
    },
    {
      id: `contact_${now}_2`,
      userId: user1Uid,
      name: 'Marcus Reed',
      relationship: 'Next of Kin / Spouse',
      phoneNumber: '+1-555-019-9942',
      priorityOrder: 2,
      notifyOnThresholdViolation: false
    }
  ];

  try {
    // Save user profile document
    await setDoc(doc(db, 'users', user1Uid), {
      id: user1Uid,
      userId: user1Uid,
      email: testEmail1,
      name: testName1,
      role: 'patient',
      emergencyContacts: emergencyContacts,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // Save contacts in subcollection for granular indexing
    for (const c of emergencyContacts) {
      await setDoc(doc(db, 'users', user1Uid, 'emergencyContacts', c.id), c);
    }

    recordTest('TEST-4A', 'Save Emergency Contacts & Profile to Cloud Firestore', true, {
      path: `users/${user1Uid}`,
      contactsSavedCount: emergencyContacts.length
    });
  } catch (err: any) {
    recordTest('TEST-4A', 'Save Emergency Contacts & Profile to Cloud Firestore', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 4B: Save Biometric Health Reading to Cloud Firestore
  // -------------------------------------------------------------
  const testReadingId = `reading_audit_${now}`;
  const testReading = {
    id: testReadingId,
    userId: user1Uid,
    timestamp: new Date().toISOString(),
    epochMs: now,
    heartRate: 76,
    systolic: 118,
    diastolic: 78,
    spo2: 99,
    temperature: 36.7,
    status: 'normal',
    isManualEntry: true,
    isSimulated: false,
    auditVerificationCode: `E2E_VERIFY_${now}`
  };

  try {
    await setDoc(doc(db, 'users', user1Uid, 'readings', testReadingId), testReading);
    recordTest('TEST-4B', 'Save Health Record to Cloud Firestore', true, {
      readingId: testReadingId,
      path: `users/${user1Uid}/readings/${testReadingId}`,
      heartRate: 76
    });
  } catch (err: any) {
    recordTest('TEST-4B', 'Save Health Record to Cloud Firestore', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 4C: Session Refresh & Record Retrieval (Persistence Check)
  // -------------------------------------------------------------
  try {
    // Tear down session completely to simulate closing browser / page refresh
    await signOut(auth);
    app = initializeApp(config, `e2e-session-refreshed-${now}`);
    db = getFirestore(app, config.firestoreDatabaseId);
    auth = getAuth(app);

    // Re-login after refresh
    const freshLogin = await signInWithEmailAndPassword(auth, testEmail1, testPass1);

    // Retrieve profile
    const userProfileSnap = await getDoc(doc(db, 'users', freshLogin.user.uid));
    const profileData = userProfileSnap.data();

    // Retrieve reading
    const readingSnap = await getDoc(doc(db, 'users', freshLogin.user.uid, 'readings', testReadingId));
    const readingData = readingSnap.data();

    // Retrieve contacts
    const contactsSnap = await getDocs(collection(db, 'users', freshLogin.user.uid, 'emergencyContacts'));

    const profileMatches = profileData?.id === user1Uid && profileData?.email === testEmail1;
    const readingMatches = readingData?.id === testReadingId && readingData?.heartRate === 76;
    const contactsCountMatches = contactsSnap.size === emergencyContacts.length;

    recordTest(
      'TEST-4C',
      'Record Retrieval Across App Refresh & Re-Authentication',
      profileMatches && readingMatches && contactsCountMatches,
      {
        profilePreserved: profileMatches,
        readingPreserved: readingMatches,
        retrievedHeartRate: readingData?.heartRate,
        emergencyContactsRetrievedCount: contactsSnap.size,
        firstContactName: profileData?.emergencyContacts?.[0]?.name
      }
    );
  } catch (err: any) {
    recordTest('TEST-4C', 'Record Retrieval Across App Refresh & Re-Authentication', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 5: Multi-User Security & Cross-Account Data Isolation
  // -------------------------------------------------------------
  const testEmail2 = `telemetry_patient_user2_${now}@clinicalhealth.internal`;
  const testPass2 = 'ClinicalUser2!Pass2026';
  let user2Uid = '';

  try {
    await signOut(auth);
    const user2Cred = await createUserWithEmailAndPassword(auth, testEmail2, testPass2);
    user2Uid = user2Cred.user.uid;

    let crossReadBlocked = false;
    let crossWriteBlocked = false;
    let crossReadErrorCode = '';
    let crossWriteErrorCode = '';

    // User 2 attempts unauthorized read of User 1's records
    try {
      await getDoc(doc(db, 'users', user1Uid, 'readings', testReadingId));
    } catch (secErr: any) {
      crossReadBlocked = true;
      crossReadErrorCode = secErr.code || secErr.message;
    }

    // User 2 attempts unauthorized write into User 1's emergency contacts
    try {
      await setDoc(doc(db, 'users', user1Uid, 'emergencyContacts', 'malicious_contact'), {
        name: 'Attacker Injection'
      });
    } catch (secErr: any) {
      crossWriteBlocked = true;
      crossWriteErrorCode = secErr.code || secErr.message;
    }

    // User 2 writes their own legitimate record
    const user2ReadingId = `user2_reading_${now}`;
    await setDoc(doc(db, 'users', user2Uid, 'readings', user2ReadingId), {
      id: user2ReadingId,
      userId: user2Uid,
      heartRate: 68,
      status: 'normal'
    });
    const user2OwnSnap = await getDoc(doc(db, 'users', user2Uid, 'readings', user2ReadingId));
    const user2CanAccessOwnData = user2OwnSnap.exists();

    const rulesEnforced = crossReadBlocked && crossWriteBlocked && user2CanAccessOwnData;

    recordTest('TEST-5', 'Cross-User Isolation & Security Rules Enforcement', rulesEnforced, {
      unauthorizedReadBlocked: crossReadBlocked,
      unauthorizedReadErrorCode: crossReadErrorCode,
      unauthorizedWriteBlocked: crossWriteBlocked,
      unauthorizedWriteErrorCode: crossWriteErrorCode,
      user2OwnDataAccessible: user2CanAccessOwnData
    });
  } catch (err: any) {
    recordTest('TEST-5', 'Cross-User Isolation & Security Rules Enforcement', false, null, err.message);
  }

  // -------------------------------------------------------------
  // TEST 6: Google Sign-In Configuration Check
  // -------------------------------------------------------------
  try {
    const googleProv = new GoogleAuthProvider();
    const hasClientId = typeof config.oAuthClientId === 'string' && config.oAuthClientId.includes('apps.googleusercontent.com');
    const hasAuthDomain = typeof config.authDomain === 'string' && config.authDomain.length > 0;

    recordTest('TEST-6', 'Google Sign-In Configuration & Provider Settings', hasClientId && hasAuthDomain, {
      providerId: googleProv.providerId,
      authDomain: config.authDomain,
      oAuthClientIdConfigured: hasClientId,
      oAuthClientId: config.oAuthClientId,
      interactiveRequirement: 'Browser popup/redirect (requires interactive user consent screen in client viewport)'
    });
  } catch (err: any) {
    recordTest('TEST-6', 'Google Sign-In Configuration & Provider Settings', false, null, err.message);
  }

  console.log('\n================================================================');
  console.log('SUMMARY OF TESTS');
  console.log('================================================================');
  const allPassed = testResults.every(t => t.passed);
  console.log(`Total Tests: ${testResults.length} | Passed: ${testResults.filter(t => t.passed).length} | Failed: ${testResults.filter(t => !t.passed).length}`);
  console.log(`Overall Result: ${allPassed ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}`);
  console.log('================================================================\n');

  process.exit(allPassed ? 0 : 1);
}

runFullVerification().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
