const test = require("node:test");
const assert = require("node:assert");
const { KEY, DAMAGED_KEY, loadBooks, saveBooks } = require("./storage.js");

function fakeStore(start = {}) {
  const kept = new Map(Object.entries(start));
  return { kept, getItem: (name) => kept.get(name) ?? null, setItem: (name, value) => kept.set(name, value) };
}

const dune = { title: "Dune", author: "Frank Herbert", pages: 612, read: false };

test("books come back as they were saved, in the same order", () => {
  const store = fakeStore();
  const books = [dune, { title: "<b>Bold</b>", author: "Ngũgĩ", pages: 1, read: true }];
  assert.equal(saveBooks(() => store, books.map((book, id) => ({ id, ...book }))), true);
  assert.deepEqual(loadBooks(() => store), { books, problem: null });
});

test("a first visit and an emptied library are different", () => {
  const store = fakeStore();
  assert.equal(loadBooks(() => store).books, null);
  saveBooks(() => store, []);
  assert.deepEqual(loadBooks(() => store), { books: [], problem: null });
});

test("good books survive damaged ones, and the old data is kept", () => {
  for (const bad of [null, 5, {}, { ...dune, pages: "612" }, { ...dune, pages: 1.5 }, { ...dune, title: " " }, { ...dune, read: 1 }]) {
    const text = JSON.stringify([bad, dune]);
    const store = fakeStore({ [KEY]: text });
    assert.deepEqual(loadBooks(() => store), { books: [dune], problem: "damaged" });
    assert.equal(store.kept.get(DAMAGED_KEY), text);
  }
});

test("data that isn't a list at all is set aside", () => {
  for (const text of ["[{", "null", "{}", '"books"', ""]) {
    const store = fakeStore({ [KEY]: text });
    assert.deepEqual(loadBooks(() => store), { books: [], problem: "damaged" });
    assert.equal(store.kept.get(DAMAGED_KEY), text);
  }
});

test("a blocked or full browser store never breaks the page", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  assert.deepEqual(loadBooks(blocked), { books: null, problem: "blocked" });
  assert.equal(saveBooks(blocked, [dune]), false);
  const full = { getItem: () => "[", setItem: blocked };
  assert.equal(loadBooks(() => full).problem, "damaged-no-copy");
});
