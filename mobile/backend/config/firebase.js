const admin = require('firebase-admin');
const serviceAccountPath = process.env.FIREBASE_APPLICATION_CREDENTIALS;
if (!serviceAccountPath) {
  console.error('FIREBASE_APPLICATION_CREDENTIALS env var not set');
  process.exit(1);
}
admin.initializeApp({
  credential: admin.credential.cert(serviceAccountPath),
});
module.exports = admin;
