const CLOTHS = ["#1f5c4d", "#8a2f3b", "#9a4510", "#5b3a78", "#2f5d73", "#655411"];

const piles = { unread: document.getElementById("unread"), read: document.getElementById("read") };
const message = document.getElementById("message");
const undo = document.getElementById("undo");
const dialog = document.getElementById("add");
const form = dialog.querySelector("form");
let lastRemoved = null;

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

// The same book always gets the same cloth and the same place in the pile.
function look({ title, author, pages }) {
  let hash = 7;
  for (const letter of title + author) hash = (hash * 31 + letter.codePointAt(0)) % 99991;
  const width = 92 + (hash % 7);
  return {
    "--cloth": CLOTHS[hash % CLOTHS.length],
    "--width": `${width}%`,
    "--shift": `${hash % (101 - width)}%`,
    "--thick": `${(5.5 + Math.min(pages, 1200) * 0.005).toFixed(2)}rem`,
  };
}

function makeButton(text, action, titleId) {
  const button = make("button", text);
  button.type = "button";
  button.dataset.action = action;
  button.setAttribute("aria-describedby", titleId);
  return button;
}

function makeBook(book) {
  const item = make("li", "", "book");
  item.dataset.id = book.id;
  for (const [name, value] of Object.entries(look(book))) item.style.setProperty(name, value);

  const title = make("h3", book.title);
  title.id = `title-${book.id}`;
  const words = make("div", "", "words");
  words.append(title, make("p", book.author, "author"), make("p", book.pages === 1 ? "1 page" : `${book.pages} pages`));

  const actions = make("div", "", "actions");
  const remove = makeButton("Remove", "remove", title.id);
  remove.className = "remove";
  actions.append(
    makeButton(book.read ? "Mark as unread" : "Mark as read", "move", title.id),
    remove,
  );
  item.append(words, actions);
  return item;
}

function showBooks() {
  for (const [name, pile] of Object.entries(piles)) {
    const books = myLibrary.filter((book) => book.read === (name === "read")).reverse();
    pile.querySelector(".count").textContent = books.length === 1 ? "1 book" : `${books.length} books`;
    pile.querySelector(".none").hidden = books.length > 0;
    const list = pile.querySelector(".books");
    list.hidden = books.length === 0;
    list.replaceChildren(...books.map(makeBook));
  }
}

const positions = () =>
  new Map([...document.querySelectorAll(".book")].map((item) => [item.dataset.id, item.getBoundingClientRect()]));

// Changes the library, redraws it, then slides each book from where it was.
function update(change) {
  const before = positions();
  change();
  showBooks();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const item of document.querySelectorAll(".book")) {
    const from = before.get(item.dataset.id);
    if (!from) continue;
    const to = item.getBoundingClientRect();
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (x || y) {
      item.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], {
        duration: 280,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
  }
}

function say(text, removed = null) {
  message.textContent = text;
  lastRemoved = removed;
  undo.hidden = !removed;
}

// Redrawing replaces the buttons, so put the keyboard back on the book that changed.
function focusBook(id) {
  document.querySelector(`.book[data-id="${id}"] [data-action="move"]`)?.focus();
}

document.querySelector(".piles").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { id } = button.closest(".book").dataset;
  if (button.dataset.action === "move") {
    update(() => {
      const book = changePile(id);
      say(`${book.title} is on the ${book.read ? "Read" : "To read"} pile.`);
    });
    focusBook(id);
  } else {
    update(() => {
      const removed = removeBook(id);
      say(`Removed ${removed.book.title}.`, removed);
    });
    undo.focus();
  }
});

undo.addEventListener("click", () => {
  const { book } = lastRemoved;
  update(() => putBack(lastRemoved));
  say(`${book.title} is back.`);
  focusBook(book.id);
});

/* Adding a book */
function showErrors(errors) {
  for (const name of ["title", "author", "pages"]) {
    const input = form.elements[name];
    const error = document.getElementById(`${name}-error`);
    error.textContent = errors[name] ?? "";
    error.hidden = !errors[name];
    input.removeAttribute("aria-invalid");
    if (errors[name]) input.setAttribute("aria-invalid", "true");
  }
}

const typed = () => Object.fromEntries(["title", "author", "pages"].map((name) => [name, form.elements[name].value]));

document.getElementById("new-book").addEventListener("click", () => dialog.showModal());

document.getElementById("cancel").addEventListener("click", () => {
  form.reset();
  showErrors({});
  dialog.close();
});

// Once a field has been marked wrong, its message follows the typing.
form.addEventListener("input", (event) => {
  if (!event.target.hasAttribute("aria-invalid")) return;
  const { errors } = readForm(typed());
  const marked = ["title", "author", "pages"].filter((name) => form.elements[name].hasAttribute("aria-invalid"));
  showErrors(Object.fromEntries(marked.map((name) => [name, errors[name]])));
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const { values, errors } = readForm(typed());
  showErrors(errors);
  const [firstWrong] = Object.keys(errors);
  if (firstWrong) {
    form.elements[firstWrong].focus();
    return;
  }
  const read = form.elements.read.checked;
  let book;
  form.reset();
  dialog.close();
  update(() => {
    book = addBookToLibrary(values.title, values.author, values.pages, read);
  });
  say(`Added ${book.title}.`);
  focusBook(book.id);
});

// Page counts vary by edition.
addBookToLibrary("The Hobbit", "J.R.R. Tolkien", 295);
addBookToLibrary("Half of a Yellow Sun", "Chimamanda Ngozi Adichie", 433);
addBookToLibrary("Dune", "Frank Herbert", 612);
addBookToLibrary("Things Fall Apart", "Chinua Achebe", 209, true);
addBookToLibrary("A Grain of Wheat", "Ngũgĩ wa Thiong’o", 247, true);
showBooks();
