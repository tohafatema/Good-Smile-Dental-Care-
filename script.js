import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY, WHATSAPP_NUMBER } from "./site-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function updateGreeting() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka", hour: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const hour = Number(parts.find(p => p.type === "hour")?.value ?? 0);
  let greeting = "Good Night";
  if (hour >= 5 && hour < 12) greeting = "Good Morning";
  else if (hour >= 12 && hour < 17) greeting = "Good Afternoon";
  else if (hour >= 17 && hour < 21) greeting = "Good Evening";
  document.getElementById("timeGreeting").textContent = greeting;
}
updateGreeting();
setInterval(updateGreeting, 60000);

document.getElementById("year").textContent = new Date().getFullYear();

const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
menuToggle?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
});
nav?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => nav.classList.remove("open")));

const dateInput = document.getElementById("preferredDate");
if (dateInput) {
  const now = new Date();
  const dhakaDate = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Dhaka"}).format(now);
  dateInput.min = dhakaDate;
}

const appointmentForm = document.getElementById("appointmentForm");
appointmentForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.getElementById("appointmentSubmit");
  const status = document.getElementById("appointmentStatus");
  button.disabled = true;
  button.textContent = "সংরক্ষণ হচ্ছে...";
  status.textContent = "";
  const data = {
    patient_name: document.getElementById("patientName").value.trim(),
    patient_phone: document.getElementById("patientPhone").value.trim(),
    treatment: document.getElementById("treatment").value,
    preferred_date: document.getElementById("preferredDate").value,
    preferred_time: document.getElementById("preferredTime").value,
    status: "নতুন অনুরোধ"
  };
  try {
    const { error } = await supabase.from("appointments").insert(data);
    if (error) throw error;
    const msg = [
      "আসসালামু আলাইকুম। Good Smile Dental Care-এ অ্যাপয়েন্টমেন্টের অনুরোধ:",
      `নাম: ${data.patient_name}`,
      `ফোন: ${data.patient_phone}`,
      `সেবা: ${data.treatment}`,
      `তারিখ: ${data.preferred_date}`,
      `সময়: ${data.preferred_time}`,
      "অনুগ্রহ করে অ্যাপয়েন্টমেন্ট নিশ্চিত করবেন।"
    ].join("\n");
    status.textContent = "তথ্য সংরক্ষিত হয়েছে। এখন WhatsApp-এ Send চাপুন।";
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    appointmentForm.reset();
    dateInput.min = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Dhaka"}).format(new Date());
  } catch (err) {
    console.error(err);
    status.textContent = "তথ্য সংরক্ষণ হয়নি। ইন্টারনেট বা সেটআপ পরীক্ষা করে আবার চেষ্টা করুন।";
  } finally {
    button.disabled = false;
    button.textContent = "তথ্য জমা দিয়ে WhatsApp খুলুন ↗";
  }
});
