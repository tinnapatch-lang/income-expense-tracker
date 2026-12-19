// เชื่อมต่อ Firebase
import { auth, db } from "./firebase-config.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    collection,
    addDoc,
    onSnapshot,
    doc,
    updateDoc,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// เรียกใช้งาน Element
const $ = id => document.getElementById(id);

// ตัวแปร
let user = null;
let items = [];
let editing = null;
let stop = null;
let cash = null;
let category = null;

// แสดงจำนวนเงิน
const money = n => "฿" + n.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

// วันที่ปัจจุบัน
const localDate = d => {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// อ้างอิงฐานข้อมูล
const coll = () => collection(
    db,
    "users",
    user.uid,
    "transactions"
);

// แสดงข้อผิดพลาด Login
function authError(e) {

    const errors = {
        "auth/invalid-credential": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
        "auth/email-already-in-use": "อีเมลนี้ถูกใช้แล้ว",
        "auth/weak-password": "รหัสผ่านต้องมีอย่างน้อย 6 ตัว",
        "auth/operation-not-allowed": "กรุณาเปิด Email/Password ใน Firebase"
    };

    $("authMessage").textContent = errors[e.code] || e.message;

}

// เข้าสู่ระบบ
$("authForm").addEventListener("submit", async e => {

    e.preventDefault();

    $("authMessage").textContent = "";

    try {

        await signInWithEmailAndPassword(
            auth,
            $("email").value.trim(),
            $("password").value
        );

    } catch (err) {

        authError(err);

    }

});

// สมัครสมาชิก
$("registerBtn").onclick = async () => {

    if (!$("authForm").reportValidity()) return;

    try {

        await createUserWithEmailAndPassword(
            auth,
            $("email").value.trim(),
            $("password").value
        );

    } catch (e) {

        authError(e);

    }

};

// ออกจากระบบ
$("logout").onclick = () => {

    signOut(auth).catch(e => {
        $("status").textContent = e.message;
    });

};

// ตรวจสอบสถานะผู้ใช้
onAuthStateChanged(auth, u => {

    if (stop) {
        stop();
        stop = null;
    }

    user = u;
    items = [];

    $("authSection").hidden = !!u;
    $("dashboard").hidden = !u;

    $("authMessage").textContent = "";
    $("authForm").reset();

    if (!u) {

        if ($("editor").open) {
            $("editor").close();
        }

        return;

    }

    $("userEmail").textContent = u.email || "";

    render();

    stop = onSnapshot(coll(), s => {

        items = s.docs.map(d => ({
            ...d.data(),
            id: d.id
        }));

        render();

        $("status").textContent = "";

    }, e => {

        $("status").textContent = "อ่านข้อมูลไม่ได้: " + e.message;

    });

});

// เปิดหน้าต่างเพิ่มหรือแก้ไข
function openEditor(item = null) {

    editing = item?.id || null;

    $("transactionForm").reset();

    $("editorTitle").textContent =
        item ? "แก้ไขรายการ" : "เพิ่มรายการ";

    $("description").value = item?.description || "";
    $("type").value = item?.type || "income";
    $("category").value = item?.category || "";
    $("amount").value = item?.amount || "";
    $("date").value = item?.date || localDate(new Date());

    $("editMessage").textContent = "";

    $("editor").showModal();

}

// ปุ่มเพิ่มรายการ
$("addBtn").onclick = () => openEditor();

// ปุ่มยกเลิก
$("cancel").onclick = () => $("editor").close();

// บันทึกข้อมูล
$("transactionForm").onsubmit = async e => {

    e.preventDefault();

    if (!user) return;

    const amount = Number($("amount").value);

    if (!Number.isFinite(amount) || amount <= 0) return;

    const data = {

        description: $("description").value.trim(),

        type: $("type").value,

        category: $("category").value.trim(),

        amount: amount,

        date: $("date").value

    };

    if (!data.description || !data.category) return;

    const btn = e.submitter;

    if (btn) btn.disabled = true;

    try {

        if (editing) {

            await updateDoc(doc(coll(), editing), data);

        } else {

            await addDoc(coll(), data);

        }

        $("editor").close();

    } catch (err) {

        $("editMessage").textContent = err.message;

    } finally {

        if (btn) btn.disabled = false;

    }

};

// แสดงข้อมูลบน Dashboard
function render() {

    const now = new Date();

    const month = localDate(now).slice(0, 7);

    // คำนวณยอดเงิน
    const sum = (arr, t) => {

        return arr
            .filter(x => x.type === t)
            .reduce((a, x) => a + Number(x.amount || 0), 0);

    };

    // ข้อมูลเดือนปัจจุบัน
    const current = items.filter(
        x => x.date?.slice(0, 7) === month
    );

    const inc = sum(current, "income");
    const exp = sum(current, "expense");

    // แสดงยอดเงิน
    $("balance").textContent = money(
        sum(items, "income") - sum(items, "expense")
    );

    $("income").textContent = money(inc);

    $("expense").textContent = money(exp);

    $("saving").textContent = money(inc - exp);

    // แสดงตาราง
    const body = $("rows");

    body.replaceChildren();

    const sorted = [...items].sort(
        (a, b) => (b.date || "").localeCompare(a.date || "")
    );

    for (const x of sorted) {

        const tr = document.createElement("tr");

        const values = [
            x.date,
            x.description,
            x.category,
            x.type === "income" ? "รายรับ" : "รายจ่าย",
            money(Number(x.amount || 0))
        ];

        for (const val of values) {

            const td = document.createElement("td");

            td.textContent = val;

            tr.append(td);

        }

        const td = document.createElement("td");

        // ปุ่มแก้ไข
        const edit = document.createElement("button");

        edit.textContent = "แก้ไข";

        edit.onclick = () => openEditor(x);

        // ปุ่มลบ
        const del = document.createElement("button");

        del.textContent = "ลบ";

        del.className = "secondary";

        del.onclick = async () => {

            if (!confirm("ต้องการลบรายการนี้หรือไม่?")) return;

            try {

                await deleteDoc(doc(coll(), x.id));

            } catch (e) {

                $("status").textContent = e.message;

            }

        };

        td.append(edit, del);

        tr.append(td);

        body.append(tr);

    }

    // กรณียังไม่มีข้อมูล
    if (!items.length) {

        const tr = document.createElement("tr");

        const td = document.createElement("td");

        td.colSpan = 6;

        td.textContent = "ยังไม่มีรายการ";

        tr.append(td);

        body.append(tr);

    }

    draw(now, current, sum);

}

// สร้างกราฟ
function draw(now, current, sum) {

    if (!window.Chart) {

        $("status").textContent =
            "โหลดกราฟไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต";

        return;

    }

    if (cash) cash.destroy();

    if (category) category.destroy();

    // ย้อนหลัง 6 เดือน
    const months = Array.from({ length: 6 }, (_, i) => {

        const d = new Date(
            now.getFullYear(),
            now.getMonth() - 5 + i,
            1
        );

        return {

            key: localDate(d).slice(0, 7),

            label: d.toLocaleDateString("th-TH", {
                month: "short",
                year: "2-digit"
            })

        };

    });

    // กราฟรายรับและรายจ่าย
    cash = new Chart($("cashChart"), {

        type: "bar",

        data: {

            labels: months.map(m => m.label),

            datasets: [

                {

                    label: "รายรับ",

                    data: months.map(m => sum(
                        items.filter(
                            x => x.date?.slice(0, 7) === m.key
                        ),
                        "income"
                    )),

                    backgroundColor: "#087f5b"

                },

                {

                    label: "รายจ่าย",

                    data: months.map(m => sum(
                        items.filter(
                            x => x.date?.slice(0, 7) === m.key
                        ),
                        "expense"
                    )),

                    backgroundColor: "#ec4899"

                }

            ]

        },

        options: {

            responsive: true,

            scales: {

                y: {
                    beginAtZero: true
                }

            }

        }

    });

    // แยกหมวดหมู่รายจ่าย
    const groups = {};

    for (const x of current.filter(x => x.type === "expense")) {

        const k = x.category || "อื่นๆ";

        groups[k] = (groups[k] || 0) + Number(x.amount || 0);

    }

    // กราฟวงกลม
    category = new Chart($("categoryChart"), {

        type: "doughnut",

        data: {

            labels: Object.keys(groups),

            datasets: [

                {

                    data: Object.values(groups),

                    backgroundColor: [
                        "#087f5b",
                        "#ec4899",
                        "#8b5cf6",
                        "#f97316",
                        "#38bdf8",
                        "#eab308",
                        "#64748b"
                    ]

                }

            ]

        },

        options: {

            responsive: true

        }

    });

}