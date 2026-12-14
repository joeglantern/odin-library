const test = require("node:test");
const assert = require("node:assert");
const { myLibrary, Book, addBookToLibrary, findBook, removeBook, putBack, changePile, readForm } = require("./library.js");

const titles = () => myLibrary.map((book) => book.title);

test.beforeEach(() => {
  myLibrary.length = 0;
  for (const title of ["A", "B", "C"]) addBookToLibrary(title, "Someone", 100);
});

test("every book gets its own id, even two copies of one title", () => {
  addBookToLibrary("A", "Someone", 100);
  assert.equal(new Set(myLibrary.map((book) => book.id)).size, 4);
});

test("a Book needs new", () => {
  assert.throws(() => Book("A", "Someone", 100, false), /new/);
});

test("toggleRead lives on the prototype and only changes its own book", () => {
  const [a, b] = myLibrary;
  assert.equal(Object.hasOwn(a, "toggleRead"), false);
  a.toggleRead();
  assert.deepEqual([a.read, b.read], [true, false]);
  a.toggleRead();
  assert.equal(a.read, false);
});

test("changing pile puts the book on top", () => {
  const id = myLibrary[0].id;
  assert.equal(changePile(id).read, true);
  assert.deepEqual(titles(), ["B", "C", "A"]);
});

test("a removed book goes back where it was", () => {
  const removed = removeBook(myLibrary[1].id);
  assert.deepEqual(titles(), ["A", "C"]);
  putBack(removed);
  assert.deepEqual(titles(), ["A", "B", "C"]);
});

test("an id that isn't there changes nothing", () => {
  assert.equal(removeBook("nope"), null);
  assert.equal(changePile("nope"), null);
  assert.equal(findBook("nope"), undefined);
  assert.equal(myLibrary.length, 3);
});

test("the form accepts tidy details", () => {
  assert.deepEqual(readForm({ title: "  Dune \n Messiah ", author: "Frank Herbert", pages: " 1,256 " }), {
    values: { title: "Dune Messiah", author: "Frank Herbert", pages: 1256 },
    errors: {},
  });
});

test("the form names each field that needs fixing", () => {
  assert.deepEqual(Object.keys(readForm({ title: "  ", author: "", pages: "" }).errors), ["title", "author", "pages"]);
  for (const pages of ["0", "-5", "1.5", "1e3", "ten", "10000", "0x10", ",", " "]) {
    assert.ok(readForm({ title: "A", author: "B", pages }).errors.pages, pages);
  }
});
