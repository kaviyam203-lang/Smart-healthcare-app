import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { getAuth, signInAnonymously, signInWithEmailAndPassword } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

async function run() {
  console.log('Firebase config projectId:', firebaseConfig.projectId);
  console.log('Firestore databaseId:', firebaseConfig.firestoreDatabaseId);

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  const auth = getAuth(app);

  console.log('Testing Firestore test connection...');
  try {
    const testDoc = await getDoc(doc(db, 'test', 'connection'));
    console.log('test/connection exists:', testDoc.exists(), testDoc.data());
  } catch (e: any) {
    console.error('Error reading test/connection:', e.message, e.code);
  }

  console.log('Checking current user...');
  console.log('auth.currentUser:', auth.currentUser);
}

run().catch(console.error);
