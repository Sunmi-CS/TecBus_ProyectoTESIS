import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import * as path from 'path';
import * as fs from 'fs';

let serviceAccount: any;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
} else {
  let serviceAccountPath = path.resolve(__dirname, './serviceAccountKey.json');
  if (!fs.existsSync(serviceAccountPath)) {
    serviceAccountPath = path.resolve(__dirname, '../../src/config/serviceAccountKey.json');
  }
  serviceAccount = require(serviceAccountPath);
}

const app = getApps().length === 0
  ? initializeApp({
    credential: cert(serviceAccount),
  })
  : getApps()[0];

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
export default app;
