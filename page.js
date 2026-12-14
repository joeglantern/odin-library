const CLOTHS = ["#1f5c4d", "#8a2f3b", "#9a4510", "#5b3a78", "#2f5d73", "#655411"];

const PROBLEMS = {
  blocked: "This browser won’t let the page save. Your books will be gone when you close it.",
  damaged: "Some saved books were damaged and couldn’t be read. A copy of the old data is kept in this browser.",
  "damaged-no-copy": "Some saved books were damaged and couldn’t be read.",
};

const store = () => window.localStorage;
const piles = { unread: document.getElementById("unread"), read: document.getElementById("read") };
const message = document.getElementById("message");
const newBook = document.getElementById("new-book");
const firstBook = document.getElementById("first-book");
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
// Widths and places move in steps of 3%, so two edges are either level or clearly apart.
function look({ title, author, pages }) {
  let hash = 7;
  for (const letter of title + author) hash = (hash * 31 + letter.codePointAt(0)) % 99991;
  const width = 91 + (hash % 3) * 3;
  const places = (100 - width) / 3 + 1;
  return {
    "--cloth": CLOTHS[hash % CLOTHS.length],
    "--width": `${width}%`,
    "--shift": `${(Math.floor(hash / 3) % places) * 3}%`,
    "--thick": `${(2.6 + Math.min(pages, 900) * 0.0145).toFixed(2)}rem`,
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
    const count = pile.querySelector(".count");
    count.textContent = books.length === 1 ? "1 book" : `${books.length} books`;
    count.hidden = books.length === 0;
    pile.querySelector(".none").hidden = books.length > 0;
    const list = pile.querySelector(".books");
    list.hidden = books.length === 0;
    list.replaceChildren(...books.map(makeBook));
  }
  // With no books at all, the button stands on the empty shelf instead of at the top.
  newBook.hidden = myLibrary.length === 0;
  firstBook.hidden = myLibrary.length > 0;
}

const positions = () =>
  new Map([...document.querySelectorAll(".book")].map((item) => [item.dataset.id, item.getBoundingClientRect()]));

// Changes the library, saves and redraws it, then slides each book from where it was.
function update(change) {
  const before = positions();
  change();
  if (!saveBooks(store, myLibrary)) {
    message.textContent += " It couldn’t be saved, so it will be gone when you close this page.";
  }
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
  update(() => {
    putBack(lastRemoved);
    say(`${book.title} is back.`);
  });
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

for (const button of [newBook, firstBook]) button.addEventListener("click", () => dialog.showModal());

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
    say(`Added ${book.title}.`);
  });
  focusBook(book.id);
});

/* Opening the page */
function fill(books) {
  myLibrary.length = 0;
  for (const { title, author, pages, read } of books) addBookToLibrary(title, author, pages, read);
  showBooks();
}

// For a first visit. Page counts vary by edition.
const EXAMPLES = [
  { title: "The Hobbit", author: "J.R.R. Tolkien", pages: 295, read: false },
  { title: "Half of a Yellow Sun", author: "Chimamanda Ngozi Adichie", pages: 433, read: false },
  { title: "Dune", author: "Frank Herbert", pages: 612, read: false },
  { title: "Things Fall Apart", author: "Chinua Achebe", pages: 209, read: true },
  { title: "A Grain of Wheat", author: "Ngũgĩ wa Thiong’o", pages: 247, read: true },
];

const { books, problem } = loadBooks(store);
fill(books ?? EXAMPLES);
if (problem) say(PROBLEMS[problem]);

window.addEventListener("storage", (event) => {
  if (event.key !== KEY && event.key !== null) return;
  fill(loadBooks(store).books ?? EXAMPLES);
  say("Your books changed in another tab. This page now matches.");
});
