const myLibrary = [];

function Book(title, author, pages, read) {
  if (!new.target) throw new Error("Use new to make a Book");
  this.id = crypto.randomUUID();
  this.title = title;
  this.author = author;
  this.pages = pages;
  this.read = read;
}

Book.prototype.toggleRead = function () {
  this.read = !this.read;
};

function addBookToLibrary(title, author, pages, read = false) {
  const book = new Book(title, author, pages, read);
  myLibrary.push(book);
  return book;
}

function findBook(id) {
  return myLibrary.find((book) => book.id === id);
}

// Returns where the book was, so it can be put back.
function removeBook(id) {
  const index = myLibrary.findIndex((book) => book.id === id);
  if (index === -1) return null;
  const [book] = myLibrary.splice(index, 1);
  return { book, index };
}

function putBack({ book, index }) {
  myLibrary.splice(index, 0, book);
}

// The last book in the array is the top of its pile, so a finished book lands on top.
function changePile(id) {
  const removed = removeBook(id);
  if (!removed) return null;
  removed.book.toggleRead();
  myLibrary.push(removed.book);
  return removed.book;
}

const tidy = (text) => text.trim().replace(/\s+/g, " ");

// Turns what was typed into a book's details, or a message for each field that needs fixing.
function readForm({ title, author, pages }) {
  const values = { title: tidy(title), author: tidy(author), pages: Number(pages.replace(/[\s,]/g, "")) };
  const errors = {};
  if (!values.title) errors.title = "Type the title.";
  if (!values.author) errors.author = "Type the author.";
  if (!/^[\d\s,]+$/.test(pages) || values.pages < 1 || values.pages > 9999) {
    errors.pages = "Use a whole number from 1 to 9999.";
  }
  return { values, errors };
}

if (typeof module !== "undefined") {
  module.exports = { myLibrary, Book, addBookToLibrary, findBook, removeBook, putBack, changePile, readForm };
}
