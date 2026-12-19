const themeButton = document.querySelector(".switch");
const colorMeta = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch (error) {
    /* storage can be blocked; the toggle still applies for this visit */
  }
  const dark = theme === "dark";
  themeButton.setAttribute("aria-checked", String(dark));
  themeButton.setAttribute("aria-label", dark ? "Dark mode" : "Light mode");
  colorMeta.setAttribute("content", dark ? "#0b1220" : "#f4f7fb");
}

applyTheme(document.documentElement.dataset.theme || "dark");
themeButton.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
});

const button = document.querySelector(".menu");
const nav = document.querySelector("#site-nav");
const siteNav = document.querySelector(".nav");

button.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  button.setAttribute("aria-expanded", String(open));
  if (open) siteNav.classList.remove("is-hidden");
});

const sectionLinks = [...nav.querySelectorAll('a[href^="#"]')];

nav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    button.setAttribute("aria-expanded", "false");
  });
});

let lastScrollY = window.scrollY;
let navIdleTimer = 0;

function showNav() {
  siteNav.classList.remove("is-hidden");
}

function updateNavOnScroll() {
  const y = window.scrollY;
  const delta = y - lastScrollY;
  lastScrollY = y;
  siteNav.classList.toggle("is-stuck", y > 8);

  if (nav.classList.contains("is-open") || y < 24) {
    showNav();
  } else if (delta > 4) {
    siteNav.classList.add("is-hidden");
  } else if (delta < -2) {
    showNav();
  }

  window.clearTimeout(navIdleTimer);
  navIdleTimer = window.setTimeout(showNav, 180);
}

function markSection() {
  let current = "";
  sectionLinks.forEach((link) => {
    const section = document.querySelector(link.getAttribute("href"));
    if (!section) return;
    if (section.getBoundingClientRect().top < 140) current = link.getAttribute("href");
  });
  sectionLinks.forEach((link) => {
    link.classList.toggle("is-active", link.getAttribute("href") === current);
  });
}

function onScroll() {
  updateNavOnScroll();
  markSection();
}

markSection();
siteNav.classList.toggle("is-stuck", window.scrollY > 8);
document.addEventListener("scroll", onScroll, { passive: true });

function monthIndex(value) {
  const [year, month] = value.split("-").map(Number);
  return year * 12 + (month - 1);
}

function tenureLabel(totalMonths) {
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years < 1) return months === 1 ? "1 month" : `${months} months`;
  if (months === 0) return years === 1 ? "1 year" : `${years} years`;
  if (months > 6) return `${years}.${months}+ years`;
  return `${years}+ years`;
}

function experienceMonths(now = new Date()) {
  const current = now.getFullYear() * 12 + now.getMonth();
  const ranges = [...document.querySelectorAll(".role-dates")]
    .map((node) => {
      const start = monthIndex(node.dataset.start);
      const statedEnd = node.dataset.end ? monthIndex(node.dataset.end) : current;
      return [start, Math.min(statedEnd, current)];
    })
    .filter(([start, end]) => Number.isFinite(start) && Number.isFinite(end) && start <= current && end >= start)
    .sort((a, b) => a[0] - b[0]);

  const merged = [];
  ranges.forEach((range) => {
    const last = merged[merged.length - 1];
    if (!last || range[0] > last[1] + 1) merged.push(range.slice());
    else last[1] = Math.max(last[1], range[1]);
  });

  return merged.reduce((sum, [start, end]) => sum + (end - start + 1), 0);
}

const yearsLabel = tenureLabel(experienceMonths());
document.querySelectorAll(".years-label").forEach((node) => {
  node.textContent = yearsLabel;
});
const description = document.querySelector('meta[name="description"]');
if (description) {
  description.setAttribute(
    "content",
    description.content.replace("3+ years", yearsLabel),
  );
}

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const revealNodes = document.querySelectorAll(".reveal");

function revealInView() {
  revealNodes.forEach((node) => {
    if (node.classList.contains("is-in")) return;
    if (motion.matches || node.getBoundingClientRect().top < window.innerHeight * 0.88) {
      node.classList.add("is-in");
    }
  });
}

revealInView();
document.addEventListener("scroll", revealInView, { passive: true });
window.addEventListener("resize", revealInView);

const form = document.querySelector("#contact-form");
const note = document.querySelector("#form-note");
const confirmBox = document.querySelector("#form-confirm");
const gmailLink = document.querySelector("#gmail-link");
const writeAnother = document.querySelector("#write-another");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const email = String(data.get("email") || "").trim();
  const message = String(data.get("message") || "").trim();

  if (!name || !email || !message || !email.includes("@")) {
    note.textContent = "Add your name, a valid email, and a message.";
    note.className = "form-note err";
    return;
  }

  const subject = `Portfolio message from ${name}`;
  const body = `Hi Vivek,\n\n${message}\n\n— ${name}\n${email}`;
  const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  gmailLink.href = `https://mail.google.com/mail/?view=cm&fs=1&to=vivekbtu30@gmail.com&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const mail = document.createElement("a");
  mail.href = `mailto:vivekbtu30@gmail.com?${query}`;
  mail.style.display = "none";
  document.body.append(mail);
  mail.click();
  mail.remove();

  note.textContent = "";
  note.className = "form-note";
  form.classList.add("is-sent");
  confirmBox.hidden = false;
});

writeAnother.addEventListener("click", () => {
  form.reset();
  form.classList.remove("is-sent");
  confirmBox.hidden = true;
  note.textContent = "";
  form.querySelector("[name=name]").focus();
});
