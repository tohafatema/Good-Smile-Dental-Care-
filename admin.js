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
      <td><strong>${safe(p.name)}</strong><small>${safe(p.phone)}</small></td>
      <td>${safe(p.complaint || "—")}</td><td>${safe(p.tooth_number || "—")}</td>
      <td>প্রয়োজন: ${p.xray_needed ? "হ্যাঁ":"না"}<small>করা: ${p.xray_done ? "হ্যাঁ":"না"}</small></td>
      <td>৳${money(p.total_bill)}</td><td>৳${money(paid)}</td><td><strong>৳${money(due)}</strong></td>
      <td><button class="table-action" data-edit="${p.id}">এডিট</button><button class="table-action" data-pay="${p.id}">পেমেন্ট</button></td>
    </tr>`;
  }).join("") : `<tr><td colspan="8">কোনো রোগী পাওয়া যায়নি।</td></tr>`;
  $("patientsBody").querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => editPatient(b.dataset.edit)));
  $("patientsBody").querySelectorAll("[data-pay]").forEach(b => b.addEventListener("click", () => openPayments(b.dataset.pay)));
}

$("patientSearch").addEventListener("input", renderPatients);
$("appointmentSearch").addEventListener("input", renderAppointments);

function renderAppointments() {
  const q = $("appointmentSearch").value.trim().toLowerCase();
  const rows = appointmentsCache.filter(a => `${a.patient_name} ${a.patient_phone}`.toLowerCase().includes(q));
  $("appointmentsBody").innerHTML = rows.length ? rows.map(a => `<tr>
    <td><strong>${safe(a.serial_no || "—")}</strong></td><td>${safe(a.preferred_date || "—")}</td>
    <td>${safe(a.patient_name)}</td><td>${safe(a.patient_phone)}</td><td>${safe(a.treatment)}</td>
    <td>${safe(a.preferred_time)}</td><td>${safe(a.status || "নতুন অনুরোধ")}</td>
  </tr>`).join("") : `<tr><td colspan="7">কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।</td></tr>`;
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
  $("paymentsBody").innerHTML = data.length ? data.map(x => `<tr><td>${safe(x.paid_on)}</td><td>৳${money(x.amount)}</td><td>${safe(x.note || "—")}</td></tr>`).join("") : `<tr><td colspan="3">এখনও কোনো পেমেন্ট নেই।</td></tr>`;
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
