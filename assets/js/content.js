/* ============================================================
   content.js — EVERYTHING YOU EDIT IS IN THIS FILE.
   Nothing else in the project needs touching to make it yours.
   ============================================================ */

export const CONTENT = {

  /* ---------- who you are ---------- */
  mark: "JL",                          // the little logo in the corner / the intro
  firstName: "John",
  lastName: "Latif",
  role: "Frontend developer",
  lede: "I build interfaces that move — then make them fast.",
  availability: "Open to junior roles",
  location: "Alexandria, Egypt",
  whatsapp: "https://wa.me/johnlatiff",  // ← your WhatsApp link, exactly as it should open
  whatsappLabel: "John Latif",           // ← the words shown on the big contact link

  /* ---------- the hero ----------
     The site always OPENS on the robot. `figure` is what the burn reveals:
       "photo" → your photo (assets/john.jpg)      ← current
       "robot" → a second, cleaner robot
     To change the photo, just replace assets/john.jpg with another file of the
     same name (portrait works best, anything from 3:4 to 4:5).
     If the photo ever fails to load, the site falls back to the robot on its own.
  ------------------------------------------ */
  hero: {
    figure: "photo",
    photo: "assets/john.jpg",
    photoAlt: "John Latif",
    /* where your face is in the photo, 0..1 across and down from the top-left.
       The hover window uses it to line your face up with the robot's head. */
    face: { x: 0.54, y: 0.21 }
  },

  /* ---------- the hoodie ---------- */
  hoodie: {
    color: "#e8e2d4",                  // default colour
    palette: ["#e8e2d4", "#ff5c2b", "#7ea2ff", "#9ec9a6", "#c9a3ff", "#1a1a1d"]
  },

  /* ---------- stack ---------- */
  stack: [
    { name: "Front end",     tags: ["HTML5", "CSS3", "JavaScript", "React"] },
    { name: "Back end",      tags: ["Node.js", "Express"] },
    { name: "Data",          tags: ["Firebase", "PostgreSQL"] },
    { name: "Media",         tags: ["Cloudinary"] }
  ],

  /* ---------- projects: replace these three ---------- */
  projects: [
    {
      title: "John's Store",
      titleAr: "متجر جون",
      year: "2026",
      description: "A storefront for topping up in-game currency (PUBG Mobile and others): product picker, order flow and a Node/Express backend.",
      descriptionAr: "موقع لشحن العملات الرقمية زي ببجي موبايل: اختيار الباقة، خطوات الطلب، وباك إند على Node و Express.",
      tags: ["HTML", "CSS", "JS", "Node.js", "Express", "Firebase"],
      link: "https://john-pubg-store.vercel.app"
    },
    {
      title: "Husky Login",
      titleAr: "هاسكي لوجين",
      year: "2026",
      description: "A login screen with a mascot that covers its eyes while you type your password, sulks when you get it wrong, and throws hearts when you get in.",
      descriptionAr: "شاشة تسجيل دخول فيها هاسكي بيغطي عينه لما تكتب الباسورد، وبيزعل لو غلطت، وبيرمي قلوب لما تدخل.",
      tags: ["React", "CSS", "RTL"],
      link: "https://login-test-john.vercel.app"
    }
  ],

  /* ---------- contact ---------- */
  socials: [
    { label: "GitHub",   href: "https://github.com/" },   // ← your profile
    { label: "LinkedIn", href: "https://linkedin.com/in/" },
    { label: "Telegram", href: "https://t.me/" },
    { label: "Instagram", href: "https://instagram.com/" }
  ]
};

/* ============================================================
   UI strings — English + Arabic.
   The AR button in the header flips the whole page to Arabic (RTL).
   Add your own strings here if you translate the paragraphs.
   ============================================================ */

export const UI = {
  en: {
    mark: "JL",
    "nav.about": "About",
    "nav.work": "Work",
    "nav.contact": "Contact",
    available: "Open to junior roles",
    "hero.eyebrow": "Portfolio — Alexandria, EG",
    "hero.first": "John",
    "hero.last": "Latif",
    "hero.role": "Frontend developer",
    "hero.lede": "I build interfaces that move — then make them fast.",
    "burn.eyebrow": "Act I",
    "burn.title": "It starts as a machine.",
    "burn.body": "Keep scrolling. The shell burns off, and what is left is still a machine — a cleaner one.",
    "reveal.eyebrow": "Act II",
    "reveal.title": "Then it's me.",
    "reveal.body": "The machine is generated in the browser — every polygon of it. The person is the only real thing on the page.",
    cue: "Scroll",
    "hoodie.eyebrow": "01 — Object",
    "hoodie.title": "The hoodie",
    "hoodie.body": "The uniform. Drag it to spin, pick a color, and it keeps the one you choose.",
    "hoodie.hint": "Drag to spin · pick any color",
    "laptop.eyebrow": "02 — Screen",
    "laptop.title": "Where it gets built",
    "laptop.body": "Scroll and the lid opens. Everything here is the same kind of thing: HTML, CSS and a little JavaScript, shipped straight to the edge.",
    "laptop.link": "See the work",
    "about.eyebrow": "About",
    "about.title": "Eighteen, in Alexandria,\nshipping on the front end.",
    "about.p1": "I'm John Latif, a frontend developer. I care about the part of a product people actually touch: type that reads well, motion that explains something, and pages that stay quick on a slow connection.",
    "about.p2": "I work in React with a Node and Express backend, Firebase or PostgreSQL underneath, and Cloudinary for images. Currently open to junior developer roles and freelance front-end work.",
    "about.f1k": "Based in",
    "about.f1v": "Alexandria, Egypt",
    "about.f2k": "Focus",
    "about.f2v": "Frontend, UI motion",
    "about.f3k": "Status",
    "about.f3v": "Open to junior roles",
    "stack.eyebrow": "Stack",
    "stack.title": "What I build with",
    "work.eyebrow": "Selected work",
    "work.title": "Projects",
    "work.note": "Placeholder projects — swap them in assets/js/content.js",
    "contact.eyebrow": "Contact",
    "contact.title": "Open to junior developer roles.",
    "contact.whatsapp": "WhatsApp",
    "contact.built": "Built with Three.js, no build step."
  },

  ar: {
    mark: "JL",
    "nav.about": "عني",
    "nav.work": "شغلي",
    "nav.contact": "تواصل",
    available: "متاح لوظايف junior",
    "hero.eyebrow": "بورتفوليو — الإسكندرية، مصر",
    "hero.first": "John",
    "hero.last": "Latif",
    "hero.role": "مطوّر واجهات أمامية",
    "hero.lede": "ببني واجهات بتتحرك، وبعدين بخليها سريعة.",
    "burn.eyebrow": "الفصل الأول",
    "burn.title": "بيبدأ كآلة.",
    "burn.body": "كمّل نزول. القشرة بتحترق، واللي بيفضل برضه آلة — بس أنضف.",
    "reveal.eyebrow": "الفصل التاني",
    "reveal.title": "وبعدين يبقى أنا.",
    "reveal.body": "الآلة متولّدة جوه المتصفح، كل شكل فيها. الشخص هو الحاجة الحقيقية الوحيدة في الصفحة.",
    cue: "انزل",
    "hoodie.eyebrow": "٠١ — قطعة",
    "hoodie.title": "الهودي",
    "hoodie.body": "الزي الرسمي. اسحبه يلف، واختار لون، وهيفضل اللون اللي اخترته.",
    "hoodie.hint": "اسحب للف · اختار أي لون",
    "laptop.eyebrow": "٠٢ — الشاشة",
    "laptop.title": "هنا بيتعمل الشغل",
    "laptop.body": "انزل والغطا بيفتح. كل حاجة هنا من نفس النوع: HTML و CSS وشوية JavaScript، وبتطلع على النت على طول.",
    "laptop.link": "شوف الشغل",
    "about.eyebrow": "عني",
    "about.title": "تمنتاشر سنة، في الإسكندرية،\nوبشتغل على الفرونت إند.",
    "about.p1": "أنا جون لطيف، مطوّر واجهات أمامية. بهتم بالجزء اللي الناس بتلمسه فعلاً: خط يتقرا كويس، حركة بتشرح حاجة، وصفحة بتفضل سريعة على نت ضعيف.",
    "about.p2": "بشتغل بـ React، وباك إند Node و Express، و Firebase أو PostgreSQL، و Cloudinary للصور. دلوقتي متاح لوظايف junior developer وشغل فرونت إند حر.",
    "about.f1k": "مكاني",
    "about.f1v": "الإسكندرية، مصر",
    "about.f2k": "التركيز",
    "about.f2v": "فرونت إند وحركة الواجهة",
    "about.f3k": "الحالة",
    "about.f3v": "متاح لوظايف junior",
    "stack.eyebrow": "التقنيات",
    "stack.title": "بشتغل بإيه",
    "work.eyebrow": "أعمال مختارة",
    "work.title": "مشاريع",
    "work.note": "مشاريع مؤقتة — غيّرها من assets/js/content.js",
    "contact.eyebrow": "تواصل",
    "contact.title": "متاح لوظايف junior developer.",
    "contact.whatsapp": "واتساب",
    "contact.built": "مبني بـ Three.js، من غير build step."
  }
};
