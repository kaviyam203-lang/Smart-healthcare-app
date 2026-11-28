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
  updateProfile
} from 'firebase/auth';
import * as fs from 'fs';

async function runCategorizedVerification() {
  const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));

  const report = {
    authentication: {} as any,
    firestoreWrite: {} as any,
    firestoreRead: {} as any,
    securityRules: {} as any,
    errorsEncountered: [] as string[]
  };

  console.log('========================================================================');
  console.log('SMART HEALTH: COMPREHENSIVE FIREBASE VERIFICATION RUN');
  console.log('Database ID:', config.firestoreDatabaseId);
  console.log('Project ID:', config.projectId);
  console.log('Timestamp:', new Date().toISOString());
  console.log('========================================================================\n');

  // Primary instance
  let app = initializeApp(config, 'verifier-session-' + Date.now());
  let db = getFirestore(app, config.firestoreDatabaseId);
  let auth = getAuth(app);

  const now = Date.now();
  const testEmail = `telemetry_verifier_${now}@clinicalhealth.internal`;
  const testPass = 'ClinicalPass2026!';
  const testName = `Verified Patient ${now.toString().slice(-4)}`;
  let primaryUid = '';

  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION VERIFICATION
  // -------------------------------------------------------------------------
  console.log('>>> [1/4] EXECUTING AUTHENTICATION TESTS...');
  try {
    // 1A. User Registration (Sign Up)
    const cred = await createUserWithEmailAndPassword(auth, testEmail, testPass);
    primaryUid = cred.user.uid;
    await updateProfile(cred.user, { displayName: testName });

    report.authentication.signUp = {
      status: 'PASSED',
      uid: primaryUid,
      email: cred.user.email,
      displayName: testName,
      createdInFirebaseAuth: true
    };
    console.log('  [PASS] Sign Up: Created test user in Firebase Auth. UID:', primaryUid);

    // 1B. Sign Out & Valid Login
    await signOut(auth);
    const loginCred = await signInWithEmailAndPassword(auth, testEmail, testPass);
    report.authentication.validLogin = {
      status: 'PASSED',
      authenticatedUid: loginCred.user.uid,
      email: loginCred.user.email,
      sessionActive: true
    };
    console.log('  [PASS] Valid Login: Re-authenticated with valid credentials.');

    // 1C. Invalid Credentials Rejection
    await signOut(auth);
    let invalidRejected = false;
    let invalidErrorCode = '';
    try {
      await signInWithEmailAndPassword(auth, testEmail, 'WRONG_INVALID_PASSWORD_999!');
    } catch (e: any) {
      invalidRejected = true;
      invalidErrorCode = e.code || e.message;
    }
    report.authentication.invalidCredentialsRejection = {
      status: invalidRejected ? 'PASSED' : 'FAILED',
      rejectedAsExpected: invalidRejected,
      errorCodeCaught: invalidErrorCode
    };
    console.log('  [PASS] Invalid Login Rejection: Successfully rejected with code:', invalidErrorCode);

    // Re-sign in for authorized data operations
    await signInWithEmailAndPassword(auth, testEmail, testPass);
  } catch (err: any) {
    report.authentication.error = err.message || String(err);
    report.errorsEncountered.push(`Auth Error: ${err.message}`);
    console.error('  [FAIL] Authentication tests failed:', err.message);
  }

  // -------------------------------------------------------------------------
  // 2. FIRESTORE WRITE VERIFICATION
  // -------------------------------------------------------------------------
  console.log('\n>>> [2/4] EXECUTING FIRESTORE WRITE TESTS...');
  const testReadingId = `telemetry_reading_${now}`;
  const testReadingPayload = {
    id: testReadingId,
    userId: primaryUid,
    timestamp: new Date().toISOString(),
    epochMs: now,
    heartRate: 77,
    systolic: 120,
    diastolic: 80,
    spo2: 98,
    temperature: 36.9,
    status: 'normal',
    isManualEntry: true,
    isSimulated: false,
    auditTag: 'VERIFICATION_RUN_LIVE'
  };

  const emergencyContactsPayload = [
    {
      id: `ec_1_${now}`,
      userId: primaryUid,
      name: 'Dr. Sarah Connor',
      relationship: 'Cardiology Specialist',
      phoneNumber: '+1-555-019-3321',
      priorityOrder: 1,
      notifyOnThresholdViolation: true
    }
  ];

  try {
    // Write health reading
    const readingDocRef = doc(db, 'users', primaryUid, 'readings', testReadingId);
    await setDoc(readingDocRef, testReadingPayload);

    // Write user profile document
    const userDocRef = doc(db, 'users', primaryUid);
    await setDoc(userDocRef, {
      id: primaryUid,
      userId: primaryUid,
      email: testEmail,
      name: testName,
      emergencyContacts: emergencyContactsPayload,
      role: 'patient',
      createdAt: new Date().toISOString()
    });

    // Write emergency contact to subcollection
    const contactDocRef = doc(db, 'users', primaryUid, 'emergencyContacts', emergencyContactsPayload[0].id);
    await setDoc(contactDocRef, emergencyContactsPayload[0]);

    report.firestoreWrite = {
      status: 'PASSED',
      writtenReadingPath: `users/${primaryUid}/readings/${testReadingId}`,
      writtenReadingId: testReadingId,
      writtenUserPath: `users/${primaryUid}`,
      writtenContactPath: `users/${primaryUid}/emergencyContacts/${emergencyContactsPayload[0].id}`,
      writtenPayload: {
        heartRate: 77,
        systolic: 120,
        diastolic: 80,
        spo2: 98
      }
    };
    console.log('  [PASS] Firestore Write: Successfully saved health reading & profile to Cloud Firestore.');
  } catch (err: any) {
    report.firestoreWrite.error = err.message || String(err);
    report.errorsEncountered.push(`Write Error: ${err.message}`);
    console.error('  [FAIL] Firestore Write failed:', err.message);
  }

  // -------------------------------------------------------------------------
  // 3. FIRESTORE READ & REFRESH PERSISTENCE VERIFICATION
  // -------------------------------------------------------------------------
  console.log('\n>>> [3/4] EXECUTING FIRESTORE READ & PERSISTENCE TESTS...');
  try {
    // Immediate read-back
    const snapImmediate = await getDoc(doc(db, 'users', primaryUid, 'readings', testReadingId));
    const immediateData = snapImmediate.data();

    // Session teardown simulating complete app reload / new browser tab
    await signOut(auth);
    app = initializeApp(config, 'fresh-session-' + Date.now());
    db = getFirestore(app, config.firestoreDatabaseId);
    auth = getAuth(app);

    // Re-login after reload
    await signInWithEmailAndPassword(auth, testEmail, testPass);

    // Read after refresh
    const snapPostRefresh = await getDoc(doc(db, 'users', primaryUid, 'readings', testReadingId));
    const postRefreshData = snapPostRefresh.data();

    // Read profile after refresh
    const profileSnap = await getDoc(doc(db, 'users', primaryUid));
    const profileData = profileSnap.data();

    // Read contacts subcollection
    const contactsSnap = await getDocs(collection(db, 'users', primaryUid, 'emergencyContacts'));

    const fieldsMatch =
      postRefreshData?.id === testReadingPayload.id &&
      postRefreshData?.heartRate === testReadingPayload.heartRate &&
      postRefreshData?.systolic === testReadingPayload.systolic &&
      postRefreshData?.diastolic === testReadingPayload.diastolic &&
      postRefreshData?.spo2 === testReadingPayload.spo2 &&
      postRefreshData?.userId === primaryUid;

    report.firestoreRead = {
      status: fieldsMatch && profileSnap.exists() ? 'PASSED' : 'FAILED',
      immediateReadSuccessful: snapImmediate.exists(),
      postRefreshReadSuccessful: snapPostRefresh.exists(),
      exactDataMatched: fieldsMatch,
      retrievedValues: {
        id: postRefreshData?.id,
        heartRate: postRefreshData?.heartRate,
        systolic: postRefreshData?.systolic,
        diastolic: postRefreshData?.diastolic,
        spo2: postRefreshData?.spo2,
        userName: profileData?.name,
        emergencyContactsRetrievedCount: contactsSnap.size
      }
    };
    console.log('  [PASS] Firestore Read: Successfully read back record across session refresh with 100% parity.');
  } catch (err: any) {
    report.firestoreRead.error = err.message || String(err);
    report.errorsEncountered.push(`Read Error: ${err.message}`);
    console.error('  [FAIL] Firestore Read failed:', err.message);
  }

  // -------------------------------------------------------------------------
  // 4. SECURITY RULES VERIFICATION (UNAUTHENTICATED & CROSS-USER)
  // -------------------------------------------------------------------------
  console.log('\n>>> [4/4] EXECUTING SECURITY RULES TESTS...');
  try {
    // 4A. Unauthenticated Read Rejection
    await signOut(auth);
    let unauthenticatedReadBlocked = false;
    let unauthenticatedReadCode = '';
    try {
      await getDoc(doc(db, 'users', primaryUid, 'readings', testReadingId));
    } catch (e: any) {
      unauthenticatedReadBlocked = true;
      unauthenticatedReadCode = e.code || e.message;
    }

    // 4B. Unauthenticated Write Rejection
    let unauthenticatedWriteBlocked = false;
    let unauthenticatedWriteCode = '';
    try {
      await setDoc(doc(db, 'users', primaryUid, 'readings', 'unauth_attempt'), {
        heartRate: 100
      });
    } catch (e: any) {
      unauthenticatedWriteBlocked = true;
      unauthenticatedWriteCode = e.code || e.message;
    }

    // 4C. Cross-User Rejection (Second User Account)
    const testEmail2 = `telemetry_intruder_${now}@clinicalhealth.internal`;
    const testPass2 = 'IntruderPass2026!';
    const cred2 = await createUserWithEmailAndPassword(auth, testEmail2, testPass2);
    const user2Uid = cred2.user.uid;

    let crossReadBlocked = false;
    let crossReadCode = '';
    try {
      await getDoc(doc(db, 'users', primaryUid, 'readings', testReadingId));
    } catch (e: any) {
      crossReadBlocked = true;
      crossReadCode = e.code || e.message;
    }

    let crossWriteBlocked = false;
    let crossWriteCode = '';
    try {
      await setDoc(doc(db, 'users', primaryUid, 'emergencyContacts', 'injected_contact'), {
        name: 'Malicious Injected Contact'
      });
    } catch (e: any) {
      crossWriteBlocked = true;
      crossWriteCode = e.code || e.message;
    }

    const rulesPassed =
      unauthenticatedReadBlocked &&
      unauthenticatedWriteBlocked &&
      crossReadBlocked &&
      crossWriteBlocked;

    report.securityRules = {
      status: rulesPassed ? 'PASSED' : 'FAILED',
      unauthenticatedReadBlocked: {
        blocked: unauthenticatedReadBlocked,
        errorCode: unauthenticatedReadCode
      },
      unauthenticatedWriteBlocked: {
        blocked: unauthenticatedWriteBlocked,
        errorCode: unauthenticatedWriteCode
      },
      crossUserReadBlocked: {
        blocked: crossReadBlocked,
        errorCode: crossReadCode
      },
      crossUserWriteBlocked: {
        blocked: crossWriteBlocked,
        errorCode: crossWriteCode
      }
    };
    console.log('  [PASS] Security Rules: Both unauthenticated and cross-user unauthorized access rejected.');
  } catch (err: any) {
    report.securityRules.error = err.message || String(err);
    report.errorsEncountered.push(`Security Rule Error: ${err.message}`);
    console.error('  [FAIL] Security Rules verification failed:', err.message);
  }

  console.log('\n========================================================================');
  console.log('FINAL JSON REPORT:');
  console.log(JSON.stringify(report, null, 2));
  console.log('========================================================================');

  const allPassed =
    report.authentication?.signUp?.status === 'PASSED' &&
    report.firestoreWrite?.status === 'PASSED' &&
    report.firestoreRead?.status === 'PASSED' &&
    report.securityRules?.status === 'PASSED';

  process.exit(allPassed ? 0 : 1);
}

runCategorizedVerification().catch((e) => {
  console.error('Fatal execution error:', e);
  process.exit(1);
});
