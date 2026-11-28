import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  getDocFromServer,
  updateDoc
} from 'firebase/firestore';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import * as fs from 'fs';

interface VerificationStepResult {
  step: string;
  name: string;
  status: 'PASS' | 'FAIL';
  details: Record<string, any>;
  error?: string;
}

const results: VerificationStepResult[] = [];

function recordResult(step: string, name: string, pass: boolean, details: Record<string, any>, error?: string) {
  const status: 'PASS' | 'FAIL' = pass ? 'PASS' : 'FAIL';
  results.push({ step, name, status, details, error });
  console.log(`[${status}] ${step}: ${name}`);
  if (error) {
    console.log(`       Error details: ${error}`);
  } else {
    console.log(`       Details: ${JSON.stringify(details)}`);
  }
}

async function main() {
  console.log('========================================================================');
  console.log('SMART HEALTH: CLINICAL TELEMETRY - COMPREHENSIVE E2E VERIFICATION RUN');
  console.log('Timestamp:', new Date().toISOString());
  console.log('========================================================================\n');

  const configPath = './firebase-applet-config.json';
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json not found!');
  }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  // --------------------------------------------------------------------------
  // STEP 1: Firebase Initialization & Project Connection
  // --------------------------------------------------------------------------
  let app = initializeApp(config, 'e2e-suite-' + Date.now());
  let db = getFirestore(app, config.firestoreDatabaseId);
  let auth = getAuth(app);

  let step1Pass = false;
  try {
    const handshake = await getDocFromServer(doc(db, 'test', 'connection'));
    step1Pass = true;
    recordResult('STEP-1', 'Firebase Initialization & Cloud Server Handshake', true, {
      projectId: config.projectId,
      firestoreDatabaseId: config.firestoreDatabaseId,
      connectedToServer: true,
      testDocExists: handshake.exists()
    });
  } catch (err: any) {
    recordResult('STEP-1', 'Firebase Initialization & Cloud Server Handshake', false, {
      projectId: config.projectId
    }, err.message);
  }

  // --------------------------------------------------------------------------
  // STEP 2: Email/Password Sign Up with New Test Account
  // --------------------------------------------------------------------------
  const now = Date.now();
  const testEmail1 = `telemetry_patient_e2e_${now}@clinicalhealth.internal`;
  const testPass1 = 'ClinicalE2E!Pass2026';
  const testName1 = `Verified Patient ${now.toString().slice(-4)}`;
  let user1Uid = '';

  try {
    const userCred = await createUserWithEmailAndPassword(auth, testEmail1, testPass1);
    await updateProfile(userCred.user, { displayName: testName1 });
    user1Uid = userCred.user.uid;

    recordResult('STEP-2', 'Firebase Email/Password Sign Up', true, {
      uid: user1Uid,
      email: userCred.user.email,
      displayName: userCred.user.displayName,
      authProvider: 'password'
    });
  } catch (err: any) {
    recordResult('STEP-2', 'Firebase Email/Password Sign Up', false, {
      emailAttempted: testEmail1
    }, err.message);
  }

  // --------------------------------------------------------------------------
  // STEP 3: Login, Logout, and Authentication Persistence
  // --------------------------------------------------------------------------
  try {
    // Sign out
    await signOut(auth);
    const signedOutUid = auth.currentUser?.uid || null;

    // Sign in again with valid credentials
    const loginCred = await signInWithEmailAndPassword(auth, testEmail1, testPass1);
    const loginSuccessful = loginCred.user.uid === user1Uid;

    recordResult('STEP-3', 'Login, Logout, and Auth Persistence', loginSuccessful && signedOutUid === null, {
      signOutClearedUser: signedOutUid === null,
      reLoginSuccessful: loginSuccessful,
      reauthenticatedUid: loginCred.user.uid
    });
  } catch (err: any) {
    recordResult('STEP-3', 'Login, Logout, and Auth Persistence', false, {}, err.message);
  }

  // --------------------------------------------------------------------------
  // STEP 4: Error Handling Verification
  // --------------------------------------------------------------------------
  // 4A: Invalid Login (Wrong Password)
  try {
    await signOut(auth);
    let invalidRejected = false;
    let caughtErrorCode = '';
    try {
      await signInWithEmailAndPassword(auth, testEmail1, 'CompletelyWrongPassword!123');
    } catch (e: any) {
      invalidRejected = true;
      caughtErrorCode = e.code || e.message;
    }

    recordResult('STEP-4A', 'Error Handling: Invalid Password Rejection', invalidRejected, {
      rejectedAsExpected: invalidRejected,
      errorCodeCaught: caughtErrorCode
    });
  } catch (err: any) {
    recordResult('STEP-4A', 'Error Handling: Invalid Password Rejection', false, {}, err.message);
  }

  // 4B: Duplicate Registration (Same Email)
  try {
    let duplicateRejected = false;
    let duplicateErrorCode = '';
    try {
      await createUserWithEmailAndPassword(auth, testEmail1, 'AnotherPassword!123');
    } catch (e: any) {
      duplicateRejected = true;
      duplicateErrorCode = e.code || e.message;
    }

    recordResult('STEP-4B', 'Error Handling: Duplicate Registration Rejection', duplicateRejected && duplicateErrorCode.includes('already-in-use'), {
      rejectedAsExpected: duplicateRejected,
      errorCodeCaught: duplicateErrorCode
    });
  } catch (err: any) {
    recordResult('STEP-4B', 'Error Handling: Duplicate Registration Rejection', false, {}, err.message);
  }

  // 4C: Unauthenticated Access Rejection (Security Rules)
  try {
    let unauthenticatedBlocked = false;
    let unauthErrorCode = '';
    try {
      await getDoc(doc(db, 'users', user1Uid, 'readings', 'some_reading_id'));
    } catch (e: any) {
      unauthenticatedBlocked = true;
      unauthErrorCode = e.code || e.message;
    }

    recordResult('STEP-4C', 'Error Handling: Unauthenticated Access Blocked by Security Rules', unauthenticatedBlocked, {
      unauthenticatedBlocked,
      errorCodeCaught: unauthErrorCode
    });
  } catch (err: any) {
    recordResult('STEP-4C', 'Error Handling: Unauthenticated Access Blocked by Security Rules', false, {}, err.message);
  }

  // Re-login User 1 for authorized operations
  await signInWithEmailAndPassword(auth, testEmail1, testPass1);

  // --------------------------------------------------------------------------
  // STEP 5: Create Health Record, Read Back, and Value Comparison
  // --------------------------------------------------------------------------
  const readingId = `reading_e2e_${now}`;
  const healthRecordPayload = {
    id: readingId,
    userId: user1Uid,
    timestamp: new Date().toISOString(),
    epochMs: now,
    heartRate: 75,
    systolic: 119,
    diastolic: 77,
    spo2: 98.8,
    temperature: 36.8,
    status: 'normal',
    isManualEntry: true,
    isSimulated: false,
    auditTag: `E2E_VERIFY_${now}`
  };

  try {
    const readingDocRef = doc(db, 'users', user1Uid, 'readings', readingId);
    await setDoc(readingDocRef, healthRecordPayload);

    // Read back
    const readingSnap = await getDoc(readingDocRef);
    const readBack = readingSnap.data();

    const matches =
      readBack !== undefined &&
      readBack.id === healthRecordPayload.id &&
      readBack.userId === healthRecordPayload.userId &&
      readBack.heartRate === healthRecordPayload.heartRate &&
      readBack.systolic === healthRecordPayload.systolic &&
      readBack.diastolic === healthRecordPayload.diastolic &&
      readBack.spo2 === healthRecordPayload.spo2 &&
      readBack.temperature === healthRecordPayload.temperature &&
      readBack.status === healthRecordPayload.status &&
      readBack.auditTag === healthRecordPayload.auditTag;

    recordResult('STEP-5', 'Create Health Record, Read Back & Field Parity', matches, {
      readingId,
      savedPath: `users/${user1Uid}/readings/${readingId}`,
      originalHeartRate: healthRecordPayload.heartRate,
      retrievedHeartRate: readBack?.heartRate,
      originalSystolic: healthRecordPayload.systolic,
      retrievedSystolic: readBack?.systolic,
      exactFieldParity: matches
    });
  } catch (err: any) {
    recordResult('STEP-5', 'Create Health Record, Read Back & Field Parity', false, {}, err.message);
  }

  // --------------------------------------------------------------------------
  // STEP 6: Emergency Contact Creation, Editing, and Persistence
  // --------------------------------------------------------------------------
  const contactId = `contact_e2e_${now}`;
  const initialContact = {
    id: contactId,
    userId: user1Uid,
    name: 'Dr. Evelyn Reed (On-Call Cardiologist)',
    relationship: 'Attending Cardiologist',
    phoneNumber: '+1-555-019-2831',
    priorityOrder: 1,
    notifyOnThresholdViolation: true
  };

  const updatedContact = {
    ...initialContact,
    name: 'Dr. Evelyn Reed, MD (Lead Clinical Consultant)',
    phoneNumber: '+1-555-019-9944',
    relationship: 'Head of Clinical Telemetry',
    priorityOrder: 1
  };

  try {
    // 6A. Create initial contact in user document and subcollection
    await setDoc(doc(db, 'users', user1Uid), {
      id: user1Uid,
      userId: user1Uid,
      email: testEmail1,
      name: testName1,
      emergencyContacts: [initialContact],
      updatedAt: new Date().toISOString()
    }, { merge: true });

    await setDoc(doc(db, 'users', user1Uid, 'emergencyContacts', contactId), initialContact);

    // Verify initial creation
    const snap1 = await getDoc(doc(db, 'users', user1Uid, 'emergencyContacts', contactId));
    const data1 = snap1.data();
    const createdOk = data1?.phoneNumber === initialContact.phoneNumber;

    // 6B. Edit / Update contact
    await setDoc(doc(db, 'users', user1Uid, 'emergencyContacts', contactId), updatedContact, { merge: true });
    await setDoc(doc(db, 'users', user1Uid), {
      emergencyContacts: [updatedContact],
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // 6C. Read back after edit
    const snap2 = await getDoc(doc(db, 'users', user1Uid, 'emergencyContacts', contactId));
    const data2 = snap2.data();

    const userDocSnap = await getDoc(doc(db, 'users', user1Uid));
    const userDocContacts = userDocSnap.data()?.emergencyContacts;

    const editPersisted =
      data2?.phoneNumber === updatedContact.phoneNumber &&
      data2?.name === updatedContact.name &&
      data2?.relationship === updatedContact.relationship &&
      Array.isArray(userDocContacts) &&
      userDocContacts[0]?.phoneNumber === updatedContact.phoneNumber;

    recordResult('STEP-6', 'Emergency Contact Creation, Editing & Persistence', createdOk && editPersisted, {
      contactId,
      initialPhone: initialContact.phoneNumber,
      updatedPhone: data2?.phoneNumber,
      updatedName: data2?.name,
      updatedRelationship: data2?.relationship,
      persistedInSubcollection: snap2.exists(),
      persistedInUserDocument: userDocContacts?.length === 1
    });
  } catch (err: any) {
    recordResult('STEP-6', 'Emergency Contact Creation, Editing & Persistence', false, {}, err.message);
  }

  // --------------------------------------------------------------------------
  // STEP 7: Cross-User Security Isolation (Multi-User Privacy)
  // --------------------------------------------------------------------------
  const testEmail2 = `telemetry_patient_user2_${now}@clinicalhealth.internal`;
  const testPass2 = 'ClinicalUser2!Pass2026';
  let user2Uid = '';

  try {
    await signOut(auth);
    const user2Cred = await createUserWithEmailAndPassword(auth, testEmail2, testPass2);
    user2Uid = user2Cred.user.uid;

    let crossReadBlocked = false;
    let crossReadErrorCode = '';
    try {
      await getDoc(doc(db, 'users', user1Uid, 'readings', readingId));
    } catch (e: any) {
      crossReadBlocked = true;
      crossReadErrorCode = e.code || e.message;
    }

    let crossWriteBlocked = false;
    let crossWriteErrorCode = '';
    try {
      await setDoc(doc(db, 'users', user1Uid, 'emergencyContacts', 'injected_hack'), {
        name: 'Malicious Attacker'
      });
    } catch (e: any) {
      crossWriteBlocked = true;
      crossWriteErrorCode = e.code || e.message;
    }

    // User 2 writes and reads their own health record legitimately
    const user2ReadingId = `user2_reading_${now}`;
    await setDoc(doc(db, 'users', user2Uid, 'readings', user2ReadingId), {
      id: user2ReadingId,
      userId: user2Uid,
      heartRate: 70,
      systolic: 115,
      diastolic: 75,
      spo2: 99,
      status: 'normal'
    });
    const user2OwnSnap = await getDoc(doc(db, 'users', user2Uid, 'readings', user2ReadingId));
    const user2OwnSuccess = user2OwnSnap.exists() && user2OwnSnap.data()?.heartRate === 70;

    const isolationEnforced = crossReadBlocked && crossWriteBlocked && user2OwnSuccess;

    recordResult('STEP-7', 'Cross-User Security Isolation & Independent Data Scoping', isolationEnforced, {
      unauthorizedReadBlocked: crossReadBlocked,
      unauthorizedReadErrorCode: crossReadErrorCode,
      unauthorizedWriteBlocked: crossWriteBlocked,
      unauthorizedWriteErrorCode: crossWriteErrorCode,
      user2LegitimateAccessSucceeded: user2OwnSuccess
    });
  } catch (err: any) {
    recordResult('STEP-7', 'Cross-User Security Isolation & Independent Data Scoping', false, {}, err.message);
  }

  // --------------------------------------------------------------------------
  // STEP 8: App Refresh & Session Re-authentication Persistence
  // --------------------------------------------------------------------------
  try {
    // Tear down Firebase instance completely
    await signOut(auth);
    const freshApp = initializeApp(config, 'refreshed-e2e-' + Date.now());
    const freshDb = getFirestore(freshApp, config.firestoreDatabaseId);
    const freshAuth = getAuth(freshApp);

    // User 1 logs back in on clean session
    const reLogin = await signInWithEmailAndPassword(freshAuth, testEmail1, testPass1);

    // Retrieve health reading
    const freshReadingSnap = await getDoc(doc(freshDb, 'users', reLogin.user.uid, 'readings', readingId));
    const freshReading = freshReadingSnap.data();

    // Retrieve updated emergency contact
    const freshContactSnap = await getDoc(doc(freshDb, 'users', reLogin.user.uid, 'emergencyContacts', contactId));
    const freshContact = freshContactSnap.data();

    // Retrieve user document
    const freshUserSnap = await getDoc(doc(freshDb, 'users', reLogin.user.uid));
    const freshUser = freshUserSnap.data();

    const persistenceMatches =
      freshReadingSnap.exists() &&
      freshReading?.heartRate === healthRecordPayload.heartRate &&
      freshContactSnap.exists() &&
      freshContact?.phoneNumber === updatedContact.phoneNumber &&
      freshUser?.name === testName1;

    recordResult('STEP-8', 'Data Persistence Across Session Refresh & Re-Authentication', persistenceMatches, {
      sessionReestablished: reLogin.user.uid === user1Uid,
      readingFound: freshReadingSnap.exists(),
      retrievedHeartRate: freshReading?.heartRate,
      contactFound: freshContactSnap.exists(),
      retrievedContactPhone: freshContact?.phoneNumber,
      userNamePreserved: freshUser?.name
    });
  } catch (err: any) {
    recordResult('STEP-8', 'Data Persistence Across Session Refresh & Re-Authentication', false, {}, err.message);
  }

  // --------------------------------------------------------------------------
  // FINAL SUMMARY
  // --------------------------------------------------------------------------
  console.log('\n========================================================================');
  console.log('FINAL E2E VERIFICATION REPORT');
  console.log('========================================================================');
  const allPassed = results.every(r => r.status === 'PASS');
  const total = results.length;
  const passedCount = results.filter(r => r.status === 'PASS').length;
  const failedCount = results.filter(r => r.status === 'FAIL').length;

  console.log(`Results: ${passedCount}/${total} PASSED, ${failedCount} FAILED`);
  console.log(`Overall Status: ${allPassed ? 'VERIFICATION COMPLETED SUCCESSFULLY' : 'VERIFICATION FAILED'}`);
  console.log('========================================================================\n');

  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    overallStatus: allPassed ? 'PASS' : 'FAIL',
    passedCount,
    failedCount,
    results
  }, null, 2));

  process.exit(allPassed ? 0 : 1);
}

main().catch((e) => {
  console.error('Fatal execution error:', e);
  process.exit(1);
});
