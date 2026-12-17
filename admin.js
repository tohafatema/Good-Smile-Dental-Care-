import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./site-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
let patientsCache = [];
let appointmentsCache = [];
let selectedPatientId = null;

const todayDhaka = () => new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Dhaka"}).format(new Date());
const localDateOf = value => new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Dhaka"}).format(new Date(value));
const money = n => Number(n || 0).toLocaleString("en-BD", {maximumFractionDigits:2});
const safe = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const status = (id, msg, bad=false) => { $(id).textContent = msg; $(id).style.color = bad ? "#b42318" : "#087e77"; };

function switchTab(tabId) {
  document.querySelectorAll(".tab-button").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
  $("patientsTab").classList.toggle("hidden", tabId !== "patientsTab");
  $("appointmentsTab").classList.toggle("hidden", tabId !== "appointmentsTab");
}
document.querySelectorAll(".tab-button").forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));

async function showSession() {
  const {data:{session}} = await supabase.auth.getSession();
  $("loginPanel").classList.toggle("hidden", !!session);
  $("dashboard").classList.toggle("hidden", !session);
  $("logoutBtn").classList.toggle("hidden", !session);
  if (session) await loadDashboard();
}
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("loginBtn").disabled = true;
  status("loginStatus", "লগইন হচ্ছে...");
  const {error} = await supabase.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
  $("loginBtn").disabled = false;
  if (error) return status("loginStatus", "লগইন হয়নি। ইমেইল/পাসওয়ার্ড পরীক্ষা করুন।", true);
  status("loginStatus", "");
  await showSession();
});
$("logoutBtn").addEventListener("click", async () => { await supabase.auth.signOut(); await showSession(); });
$("refreshBtn").addEventListener("click", loadDashboard);

async function loadDashboard() {
  $("todayLabel").textContent = `আজ: ${todayDhaka()} (বাংলাদেশ সময়)`;
  status("dashboardStatus", "তথ্য লোড হচ্ছে...");
  const [pRes, aRes] = await Promise.all([
    supabase.from("patients").select("*, payments(amount, paid_on)").order("created_at",{ascending:false}),
    supabase.from("appointments").select("*").order("created_at",{ascending:false}).limit(500)
  ]);
  if (pRes.error || aRes.error) {
    status("dashboardStatus", "তথ্য লোড হয়নি। Supabase টেবিল ও অনুমতি পরীক্ষা করুন।", true);
    console.error(pRes.error, aRes.error); return;
  }
  patientsCache = pRes.data || [];
  appointmentsCache = aRes.data || [];
  renderPatients();
  renderAppointments();
  updateStats();
  status("dashboardStatus", "");
}

function paidTotal(p) { return (p.payments || []).reduce((sum, item) => sum + Number(item.amount || 0), 0); }
function dueTotal(p) { return Math.max(0, Number(p.total_bill || 0) - paidTotal(p)); }

function updateStats() {
  const today = todayDhaka(), month = today.slice(0,7);
  $("todayAppointments").textContent = appointmentsCache.filter(a => a.created_at && localDateOf(a.created_at) === today).length;
  $("monthAppointments").textContent = appointmentsCache.filter(a => a.created_at && localDateOf(a.created_at).slice(0,7) === month).length;
  $("todayPatients").textContent = patientsCache.filter(p => p.created_at && localDateOf(p.created_at) === today).length;
  $("monthPatients").textContent = patientsCache.filter(p => p.created_at && localDateOf(p.created_at).slice(0,7) === month).length;
  $("totalDue").textContent = money(patientsCache.reduce((sum,p) => sum + dueTotal(p),0));
}

function renderPatients() {
  const q = $("patientSearch").value.trim().toLowerCase();
  const rows = patientsCache.filter(p => `${p.name} ${p.phone}`.toLowerCase().includes(q));
  $("patientsBody").innerHTML = rows.length ? rows.map(p => {
    const paid = paidTotal(p), due = dueTotal(p);
    return `<tr>
      <td data-label="রোগী"><strong>${safe(p.name)}</strong><small>${safe(p.phone)}</small></td>
      <td data-label="সমস্যা">${safe(p.complaint || "—")}</td><td data-label="দাঁতের নম্বর">${safe(p.tooth_number || "—")}</td>
      <td data-label="এক্স-রে">প্রয়োজন: ${p.xray_needed ? "হ্যাঁ":"না"}<small>করা: ${p.xray_done ? "হ্যাঁ":"না"}</small></td>
      <td data-label="মোট বিল">৳${money(p.total_bill)}</td><td data-label="জমা">৳${money(paid)}</td><td data-label="বকেয়া"><strong>৳${money(due)}</strong></td>
      <td data-label="অ্যাকশন"><button class="table-action" data-edit="${p.id}">এডিট</button><button class="table-action" data-pay="${p.id}">পেমেন্ট</button><button class="table-action" data-print="${p.id}">প্রিন্ট / PDF</button></td>
    </tr>`;
  }).join("") : `<tr><td colspan="8">কোনো রোগী পাওয়া যায়নি।</td></tr>`;
  $("patientsBody").querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => editPatient(b.dataset.edit)));
  $("patientsBody").querySelectorAll("[data-pay]").forEach(b => b.addEventListener("click", () => openPayments(b.dataset.pay)));
  $("patientsBody").querySelectorAll("[data-print]").forEach(b => b.addEventListener("click", () => printPatientRecord(b.dataset.print)));
}

$("patientSearch").addEventListener("input", renderPatients);
$("appointmentSearch").addEventListener("input", renderAppointments);

function renderAppointments() {
  const q = $("appointmentSearch").value.trim().toLowerCase();
  const rows = appointmentsCache.filter(a => `${a.patient_name} ${a.patient_phone}`.toLowerCase().includes(q));
  $("appointmentsBody").innerHTML = rows.length ? rows.map(a => `<tr>
    <td data-label="সিরিয়াল"><strong>${safe(a.serial_no || "—")}</strong></td><td data-label="তারিখ">${safe(a.preferred_date || "—")}</td>
    <td data-label="রোগীর নাম">${safe(a.patient_name)}</td><td data-label="ফোন">${safe(a.patient_phone)}</td><td data-label="সেবা">${safe(a.treatment)}</td>
    <td data-label="পছন্দের সময়">${safe(a.preferred_time)}</td><td data-label="অবস্থা">${safe(a.status || "নতুন অনুরোধ")}</td>
  </tr>`).join("") : `<tr><td colspan="7">কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।</td></tr>`;
}


function printPatientRecord(id) {
  const p = patientsCache.find(x => x.id === id); if (!p) return;
  const payments = [...(p.payments || [])].sort((a,b) => String(a.paid_on).localeCompare(String(b.paid_on)));
  const paid = paidTotal(p), due = dueTotal(p);
  const paymentRows = payments.length ? payments.map(x => `<tr><td>${safe(x.paid_on || "—")}</td><td>৳${money(x.amount)}</td></tr>`).join("") : `<tr><td colspan="2">এখনও কোনো পেমেন্ট নেই</td></tr>`;
  const w = window.open("", "_blank");
  if (!w) { status("patientStatus", "প্রিন্ট পেজ খুলতে পারেনি। ব্রাউজারের pop-up অনুমতি দিন।", true); return; }
  w.document.write(`<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>রোগীর রেকর্ড - ${safe(p.name)}</title><style>
  body{font-family:Arial,'Noto Sans Bengali',sans-serif;color:#183247;margin:28px;line-height:1.55}.head{text-align:center;border-bottom:2px solid #087eaa;padding-bottom:14px;margin-bottom:20px}h1{margin:0;color:#087eaa;font-size:24px}.muted{color:#617783}h2{font-size:17px;margin:22px 0 8px;color:#075b83}.grid{display:grid;grid-template-columns:1fr 1fr;gap:9px 22px}.item{padding:7px 0;border-bottom:1px solid #e5ecef}.item b{display:block;font-size:12px;color:#607783}table{width:100%;border-collapse:collapse}td,th{padding:9px;border:1px solid #dce6e9;text-align:left}.totals{margin-top:18px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.total{background:#f0f7f9;padding:12px;border-radius:8px}.total b{display:block;font-size:12px}.note{white-space:pre-wrap;border:1px solid #e3ecef;padding:12px;border-radius:8px;min-height:35px}.actions{margin:20px 0;text-align:center}.actions button{padding:10px 18px;background:#087eaa;color:white;border:0;border-radius:8px;font-size:15px}@media print{body{margin:12mm}.actions{display:none}}@media(max-width:600px){body{margin:14px}.grid,.totals{grid-template-columns:1fr}}
  </style></head><body><div class="head"><h1>GOOD SMILE DENTAL CARE</h1><div>রোগীর চিকিৎসা ও বিলের রেকর্ড</div><div class="muted">রেল বাজার প্রাইমারি স্কুলের সামনে, একাডেমি মোড়, চুয়াডাঙ্গা</div><div class="muted">ডেন্টিস্ট: কাসিম আল মুতামিন</div></div>
  <div class="grid"><div class="item"><b>রোগীর নাম</b>${safe(p.name)}</div><div class="item"><b>ফোন নম্বর</b>${safe(p.phone)}</div><div class="item"><b>সমস্যা / অভিযোগ</b>${safe(p.complaint || "—")}</div><div class="item"><b>দাঁতের নম্বর</b>${safe(p.tooth_number || "—")}</div><div class="item"><b>এক্স-রে প্রয়োজন</b>${p.xray_needed ? "হ্যাঁ":"না"}</div><div class="item"><b>এক্স-রে সম্পন্ন</b>${p.xray_done ? "হ্যাঁ":"না"}</div></div>
  <h2>চিকিৎসকের নোট</h2><div class="note">${safe(p.notes || "—")}</div><h2>বিলের হিসাব</h2><div class="totals"><div class="total"><b>মোট বিল</b>৳${money(p.total_bill)}</div><div class="total"><b>মোট জমা</b>৳${money(paid)}</div><div class="total"><b>বকেয়া</b>৳${money(due)}</div></div>
  <h2>পেমেন্টের ইতিহাস</h2><table><thead><tr><th>তারিখ</th><th>জমা (৳)</th></tr></thead><tbody>${paymentRows}</tbody></table><p class="muted">প্রিন্টের তারিখ: ${safe(todayDhaka())}</p><div class="actions"><button onclick="window.print()">প্রিন্ট করুন / PDF হিসেবে সংরক্ষণ</button></div></body></html>`);
  w.document.close();
}

function clearPatientForm() {
  $("patientForm").reset(); $("patientId").value = ""; $("pBill").value = 0;
  $("pInitialPaid").value = 0; $("pNextAmount").value = 0;
  $("pInitialDate").value = todayDhaka(); $("pNextDate").value = "";
  $("savePatientBtn").textContent = "রোগীর তথ্য সংরক্ষণ";
}
$("clearPatientBtn").addEventListener("click", clearPatientForm);

function editPatient(id) {
  const p = patientsCache.find(x => x.id === id); if (!p) return;
  $("patientId").value = p.id; $("pName").value = p.name || ""; $("pPhone").value = p.phone || "";
  $("pComplaint").value = p.complaint || ""; $("pTooth").value = p.tooth_number || "";
  $("pXrayNeeded").value = String(!!p.xray_needed); $("pXrayDone").value = String(!!p.xray_done);
  $("pNotes").value = p.notes || ""; $("pBill").value = p.total_bill || 0;
  $("pInitialPaid").value = 0; $("pInitialDate").value = todayDhaka();
  $("pNextAmount").value = p.next_payment_amount || 0; $("pNextDate").value = p.next_payment_date || "";
  $("savePatientBtn").textContent = "পরিবর্তন সংরক্ষণ";
  $("patientForm").scrollIntoView({behavior:"smooth",block:"start"});
}

$("patientForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("patientId").value;
  const record = {
    name:$("pName").value.trim(), phone:$("pPhone").value.trim(),
    complaint:$("pComplaint").value.trim(), tooth_number:$("pTooth").value.trim(),
    xray_needed:$("pXrayNeeded").value === "true", xray_done:$("pXrayDone").value === "true",
    notes:$("pNotes").value.trim(), total_bill:Number($("pBill").value || 0),
    next_payment_amount:Number($("pNextAmount").value || 0),
    next_payment_date:$("pNextDate").value || null
  };
  if (record.total_bill < 0 || record.next_payment_amount < 0) return status("patientStatus","টাকার পরিমাণ শূন্যের কম হতে পারবে না।",true);
  $("savePatientBtn").disabled = true;
  let patientId = id;
  try {
    if (id) {
      const {error} = await supabase.from("patients").update(record).eq("id",id);
      if (error) throw error;
    } else {
      const {data,error} = await supabase.from("patients").insert(record).select("id").single();
      if (error) throw error;
      patientId = data.id;
    }
    const initialPaid = Number($("pInitialPaid").value || 0);
    if (!id && initialPaid > 0) {
      const {error} = await supabase.from("payments").insert({
        patient_id:patientId, amount:initialPaid, paid_on:$("pInitialDate").value || todayDhaka(), note:"প্রাথমিক জমা"
      });
      if (error) throw error;
    }
    status("patientStatus","রোগীর তথ্য সংরক্ষণ হয়েছে।");
    clearPatientForm(); await loadDashboard();
  } catch (err) {
    console.error(err); status("patientStatus","সংরক্ষণ হয়নি। তথ্য ও ডেটাবেস সেটআপ পরীক্ষা করুন।",true);
  } finally { $("savePatientBtn").disabled = false; }
});

async function openPayments(id) {
  selectedPatientId = id;
  const p = patientsCache.find(x => x.id === id); if (!p) return;
  $("paymentArea").classList.remove("hidden"); $("paymentTitle").textContent = `${p.name} — পেমেন্টের ইতিহাস`;
  $("payDate").value = todayDhaka(); $("payAmount").value = ""; $("payNote").value = "";
  const {data,error} = await supabase.from("payments").select("*").eq("patient_id",id).order("paid_on",{ascending:false});
  if (error) { status("patientStatus","পেমেন্টের ইতিহাস লোড হয়নি।",true); return; }
  $("paymentsBody").innerHTML = data.length ? data.map(x => `<tr><td data-label="তারিখ">${safe(x.paid_on)}</td><td data-label="টাকা">৳${money(x.amount)}</td><td data-label="মন্তব্য">${safe(x.note || "—")}</td></tr>`).join("") : `<tr><td colspan="3">এখনও কোনো পেমেন্ট নেই।</td></tr>`;
  $("paymentArea").scrollIntoView({behavior:"smooth",block:"start"});
}
$("closePaymentBtn").addEventListener("click",()=>$("paymentArea").classList.add("hidden"));
$("addPaymentBtn").addEventListener("click", async () => {
  const amount = Number($("payAmount").value);
  if (!selectedPatientId || !Number.isFinite(amount) || amount <= 0 || !$("payDate").value) {
    status("patientStatus","সঠিক টাকার পরিমাণ ও তারিখ দিন।",true); return;
  }
  $("addPaymentBtn").disabled = true;
  const {error} = await supabase.from("payments").insert({
    patient_id:selectedPatientId, amount, paid_on:$("payDate").value, note:$("payNote").value.trim()
  });
  $("addPaymentBtn").disabled = false;
  if (error) { console.error(error); status("patientStatus","পেমেন্ট যোগ হয়নি।",true); return; }
  status("patientStatus","পেমেন্ট যোগ হয়েছে।");
  await loadDashboard(); await openPayments(selectedPatientId);
});

supabase.auth.onAuthStateChange((_event, session) => {
  $("loginPanel").classList.toggle("hidden", !!session);
  $("dashboard").classList.toggle("hidden", !session);
  $("logoutBtn").classList.toggle("hidden", !session);
  if (session) setTimeout(loadDashboard, 0);
});
$("pInitialDate").value = todayDhaka();
$("payDate").value = todayDhaka();
await showSession();
