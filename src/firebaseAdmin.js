// firebaseAdmin.js
import admin from "firebase-admin";
import serviceAccountKey  from "../serviceAccountKey.js";

// Initialize Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert(serviceAccountKey ),
});

export default admin;
