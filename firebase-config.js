import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyDtSgKMw9UF1M1YqsSEnZIfq2vpGW_zEw4",
    authDomain: "income-expense-tracker-15029.firebaseapp.com",
    projectId: "income-expense-tracker-15029",
    storageBucket: "income-expense-tracker-15029.firebasestorage.app",
    messagingSenderId: "990299283059",
    appId: "1:990299283059:web:ec92ff3cf27f4c09e0d406"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);