import admin from "firebase-admin"
import serviceKey from "../serviceAccountKey.js"

const app = admin.initializeApp({
  credential: admin.credential.cert({
    type: serviceKey.type,
    project_id: serviceKey.project_id,
    private_key_id: serviceKey.private_key_id,
    private_key: serviceKey.private_key.replace(/\\n/g, "\n"),
    client_email: serviceKey.client_email,
    client_id: serviceKey.client_id,
    auth_uri: serviceKey.auth_uri,
    token_uri: serviceKey.token_uri,
    auth_provider_x509_cert_url: serviceKey.auth_provider_x509_cert_url,
    client_x509_cert_url: serviceKey.client_x509_cert_url,
    universe_domain: serviceKey.universe_domain
  })
})

export default app
