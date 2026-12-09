// Contact window, after dizmar.xyz: the menu's "Contact" opens a full-screen black window with a
// classic form (Name, Email, Message) on thin white lines, the e-mail address (to copy or open in
// the mail app), Instagram and LinkedIn at the foot, and the anime eye looping small at the bottom.
// "Send" opens the mail app with the message already written (no form service is set up). What you
// type is kept if you close and reopen it. Esc or "Close ×" fades it out. Styles: "Contact" in style.css.
import { hero, heroPoster } from "./data.js";

const EMAIL = "hello.nicolombardi@gmail.com";
const INSTAGRAM = "https://www.instagram.com/nickprods/";
const LINKEDIN = "https://www.linkedin.com/in/nicolo-lombardi/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let dialog, form, inputs, errorEl, closeTimer;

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
  form = el("form", { className: "contact-form", noValidate: true }, [
    field("name", "Name", inputs.name),
    field("email", "Email", inputs.email),
    field("message", "Message", inputs.message),
    el("div", { className: "contact-actions" }, [el("button", { type: "submit", className: "contact-send", textContent: "Send" }), errorEl]),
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
  Object.values(inputs).forEach((f) => (f.removeAttribute("aria-invalid"), f.removeAttribute("aria-describedby")));
}
function send() {
  const v = Object.fromEntries(Object.entries(inputs).map(([k, f]) => [k, f.value.trim()]));
  if (!v.name) return showError("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return showError("email");
  if (!v.message) return showError("message");
  const subject = encodeURIComponent(`Project enquiry from ${v.name}`);
  const body = encodeURIComponent(`${v.message}\n\n${v.name}\n${v.email}`);
  location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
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
