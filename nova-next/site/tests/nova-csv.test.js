const test = require("node:test");
const assert = require("node:assert/strict");
const csv = require("../nova-csv.js");

test("CSV supports BOM, CRLF, quoted commas, escaped quotes and multiline fields", () => {
  assert.deepEqual(csv.parseCSV('\uFEFFNick,Rank,Note\r\n"A, B",2,"say ""hi"""\r\nC,3,"two\nlines"'),
    [["Nick","Rank","Note"],["A, B","2",'say "hi"'],["C","3","two\nlines"]]);
});
test("CSV rejects unclosed quotes, quotes in bare fields and trailing junk", () => {
  for (const value of ['a,b\n"x,2', 'a,b\nx"y,2', 'a,b\n"x"junk,2'])
    assert.throws(() => csv.parseCSV(value));
});
test("roster CSV and Apps Script rows use identical strict rank and column rules", () => {
  const fromCsv = csv.parseRosterCSV("Нік,Ранг\nAlpha,6\nBeta,10");
  const fromScript = csv.validateRosterRows([["Alpha","6"],["Beta","10"]], false);
  assert.deepEqual(fromCsv, fromScript);
  for (const invalid of ["3abc", "0", "11", "2.5", ""])
    assert.throws(() => csv.validateRosterRows([["Alpha", invalid]], false));
  assert.throws(() => csv.validateRosterRows([["Alpha","3"],["Broken","4extra"]], false));
  assert.throws(() => csv.validateRosterRows([["Alpha","3","extra"]], false));
});
test("contribution CSV accepts 4-6 columns and treats color/note as optional", () => {
  const rows = csv.parseContributionCSV(
    "Nick,Rank,Date,Amount,Color,Note\n" +
    "Four,10. Космос,13.11.2026,1000000\n" +
    "Five,4. Зірка,11.11.2026,500000,так\n" +
    "Six,4. Зірка,11.11.2026,500000,так,вітаємо з новим рангом\n" +
    "EmptyBoth,4. Зірка,11.11.2026,500000,,\n" +
    "EmptyColor,4. Зірка,11.11.2026,500000,,додаток\n" +
    "EmptyNote,4. Зірка,11.11.2026,500000,так,"
  );
  assert.equal(rows.length, 6);
  assert.equal(rows[0].amount, 1000000);
  assert.equal(rows[0].color, "");
  assert.equal(rows[0].note, "");
  assert.equal(rows[1].color, "так");
  assert.equal(rows[1].note, "");
  assert.equal(rows[2].color, "так");
  assert.equal(rows[2].note, "вітаємо з новим рангом");
  assert.equal(rows[3].color, "");
  assert.equal(rows[3].note, "");
  assert.equal(rows[4].color, "");
  assert.equal(rows[4].note, "додаток");
  assert.equal(rows[5].color, "так");
  assert.equal(rows[5].note, "");
});

test("contribution CSV rejects fewer than four or more than six columns and validates all rows atomically", () => {
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Color,Note\nAlpha,6,19.12.2026"));
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Color,Note\nAlpha,6,19.12.2026,10,,,extra"));
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Color,Note\nAlpha,6abc,19.12.2026,10,,"));
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Color,Note\nAlpha,6,31.02.2026,10,,"));
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Color,Note\nAlpha,6,19.12.2026,10oops,,"));
});
