document.addEventListener("DOMContentLoaded", () => {
  initNav();
  initCursorGlow();
  initReveal();
  initCounters();
  initProductSliders();
  initOrderModal();
  initReviews();
  initContactForm();
});

/* ── Navigation ── */
function initNav() {
  const nav = document.getElementById("nav");
  const burger = document.getElementById("navBurger");
  const links = document.getElementById("navLinks");
  const navLinks = document.querySelectorAll(".nav__link");

  window.addEventListener("scroll", () => {
    nav.classList.toggle("nav--scrolled", window.scrollY > 40);
  }, { passive: true });

  burger?.addEventListener("click", () => {
    burger.classList.toggle("open");
    links.classList.toggle("open");
  });

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      burger?.classList.remove("open");
      links?.classList.remove("open");
    });
  });

  const sections = document.querySelectorAll("section[id]");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          navLinks.forEach((l) => l.classList.remove("active"));
          const active = document.querySelector(`.nav__link[href="#${entry.target.id}"]`);
          active?.classList.add("active");
        }
      });
    },
    { rootMargin: "-40% 0px -50% 0px" }
  );
  sections.forEach((s) => observer.observe(s));
}

/* ── Cursor glow ── */
function initCursorGlow() {
  const glow = document.getElementById("cursorGlow");
  if (!glow || !window.matchMedia("(hover: hover)").matches) return;

  let x = 0, y = 0;
  let cx = 0, cy = 0;

  document.addEventListener("mousemove", (e) => {
    x = e.clientX;
    y = e.clientY;
  });

  function animate() {
    cx += (x - cx) * 0.08;
    cy += (y - cy) * 0.08;
    glow.style.left = cx + "px";
    glow.style.top = cy + "px";
    requestAnimationFrame(animate);
  }
  animate();
}

/* ── Scroll reveal ── */
function initReveal() {
  const els = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          const delay = entry.target.closest(".products__grid, .reviews__grid, .hero__stats")
            ? [...entry.target.parentElement.children].indexOf(entry.target) * 80
            : 0;
          setTimeout(() => entry.target.classList.add("visible"), delay);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  els.forEach((el) => observer.observe(el));
}

/* ── Animated counters ── */
function initCounters() {
  const counters = document.querySelectorAll(".stat__num[data-count]");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.dataset.count, 10);
        const duration = 1800;
        const start = performance.now();

        function tick(now) {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          el.textContent = Math.round(eased * target);
          if (progress < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        observer.unobserve(el);
      });
    },
    { threshold: 0.5 }
  );
  counters.forEach((c) => observer.observe(c));
}

/* ── Product image sliders ── */
function initProductSliders() {
  document.querySelectorAll(".product-card").forEach((card) => {
    const imgs = card.querySelectorAll(".product-card__img");
    const dots = card.querySelectorAll(".product-card__dot");
    if (imgs.length <= 1) return;

    let current = 0;
    let interval;

    function show(index) {
      imgs.forEach((img, i) => img.classList.toggle("active", i === index));
      dots.forEach((dot, i) => dot.classList.toggle("active", i === index));
      current = index;
    }

    dots.forEach((dot, i) => {
      dot.addEventListener("click", () => {
        show(i);
        clearInterval(interval);
        interval = setInterval(() => show((current + 1) % imgs.length), 4000);
      });
    });

    interval = setInterval(() => show((current + 1) % imgs.length), 4000);
  });
}

/* ── Order modal ── */
function initOrderModal() {
  const modal = document.getElementById("orderModal");
  const backdrop = document.getElementById("modalBackdrop");
  const closeBtn = document.getElementById("modalClose");
  const form = document.getElementById("orderForm");
  const productLabel = document.getElementById("modalProduct");
  const productInput = document.getElementById("orderProductName");

  document.querySelectorAll(".order-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.dataset.product;
      productLabel.textContent = name;
      productInput.value = name;
      openModal();
    });
  });

  function openModal() {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  closeBtn?.addEventListener("click", closeModal);
  backdrop?.addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("open")) closeModal();
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("orderSubmit");
    submitBtn.disabled = true;
    submitBtn.textContent = "Placing Order...";

    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Order failed");

      showToast(`Order #${data.orderId} placed! We'll contact you soon.`, "success");
      form.reset();
      productInput.value = payload.productName;
      closeModal();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Confirm Order";
    }
  });
}

/* ── Reviews ── */
function initReviews() {
  loadReviews();
  initStarRating();

  const form = document.getElementById("reviewForm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;

    const payload = {
      customerName: document.getElementById("reviewName").value,
      rating: parseInt(document.getElementById("reviewRating").value, 10),
      comment: document.getElementById("reviewComment").value,
    };

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit review");

      prependReview(data.review);
      form.reset();
      setStars(5);
      showToast("Thank you for your review!", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });
}

async function loadReviews() {
  const grid = document.getElementById("reviewsGrid");
  const empty = document.getElementById("reviewsEmpty");
  if (!grid) return;

  try {
    const res = await fetch("/api/reviews");
    const reviews = await res.json();
    grid.querySelectorAll(".review-card").forEach((c) => c.remove());

    if (reviews.length === 0) {
      empty?.classList.remove("hidden");
      return;
    }

    empty?.classList.add("hidden");
    reviews.forEach((r, i) => {
      const div = document.createElement("div");
      div.innerHTML = renderReviewCard(r);
      const card = div.firstElementChild;
      card.style.transitionDelay = i * 80 + "ms";
      card.classList.add("reveal");
      grid.appendChild(card);
      new IntersectionObserver(
        ([e]) => { if (e.isIntersecting) e.target.classList.add("visible"); },
        { threshold: 0.1 }
      ).observe(card);
    });
  } catch {
    if (empty) {
      empty.textContent = "Unable to load reviews.";
      empty.classList.remove("hidden");
    }
  }
}

function renderReviewCard(r) {
  const stars = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
  return `
    <div class="review-card">
      <div class="review-card__stars">${stars}</div>
      <p class="review-card__text">"${escapeHtml(r.comment)}"</p>
      <span class="review-card__author">— ${escapeHtml(r.customer_name)}</span>
    </div>`;
}

function prependReview(r) {
  const grid = document.getElementById("reviewsGrid");
  const empty = document.getElementById("reviewsEmpty");
  empty?.classList.add("hidden");
  const div = document.createElement("div");
  div.innerHTML = renderReviewCard(r);
  const card = div.firstElementChild;
  card.classList.add("reveal", "visible");
  grid.prepend(card);
}

function initStarRating() {
  const stars = document.querySelectorAll(".star");
  const input = document.getElementById("reviewRating");

  stars.forEach((star) => {
    star.addEventListener("click", () => setStars(parseInt(star.dataset.value, 10)));
    star.addEventListener("mouseenter", () => highlightStars(parseInt(star.dataset.value, 10)));
  });

  document.getElementById("starRating")?.addEventListener("mouseleave", () => {
    highlightStars(parseInt(input.value, 10));
  });

  setStars(5);
}

function setStars(value) {
  document.getElementById("reviewRating").value = value;
  highlightStars(value);
}

function highlightStars(value) {
  document.querySelectorAll(".star").forEach((s) => {
    s.classList.toggle("active", parseInt(s.dataset.value, 10) <= value);
  });
}

/* ── Contact form ── */
function initContactForm() {
  const form = document.getElementById("contactForm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Sending...";

    const payload = {
      name: document.getElementById("contactName").value,
      email: document.getElementById("contactEmail").value,
      message: document.getElementById("contactMessage").value,
    };

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send");

      showToast(data.message, "success");
      form.reset();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Send Message";
    }
  });
}

/* ── Toast ── */
let toastTimer;
function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = "toast show toast--" + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 4000);
}

/* ── Utility ── */
function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}
