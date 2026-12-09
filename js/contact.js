// Contact window, after dizmar.xyz: the menu's "Contact" opens a full-screen black window with a
// classic form (Name, Email, Message) on thin white lines, the e-mail address (to copy or open in
// the mail app), Instagram and LinkedIn at the foot, and the anime eye looping small at the bottom.
// "Send" posts the message to Formspree (FORM_ENDPOINT, 15 s limit); if that fails, the mail app
// opens with the message already written. What you
// type is kept if you close and reopen it. Esc or "Close ×" fades it out. Styles: "Contact" in style.css.
import { hero, heroPoster } from "./data.js";

const EMAIL = "hello.nicolombardi@gmail.com";
const FORM_ENDPOINT = "https://formspree.io/f/mwlbvozw"; // public form address, not a secret
const SEND_TIMEOUT = 15000;
const INSTAGRAM = "https://www.instagram.com/nickprods/";
const LINKEDIN = "https://www.linkedin.com/in/nicolo-lombardi/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let dialog, form, inputs, errorEl, statusEl, sendBtn, trap, closeTimer, pending = false;

const el = (tag, attrs = {}, kids = []) => {
  const n = Object.assign(document.createElement(tag), attrs);
  n.append(...kids);
  return n;
};
const ERRORS = { name: "Write your name", email: "Write a valid email", message: "Write a message" };

function build() {
  const field = (name, label, input) => {
    input.name = name;
    input.id = "contact-" + name;
    return el("p", { className: "contact-field" }, [el("label", { htmlFor: input.id, textContent: label }), input]);
  };
  inputs = {
    name: el("input", { type: "text", autocomplete: "name", maxLength: 120 }),
    email: el("input", { type: "email", autocomplete: "email", maxLength: 200 }),
    message: el("textarea", { rows: 4, maxLength: 5000 }),
  };
  errorEl = el("p", { className: "contact-error", id: "contact-error", role: "alert" });
  statusEl = el("p", { className: "contact-error", role: "status" });
  sendBtn = el("button", { type: "submit", className: "contact-send", textContent: "Send" });
  // spam trap: people never see it
  trap = el("input", { type: "text", name: "_gotcha", tabIndex: -1, autocomplete: "off", className: "contact-trap" });
  trap.setAttribute("aria-hidden", "true");
  form = el("form", { className: "contact-form", noValidate: true }, [
    field("name", "Name", inputs.name),
    field("email", "Email", inputs.email),
    field("message", "Message", inputs.message),
    trap,
    el("div", { className: "contact-actions" }, [sendBtn, errorEl, statusEl]),
  ]);
  Object.values(inputs).forEach((f) => f.addEventListener("input", clearError));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send();
  });
  const copy = el("button", { type: "button", className: "contact-copy", textContent: "Copy email" });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      copy.textContent = "Copied ✓";
    } catch {}
    setTimeout(() => (copy.textContent = "Copy email"), 1800);
  });
  const close = el("button", { type: "button", className: "contact-close", textContent: "Close ×" });
  const eye = el("video", { className: "contact-eye", muted: true, loop: true, playsInline: true, autoplay: true, poster: heroPoster, ariaHidden: "true" });
  eye.innerHTML = `<source src="${hero}" type="video/webm"><source src="${hero.replace(/\.webm$/, ".mp4")}" type="video/mp4">`;
  dialog = el("dialog", { className: "contact" }, [
    el("h2", { className: "contact-title", id: "contact-title", textContent: "Contact" }),
    close,
    eye,
    el("div", { className: "contact-panel" }, [
      form,
      el("div", { className: "contact-direct" }, [
        el("a", { className: "contact-mail", href: `mailto:${EMAIL}`, textContent: EMAIL }),
        el("p", { className: "contact-links" }, [
          copy,
          el("a", { href: INSTAGRAM, target: "_blank", rel: "noopener", textContent: "Instagram" }),
          el("a", { href: LINKEDIN, target: "_blank", rel: "noopener", textContent: "LinkedIn" }),
        ]),
      ]),
    ]),
  ]);
  dialog.setAttribute("aria-labelledby", "contact-title");
  close.addEventListener("click", closeContact);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeContact();
  });
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("contact-open");
    eye.pause();
  });
  document.body.append(dialog);
}

const showError = (key) => {
  errorEl.textContent = ERRORS[key];
  inputs[key].setAttribute("aria-invalid", "true");
  inputs[key].setAttribute("aria-describedby", "contact-error");
  inputs[key].focus({ preventScroll: true });
};
function clearError() {
  errorEl.textContent = "";
  if (!pending && statusEl) statusEl.textContent = "";
  Object.values(inputs).forEach((f) => (f.removeAttribute("aria-invalid"), f.removeAttribute("aria-describedby")));
}
function send() {
  const v = Object.fromEntries(Object.entries(inputs).map(([k, f]) => [k, f.value.trim()]));
  if (!v.name) return showError("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return showError("email");
  if (!v.message) return showError("message");
  const mailto = () => {
    const subject = encodeURIComponent(`Project enquiry from ${v.name}`);
    const body = encodeURIComponent(`${v.message}\n\n${v.name}\n${v.email}`);
    location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
  };
  if (pending) return;
  pending = true;
  sendBtn.disabled = true;
  statusEl.textContent = "Sending…";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SEND_TIMEOUT);
  fetch(FORM_ENDPOINT, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ name: v.name, email: v.email, message: v.message, _subject: `Project enquiry from ${v.name}`, _gotcha: trap.value }),
    signal: ctrl.signal,
  })
    .then((r) => {
      if (!r.ok) throw new Error(r.status);
      statusEl.textContent = "Message sent ✓";
      form.reset();
      Object.values(inputs).forEach((f) => (f.value = ""));
    })
    .catch(() => {
      statusEl.textContent = "Couldn't send: opening your mail app…";
      setTimeout(mailto, 600);
    })
    .finally(() => {
      clearTimeout(timer);
      pending = false;
      sendBtn.disabled = false;
    });
}

export function openContact() {
  if (!dialog) build();
  if (dialog.open) return;
  clearTimeout(closeTimer);
  dialog.classList.remove("is-closing");
  document.documentElement.classList.add("contact-open");
  dialog.showModal();
  dialog.querySelector(".contact-eye").play().catch(() => {});
  inputs.name.focus({ preventScroll: true });
}
export function closeContact() {
  if (!dialog?.open) return;
  if (reduce) return dialog.close();
  dialog.classList.add("is-closing");
  closeTimer = setTimeout(() => (dialog.classList.remove("is-closing"), dialog.close()), 180);
}
