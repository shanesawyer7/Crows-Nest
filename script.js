// 1. BOOKING LINK
// The address of the shop’s Square booking page goes between the quotes.
// Every "Book" button on the page opens it.
const BOOKING_URL = "https://book.squareup.com/appointments/yf6hwjzuz6om4i/location/LMT1E4RAZN7TV/services?buttonTextColor=ffffff&color=d1432a&locale=en-GB&referrer=so";

if (BOOKING_URL) {
  document.querySelectorAll("[data-book]").forEach((link) => {
    link.href = BOOKING_URL;
  });
}

// 2. HAIRCUT CLIPS
// Clip 1 uses clips/cut-1.mp4, plus images/cut-1.jpg while it loads.
// The numbers below are the order they appear in. Move, add or remove one.
const CLIPS = [1, 10, 8, 11, 9, 12, 2, 13, 3, 4, 5, 6, 7];
const row = document.querySelector("#clip-row");

for (const n of CLIPS) {
  row.insertAdjacentHTML("beforeend", `
    <button class="clip" type="button" aria-label="Play or pause clip ${n}">
      <video src="clips/cut-${n}.mp4" poster="images/cut-${n}.jpg" muted loop playsinline preload="none"></video>
    </button>`);
}

const play = (video) => video.play().catch(() => {}); // the browser may refuse: the photo stays

// The two best bits videos work as a pair, so a tap on one acts on both.
const reels = [...document.querySelectorAll(".reels video")];

// Tap a clip to pause it, tap again to play. We remember the pause.
document.addEventListener("click", (event) => {
  const video = event.target.closest(".clip")?.querySelector("video");
  if (!video) return;
  const group = reels.includes(video) ? reels : [video];
  const start = group.every((v) => v.paused);
  group.forEach((v) => {
    v.dataset.stopped = start ? "" : "yes";
    if (!start) v.pause();
    else if (!v.ended) play(v);
  });
});

// Only play clips that are on screen, to save data and battery.
// People who ask their device for less motion get still photos instead.
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!lessMotion) {
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      target.dataset.seen = isIntersecting ? "yes" : "";
      if (!isIntersecting) target.pause();
      else if (target.dataset.stopped !== "yes" && !target.ended) play(target);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll(".clip video").forEach((video) => watcher.observe(video));
}

// 3. BEST BITS ENDING
// When both videos have ended, the curtain says the shop's name once,
// across the pair. Then both start again together.
const curtain = document.querySelector(".curtain");

reels.forEach((video) => video.addEventListener("ended", () => {
  if (!reels.every((v) => v.ended)) return;
  curtain.classList.add("show");
  setTimeout(() => reels.forEach((v) => { v.currentTime = 0; }), 1500); // hidden behind the card
  setTimeout(() => {
    curtain.classList.remove("show");
    reels.forEach((v) => {
      if (v.dataset.seen && v.dataset.stopped !== "yes") play(v);
    });
  }, 3000); // same length as the animation in style.css
}));

// 4. ARROW BUTTONS: move the row by one clip
const move = (direction) => {
  const step = row.querySelector(".clip").offsetWidth + 16;
  row.scrollBy({ left: direction * step, behavior: lessMotion ? "auto" : "smooth" });
};

document.querySelector("#prev").addEventListener("click", () => move(-1));
document.querySelector("#next").addEventListener("click", () => move(1));
row.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  move(event.key === "ArrowRight" ? 1 : -1);
});

// 5. OPEN NOW
// Reads the opening hours table on the page, so the hours live in one place.
// Add holidays here, written year-month-day: ["2027-03-17", "2027-12-25"]
const CLOSED_DATES = [];

const openLine = document.querySelector("#open-now");

// One entry per table row, such as { name: "Monday", times: ["10:00", "19:00"] }.
// A closed day has no times in it, so times is null.
const week = [...document.querySelectorAll(".visit tr")].map((tr) => ({
  name: tr.querySelector("th").textContent,
  times: tr.querySelector("td").textContent.match(/\d+:\d+/g),
}));

// What day, date and time it is in the shop, wherever the visitor is.
const shopTime = (date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Dublin", hourCycle: "h23", weekday: "long",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  return { day: get("weekday"), date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
};

const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

// "19:00" becomes "7pm" and "9:30" becomes "9:30am"
const friendly = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}${minutes ? ":" + String(minutes).padStart(2, "0") : ""}${hours < 12 ? "am" : "pm"}`;
};

const openMessage = () => {
  const today = shopTime(new Date());
  const now = toMinutes(today.time);
  const noon = new Date(`${today.date}T12:00:00Z`).getTime(); // counting days from noon is safe when the clocks change

  // Start with today (0) and look ahead until we find a day the shop opens.
  for (let ahead = 0; ahead <= 14; ahead++) {
    const { day, date } = shopTime(new Date(noon + ahead * 24 * 60 * 60 * 1000));
    const times = week.find((entry) => entry.name === day)?.times;
    if (!times || CLOSED_DATES.includes(date)) continue;

    const [opens, closes] = times;
    if (ahead === 0 && now >= toMinutes(closes)) continue; // already shut for today
    if (ahead === 0 && now >= toMinutes(opens)) return { open: true, text: `Open now, until ${friendly(closes)}` };

    const when = ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : `on ${day}`;
    return { open: false, text: `Closed now, opens ${friendly(opens)} ${when}` };
  }
  return null;
};

const showOpen = () => {
  const message = openMessage();
  openLine.hidden = !message;
  if (!message) return;
  openLine.textContent = message.text;
  openLine.classList.toggle("yes", message.open);
};

showOpen();
setInterval(showOpen, 60 * 1000); // check again every minute
