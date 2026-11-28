import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, getDocFromServer, collection } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import * as fs from 'fs';

async function executeVerification() {
  const results = {
    step1_initialization: false,
    step2_auth_available: false,
    step3_write_record: false,
    step4_read_record: false,
    step5_data_comparison: false,
    details: {} as Record<string, any>
  };

  console.log('=====================================================');
  console.log('LIVE FIRESTORE INTEGRATION VERIFICATION RUN');
  console.log('=====================================================');

  // STEP 1: INSPECT CONFIG & INITIALIZE
  const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
  console.log(`[STEP 1] Initializing Firebase with Project ID: ${config.projectId}`);
  console.log(`[STEP 1] Target Firestore Database ID: ${config.firestoreDatabaseId}`);

  const app = initializeApp(config, 'verifier-' + Date.now());
  const db = getFirestore(app, config.firestoreDatabaseId);
  const auth = getAuth(app);

  try {
    const connCheck = await getDocFromServer(doc(db, 'test', 'connection'));
    console.log(`[STEP 1 SUCCESS] Firestore client connected to server. Connection test response received.`);
    results.step1_initialization = true;
    results.details.projectId = config.projectId;
    results.details.databaseId = config.firestoreDatabaseId;
  } catch (initErr: any) {
    console.error(`[STEP 1 FAILURE] Server connection check failed:`, initErr?.message || initErr);
  }

  // STEP 2: VERIFY AUTHENTICATED USER
  const testEmail = 'telemetry_test_suite@clinicalhealth.internal';
  const testPass = 'ClinicalTestPass99!';
  let authenticatedUserUid: string | null = null;
  let userEmail: string | null = null;

  console.log(`\n[STEP 2] Authenticating Firebase user via Firebase Authentication service...`);
  try {
    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, testEmail, testPass);
    } catch (err: any) {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        cred = await createUserWithEmailAndPassword(auth, testEmail, testPass);
      } else {
        throw err;
      }
    }
    authenticatedUserUid = cred.user.uid;
    userEmail = cred.user.email;
    results.step2_auth_available = true;
    results.details.authUid = authenticatedUserUid;
    results.details.authEmail = userEmail;
    console.log(`[STEP 2 SUCCESS] Real authenticated user verified.`);
    console.log(`   UID: ${authenticatedUserUid}`);
    console.log(`   Email: ${userEmail}`);
  } catch (authErr: any) {
    console.error(`[STEP 2 FAILURE] Firebase authentication failed:`, authErr?.message || authErr);
  }

  if (!authenticatedUserUid) {
    console.error('Cannot proceed with authorized writes without an authenticated user UID.');
    console.log(JSON.stringify(results, null, 2));
    process.exit(1);
  }

  // STEP 3: WRITE UNIQUELY IDENTIFIED RECORD UNDER AUTHORIZED PATH
  const uniqueTimestamp = Date.now();
  const testRecordId = `telemetry_audit_record_${uniqueTimestamp}`;
  const targetPath = `users/${authenticatedUserUid}/readings/${testRecordId}`;
  
  const testRecordPayload = {
    id: testRecordId,
    userId: authenticatedUserUid,
    timestamp: new Date().toISOString(),
    epochMs: uniqueTimestamp,
    heartRate: 84,
    systolic: 124,
    diastolic: 82,
    spo2: 99,
    temperature: 37.0,
    status: 'normal',
    isManualEntry: true,
    isSimulated: false,
    testExecutionLabel: 'LIVE_FIRESTORE_VERIFICATION_AUDIT',
    integrityHash: `SHA_MOCK_CHECK_${uniqueTimestamp}`
  };

  console.log(`\n[STEP 3] Attempting write of uniquely identified test record to authorized path:`);
  console.log(`   Path: ${targetPath}`);
  try {
    await setDoc(doc(db, 'users', authenticatedUserUid, 'readings', testRecordId), testRecordPayload);
    results.step3_write_record = true;
    results.details.writtenRecordId = testRecordId;
    results.details.writtenPath = targetPath;
    console.log(`[STEP 3 SUCCESS] Document setDoc write completed successfully in Firestore.`);
  } catch (writeErr: any) {
    console.error(`[STEP 3 FAILURE] Write operation failed:`, writeErr?.message || writeErr);
  }

  // STEP 4 & 5: READ THE SAME RECORD BACK AND COMPARE CONTENTS
  console.log(`\n[STEP 4 & 5] Reading record back from Firestore path: ${targetPath}...`);
  try {
    const docSnapshot = await getDoc(doc(db, 'users', authenticatedUserUid, 'readings', testRecordId));
    if (!docSnapshot.exists()) {
      console.error(`[STEP 4 FAILURE] Document was not found in Firestore.`);
    } else {
      results.step4_read_record = true;
      const readData = docSnapshot.data();
      console.log(`[STEP 4 SUCCESS] Document successfully read back from Cloud Firestore.`);
      console.log(`   Retrieved Data:`, JSON.stringify(readData, null, 2));

      // FIELD COMPARISON
      const fieldMatches = {
        idMatch: readData.id === testRecordPayload.id,
        userIdMatch: readData.userId === testRecordPayload.userId,
        heartRateMatch: readData.heartRate === testRecordPayload.heartRate,
        systolicMatch: readData.systolic === testRecordPayload.systolic,
        diastolicMatch: readData.diastolic === testRecordPayload.diastolic,
        spo2Match: readData.spo2 === testRecordPayload.spo2,
        epochMsMatch: readData.epochMs === testRecordPayload.epochMs,
        testExecutionLabelMatch: readData.testExecutionLabel === testRecordPayload.testExecutionLabel
      };

      const allMatched = Object.values(fieldMatches).every(Boolean);
      results.step5_data_comparison = allMatched;
      results.details.comparisons = fieldMatches;

      if (allMatched) {
        console.log(`[STEP 5 SUCCESS] Exact field comparison passed. All fields match 100%.`);
      } else {
        console.error(`[STEP 5 FAILURE] Field mismatch detected:`, fieldMatches);
      }
    }
  } catch (readErr: any) {
    console.error(`[STEP 4/5 FAILURE] Read operation failed:`, readErr?.message || readErr);
  }

  console.log('\n=====================================================');
  console.log('FINAL VERIFICATION SUMMARY:');
  console.log(JSON.stringify(results, null, 2));
  console.log('=====================================================');

  // Terminate cleanly to close network handles
  process.exit(results.step5_data_comparison ? 0 : 1);
}

executeVerification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
