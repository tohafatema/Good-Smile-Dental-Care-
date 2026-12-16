const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
document.querySelectorAll(".nav a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  toggle.setAttribute("aria-expanded", "false");
}));
document.getElementById("year").textContent = new Date().getFullYear();

// Set the earliest selectable appointment date to today.
const dateInput = document.getElementById("preferredDate");
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
  .toISOString().slice(0, 10);
dateInput.min = localToday;

// WhatsApp click-to-chat: the website does not store appointment details.
const clinicWhatsAppNumber = "8801998175404";
document.getElementById("appointmentForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const message = [
    "আসসালামু আলাইকুম, Good Smile Dental Care-এ অ্যাপয়েন্টমেন্ট নিতে চাই।",
    `নাম: ${data.get("patientName")}`,
    `মোবাইল: ${data.get("patientPhone")}`,
    `সেবা: ${data.get("treatment")}`,
    `পছন্দের তারিখ: ${data.get("preferredDate")}`,
    `পছন্দের সময়: ${data.get("preferredTime")}`
  ].join("\n");
  const url = `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
});
