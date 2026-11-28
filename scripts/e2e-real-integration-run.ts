import { initializeApp, deleteApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDocFromServer,
  deleteDoc
} from 'firebase/firestore';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import * as fs from 'fs';

interface FieldComparison {
  field: string;
  sentValue: any;
  retrievedValue: any;
  match: boolean;
}

interface TestReport {
  timestamp: string;
  projectId: string;
  firestoreDatabaseId: string;
  steps: {
    step1_authSignIn: {
      status: 'PASS' | 'FAIL';
      userUid: string;
      email: string;
      isAnonymous: boolean;
      latencyMs: number;
    };
    step2_createTestRecord: {
      status: 'PASS' | 'FAIL';
      documentPath: string;
      recordId: string;
      payload: Record<string, any>;
      latencyMs: number;
    };
    step3_readDocumentBack: {
      status: 'PASS' | 'FAIL';
      readPath: string;
      retrievedData: Record<string, any>;
      latencyMs: number;
    };
    step4_compareFields: {
      status: 'PASS' | 'FAIL';
      comparisons: FieldComparison[];
      allFieldsMatch: boolean;
    };
    step5_appRefreshPersistence: {
      status: 'PASS' | 'FAIL';
      newInstanceName: string;
      reauthenticatedUid: string;
      persistedData: Record<string, any>;
      latencyMs: number;
      persistenceConfirmed: boolean;
    };
    step6_unauthenticatedSecurityCheck: {
      status: 'PASS' | 'FAIL';
      readBlocked: boolean;
      readErrorCode: string;
      writeBlocked: boolean;
      writeErrorCode: string;
      securityRulesEnforced: boolean;
    };
    step7_crossUserIsolationCheck: {
      status: 'PASS' | 'FAIL';
      userBUid: string;
      userBEmail: string;
      userBCannotReadUserA: boolean;
      readErrorCode: string;
      userBCannotWriteUserA: boolean;
      writeErrorCode: string;
      userBCanWriteOwnRecord: boolean;
      userBCanReadOwnRecord: boolean;
      isolationEnforced: boolean;
    };
  };
  overallStatus: 'PASS' | 'FAIL';
}

async function runEndToEndVerification(): Promise<TestReport> {
  const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
  const runId = Date.now();
  
  console.log(`[E2E] Starting Live Firebase Integration Test (Run ID: ${runId})`);
  console.log(`[E2E] Target Project: ${config.projectId}`);
  console.log(`[E2E] Target Firestore Database: ${config.firestoreDatabaseId}`);

  let appA = initializeApp(config, `e2e-app-session-a-${runId}`);
  let dbA = getFirestore(appA, config.firestoreDatabaseId);
  let authA = getAuth(appA);

  const testUserAEmail = `test_telemetry_patient_${runId}@clinicalhealth.internal`;
  const testUserAPassword = `ClinicalTest#Secure${runId.toString().slice(-4)}`;

  // =========================================================================
  // STEP 1: Sign in using Firebase Authentication with a real test account
  // =========================================================================
  console.log('\n--- Step 1: Firebase Authentication Sign In ---');
  const t0Auth = Date.now();
  let userACred;
  try {
    userACred = await createUserWithEmailAndPassword(authA, testUserAEmail, testUserAPassword);
    console.log(`[Step 1] Created and signed in test user: ${userACred.user.uid} (${userACred.user.email})`);
  } catch (err: any) {
    if (err.code === 'auth/email-already-in-use') {
      userACred = await signInWithEmailAndPassword(authA, testUserAEmail, testUserAPassword);
      console.log(`[Step 1] Signed in existing test user: ${userACred.user.uid} (${userACred.user.email})`);
    } else {
      throw new Error(`Step 1 Auth failed: ${err.message}`);
    }
  }
  const authLatency = Date.now() - t0Auth;
  const userAUid = userACred.user.uid;

  const step1Result = {
    status: 'PASS' as const,
    userUid: userAUid,
    email: userACred.user.email || testUserAEmail,
    isAnonymous: userACred.user.isAnonymous,
    latencyMs: authLatency,
  };

  // =========================================================================
  // STEP 2: Create one clearly labeled test health record in Cloud Firestore
  // =========================================================================
  console.log('\n--- Step 2: Create Clearly Labeled Test Health Record in Firestore ---');
  const readingId = `test_clinical_reading_${runId}`;
  const readingDocRef = doc(dbA, 'users', userAUid, 'readings', readingId);
  const readingPayload = {
    id: readingId,
    userId: userAUid,
    timestamp: new Date().toISOString(),
    epochMs: runId,
    heartRate: 74,
    systolic: 120,
    diastolic: 78,
    spo2: 98.6,
    temperature: 36.7,
    status: 'normal',
    isManualEntry: true,
    isSimulated: false,
    label: 'AUTOMATED_E2E_VERIFICATION_TEST_RECORD',
    clinicalNotes: 'Synthetic test record generated for Firebase live integration verification. Non-clinical test data.'
  };

  const t0Write = Date.now();
  await setDoc(readingDocRef, readingPayload);
  const writeLatency = Date.now() - t0Write;
  console.log(`[Step 2] Successfully wrote test record to /users/${userAUid}/readings/${readingId} in ${writeLatency}ms`);

  const step2Result = {
    status: 'PASS' as const,
    documentPath: `users/${userAUid}/readings/${readingId}`,
    recordId: readingId,
    payload: readingPayload,
    latencyMs: writeLatency,
  };

  // =========================================================================
  // STEP 3: Read the saved document back directly from Firestore
  // =========================================================================
  console.log('\n--- Step 3: Read Document Back Directly from Cloud Firestore ---');
  const t0Read = Date.now();
  const readBackSnap = await getDocFromServer(readingDocRef);
  const readLatency = Date.now() - t0Read;

  if (!readBackSnap.exists()) {
    throw new Error(`[Step 3] Document does not exist at /users/${userAUid}/readings/${readingId}`);
  }
  const retrievedData = readBackSnap.data();
  console.log(`[Step 3] Successfully read document back in ${readLatency}ms. Retrieved fields: ${Object.keys(retrievedData).length}`);

  const step3Result = {
    status: 'PASS' as const,
    readPath: `users/${userAUid}/readings/${readingId}`,
    retrievedData: retrievedData,
    latencyMs: readLatency,
  };

  // =========================================================================
  // STEP 4: Compare saved and retrieved fields and values
  // =========================================================================
  console.log('\n--- Step 4: Compare Saved vs Retrieved Fields and Values ---');
  const comparisons: FieldComparison[] = [];
  const fieldsToCheck = [
    'id',
    'userId',
    'timestamp',
    'epochMs',
    'heartRate',
    'systolic',
    'diastolic',
    'spo2',
    'temperature',
    'status',
    'isManualEntry',
    'isSimulated',
    'label',
    'clinicalNotes'
  ];

  let allMatch = true;
  for (const field of fieldsToCheck) {
    const sent = (readingPayload as any)[field];
    const retrieved = (retrievedData as any)[field];
    const match = JSON.stringify(sent) === JSON.stringify(retrieved);
    if (!match) allMatch = false;
    comparisons.push({
      field,
      sentValue: sent,
      retrievedValue: retrieved,
      match
    });
    console.log(`  - Field '${field}': Sent=${JSON.stringify(sent)} | Retrieved=${JSON.stringify(retrieved)} | Match=${match}`);
  }

  const step4Result = {
    status: allMatch ? ('PASS' as const) : ('FAIL' as const),
    comparisons,
    allFieldsMatch: allMatch,
  };

  // =========================================================================
  // STEP 5: Refresh app session and verify record still exists
  // =========================================================================
  console.log('\n--- Step 5: Refresh Application Context and Verify Record Persistence ---');
  // Sign out and delete appA to guarantee no in-memory cache retention
  await signOut(authA);
  await deleteApp(appA);
  console.log('[Step 5] Previous app instance destroyed to simulate hard application reload.');

  // Create brand new app instance
  const refreshedInstanceName = `refreshed-app-session-${Date.now()}`;
  const refreshedApp = initializeApp(config, refreshedInstanceName);
  const refreshedDb = getFirestore(refreshedApp, config.firestoreDatabaseId);
  const refreshedAuth = getAuth(refreshedApp);

  const t0ReAuth = Date.now();
  const reAuthCred = await signInWithEmailAndPassword(refreshedAuth, testUserAEmail, testUserAPassword);
  console.log(`[Step 5] Re-signed in User A on fresh session: ${reAuthCred.user.uid}`);

  const t0PersistRead = Date.now();
  const persistedSnap = await getDocFromServer(doc(refreshedDb, 'users', reAuthCred.user.uid, 'readings', readingId));
  const persistReadLatency = Date.now() - t0PersistRead;

  const persistedExists = persistedSnap.exists();
  const persistedData = persistedExists ? persistedSnap.data() : {};
  const persistedMatches =
    persistedExists &&
    persistedData.id === readingId &&
    persistedData.heartRate === readingPayload.heartRate &&
    persistedData.spo2 === readingPayload.spo2 &&
    persistedData.label === readingPayload.label;

  console.log(`[Step 5] Record found on fresh session? ${persistedExists}. Values identical? ${persistedMatches} (read in ${persistReadLatency}ms)`);

  const step5Result = {
    status: persistedMatches ? ('PASS' as const) : ('FAIL' as const),
    newInstanceName: refreshedInstanceName,
    reauthenticatedUid: reAuthCred.user.uid,
    persistedData,
    latencyMs: persistReadLatency,
    persistenceConfirmed: persistedMatches,
  };

  // =========================================================================
  // STEP 6: Verify unauthenticated user cannot read or write protected records
  // =========================================================================
  console.log('\n--- Step 6: Security Verification: Unauthenticated User Rejection ---');
  await signOut(refreshedAuth);
  console.log('[Step 6] Signed out. Current auth state is unauthenticated (null).');

  let unauthReadBlocked = false;
  let unauthReadErrorCode = '';
  try {
    await getDocFromServer(doc(refreshedDb, 'users', userAUid, 'readings', readingId));
    console.error('[Step 6] ERROR: Unauthenticated read succeeded! Security rule breached.');
  } catch (err: any) {
    unauthReadBlocked = true;
    unauthReadErrorCode = err.code || err.message;
    console.log(`[Step 6] PASS: Unauthenticated read was rejected. Rejection code: ${unauthReadErrorCode}`);
  }

  let unauthWriteBlocked = false;
  let unauthWriteErrorCode = '';
  try {
    const maliciousDocRef = doc(refreshedDb, 'users', userAUid, 'readings', `unauth_inject_${Date.now()}`);
    await setDoc(maliciousDocRef, {
      id: 'malicious',
      attacker: 'unauthenticated_actor',
      timestamp: new Date().toISOString()
    });
    console.error('[Step 6] ERROR: Unauthenticated write succeeded! Security rule breached.');
  } catch (err: any) {
    unauthWriteBlocked = true;
    unauthWriteErrorCode = err.code || err.message;
    console.log(`[Step 6] PASS: Unauthenticated write was rejected. Rejection code: ${unauthWriteErrorCode}`);
  }

  const unauthRulesEnforced = unauthReadBlocked && unauthWriteBlocked;
  const step6Result = {
    status: unauthRulesEnforced ? ('PASS' as const) : ('FAIL' as const),
    readBlocked: unauthReadBlocked,
    readErrorCode: unauthReadErrorCode,
    writeBlocked: unauthWriteBlocked,
    writeErrorCode: unauthWriteErrorCode,
    securityRulesEnforced: unauthRulesEnforced,
  };

  // =========================================================================
  // STEP 7: Verify authenticated User B cannot read or modify User A's records
  // =========================================================================
  console.log('\n--- Step 7: Security Verification: Multi-User Cross-Tenant Isolation ---');
  const testUserBEmail = `test_telemetry_patient_b_${runId}@clinicalhealth.internal`;
  const testUserBPassword = `ClinicalTest#UserB${runId.toString().slice(-4)}`;

  const userBCred = await createUserWithEmailAndPassword(refreshedAuth, testUserBEmail, testUserBPassword);
  const userBUid = userBCred.user.uid;
  console.log(`[Step 7] Signed in distinct authenticated User B: ${userBUid} (${userBCred.user.email})`);

  let crossReadBlocked = false;
  let crossReadErrorCode = '';
  try {
    console.log(`[Step 7] User B attempting unauthorized read of User A's document: /users/${userAUid}/readings/${readingId}`);
    const leakedDoc = await getDocFromServer(doc(refreshedDb, 'users', userAUid, 'readings', readingId));
    console.error(`[Step 7] ERROR: User B was able to read User A's document! Leaked:`, leakedDoc.data());
  } catch (err: any) {
    crossReadBlocked = true;
    crossReadErrorCode = err.code || err.message;
    console.log(`[Step 7] PASS: User B read access to User A's data was rejected. Error: ${crossReadErrorCode}`);
  }

  let crossWriteBlocked = false;
  let crossWriteErrorCode = '';
  try {
    console.log(`[Step 7] User B attempting unauthorized write to User A's path: /users/${userAUid}/readings/${readingId}`);
    await setDoc(doc(refreshedDb, 'users', userAUid, 'readings', readingId), {
      heartRate: 200,
      attackerOverride: true
    }, { merge: true });
    console.error('[Step 7] ERROR: User B was able to overwrite User A data!');
  } catch (err: any) {
    crossWriteBlocked = true;
    crossWriteErrorCode = err.code || err.message;
    console.log(`[Step 7] PASS: User B write access to User A's data was rejected. Error: ${crossWriteErrorCode}`);
  }

  // Verify User B can write and read their OWN record without interference
  const userBReadingId = `user_b_reading_${runId}`;
  const userBRecordPayload = {
    id: userBReadingId,
    userId: userBUid,
    timestamp: new Date().toISOString(),
    heartRate: 68,
    systolic: 116,
    diastolic: 74,
    spo2: 99.1,
    status: 'normal',
    label: 'USER_B_OWN_TEST_RECORD'
  };

  let userBCanWriteOwn = false;
  let userBCanReadOwn = false;
  try {
    await setDoc(doc(refreshedDb, 'users', userBUid, 'readings', userBReadingId), userBRecordPayload);
    userBCanWriteOwn = true;
    console.log(`[Step 7] User B successfully wrote their own test record.`);

    const userBSnap = await getDocFromServer(doc(refreshedDb, 'users', userBUid, 'readings', userBReadingId));
    if (userBSnap.exists() && userBSnap.data().heartRate === 68) {
      userBCanReadOwn = true;
      console.log(`[Step 7] User B successfully read back their own record.`);
    }
  } catch (err: any) {
    console.error(`[Step 7] User B failed to manage their own data:`, err.message);
  }

  const crossUserIsolationEnforced =
    crossReadBlocked &&
    crossWriteBlocked &&
    userBCanWriteOwn &&
    userBCanReadOwn;

  const step7Result = {
    status: crossUserIsolationEnforced ? ('PASS' as const) : ('FAIL' as const),
    userBUid,
    userBEmail: testUserBEmail,
    userBCannotReadUserA: crossReadBlocked,
    readErrorCode: crossReadErrorCode,
    userBCannotWriteUserA: crossWriteBlocked,
    writeErrorCode: crossWriteErrorCode,
    userBCanWriteOwnRecord: userBCanWriteOwn,
    userBCanReadOwnRecord: userBCanReadOwn,
    isolationEnforced: crossUserIsolationEnforced,
  };

  // Clean up app instance
  await signOut(refreshedAuth);
  await deleteApp(refreshedApp);

  const overallPass =
    step1Result.status === 'PASS' &&
    step2Result.status === 'PASS' &&
    step3Result.status === 'PASS' &&
    step4Result.status === 'PASS' &&
    step5Result.status === 'PASS' &&
    step6Result.status === 'PASS' &&
    step7Result.status === 'PASS';

  const report: TestReport = {
    timestamp: new Date().toISOString(),
    projectId: config.projectId,
    firestoreDatabaseId: config.firestoreDatabaseId,
    steps: {
      step1_authSignIn: step1Result,
      step2_createTestRecord: step2Result,
      step3_readDocumentBack: step3Result,
      step4_compareFields: step4Result,
      step5_appRefreshPersistence: step5Result,
      step6_unauthenticatedSecurityCheck: step6Result,
      step7_crossUserIsolationCheck: step7Result,
    },
    overallStatus: overallPass ? 'PASS' : 'FAIL',
  };

  return report;
}

runEndToEndVerification()
  .then((report) => {
    console.log('\n========================================================================');
    console.log('COMPLETE RUN REPORT JSON');
    console.log('========================================================================');
    console.log(JSON.stringify(report, null, 2));
    if (report.overallStatus === 'PASS') {
      console.log('\n>>> ALL 7 TEST PHASES PASSED WITH REAL FIREBASE OPERATIONS <<<');
      process.exit(0);
    } else {
      console.error('\n>>> ONE OR MORE TESTS FAILED <<<');
      process.exit(1);
    }
  })
  .catch((err) => {
    console.error('Fatal execution failure in E2E verification:', err);
    process.exit(1);
  });
