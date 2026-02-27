//Updates live word counters & enforces max words for any textarea that has data-max-words
document.addEventListener("DOMContentLoaded", () => {
  const fields = document.querySelectorAll("textarea[data-max-words]");

  fields.forEach((el) => {
    const max = parseInt(el.dataset.maxWords, 10);
    const counter = document.querySelector(`.current-count[data-for="${el.id}"]`);

    const update = () => {
      //Count words (ignore extra spaces)
      let words = el.value.trim().split(/\s+/).filter(Boolean);

      //Enforce limit
      if (words.length > max) {
        words = words.slice(0, max);
        el.value = words.join(" ");
        el.classList.add("is-invalid");
      } else {
        el.classList.remove("is-invalid");
      }

      //Update counter number
      if (counter) counter.textContent = String(words.length);
    };

    el.addEventListener("input", update);
    update(); //Initialize on load
  });
});
