const KEY = "library";
const DAMAGED_KEY = "library-damaged";

const isText = (value, longest) => typeof value === "string" && value.trim() !== "" && value.length <= longest;

// Saved data can be old, cut short or edited by hand, so every book is checked before it is used.
function isBook(raw) {
  return (
    raw !== null &&
    typeof raw === "object" &&
    isText(raw.title, 150) &&
    isText(raw.author, 100) &&
    Number.isInteger(raw.pages) &&
    raw.pages >= 1 &&
    raw.pages <= 9999 &&
    typeof raw.read === "boolean"
  );
}

// `store` is a function, because even touching localStorage can throw when it is blocked.
// `books` is null when nothing was ever saved.
function loadBooks(store) {
  let text;
  try {
    text = store().getItem(KEY);
  } catch {
    return { books: null, problem: "blocked" };
  }
  if (text === null) return { books: null, problem: null };

  let raw = null;
  try {
    raw = JSON.parse(text);
  } catch {
    // null counts as damaged below
  }
  const books = Array.isArray(raw) ? raw.filter(isBook) : [];
  if (Array.isArray(raw) && books.length === raw.length) return { books, problem: null };
  try {
    store().setItem(DAMAGED_KEY, text);
    return { books, problem: "damaged" };
  } catch {
    return { books, problem: "damaged-no-copy" };
  }
}

function saveBooks(store, books) {
  try {
    store().setItem(KEY, JSON.stringify(books.map(({ title, author, pages, read }) => ({ title, author, pages, read }))));
    return true;
  } catch {
    return false;
  }
}

if (typeof module !== "undefined") module.exports = { KEY, DAMAGED_KEY, loadBooks, saveBooks };
