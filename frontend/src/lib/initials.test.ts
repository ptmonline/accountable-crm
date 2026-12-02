import { initials } from "./initials";

test.each([
  ["Maria Lopez", "maria@example.com", "ML"],
  ["Maria José de la Cruz", "m@example.com", "MC"],
  ["Cher", "cher@example.com", "C"],
  ["  ada   lovelace  ", "ada@example.com", "AL"],
  ["élodie durand", "e@example.com", "ÉD"],
  [null, "sam@example.com", "S"],
  ["", "sam@example.com", "S"],
  ["   ", "sam@example.com", "S"],
])("%j with %s gives %s", (name, email, expected) => {
  expect(initials(name, email)).toBe(expected);
});
