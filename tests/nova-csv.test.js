const test = require("node:test");
const assert = require("node:assert/strict");
const csv = require("../nova-csv.js");

test("CSV supports BOM, CRLF, quoted commas, escaped quotes and multiline fields", () => {
  assert.deepEqual(csv.parseCSV('\\uFEFFNick,Rank,Note\\r\\n"A, B",2,"say ""hi"""\\r\\nC,3,"two\\nlines"'),
    [["Nick","Rank","Note"],["A, B","2",'say "hi"'],["C","3","two\\nlines"]]);
});
test("CSV rejects unclosed quotes, quotes in bare fields and trailing junk", () => {
  for (const value of ['a,b\\n"x,2', 'a,b\\nx"y,2', 'a,b\\n"x"junk,2'])
    assert.throws(() => csv.parseCSV(value));
});
test("roster CSV and Apps Script rows use identical strict rank and column rules", () => {
  const fromCsv = csv.parseRosterCSV("Нік,Ранг\\nAlpha,6\\nBeta,10");
  const fromScript = csv.validateRosterRows([["Alpha","6"],["Beta","10"]], false);
  assert.deepEqual(fromCsv, fromScript);
  for (const invalid of ["3abc", "0", "11", "2.5", ""])
    assert.throws(() => csv.validateRosterRows([["Alpha", invalid]], false));
  assert.throws(() => csv.validateRosterRows([["Alpha","3"],["Broken","4extra"]], false));
  assert.throws(() => csv.validateRosterRows([["Alpha","3","extra"]], false));
});
test("contribution CSV validates all rows atomically and preserves zero amounts", () => {
  const good = csv.parseContributionCSV("Nick,Rank,Date,Amount,Type,Note\\nAlpha,6. Сузір’я,19.12.2026,0,,test");
  assert.equal(good.length, 1);
  assert.equal(good[0].amount, 0);
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Type,Note\\nAlpha,6abc,19.12.2026,10,,"));
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Type,Note\\nAlpha,6,31.02.2026,10,,"));
  assert.throws(() => csv.parseContributionCSV("Nick,Rank,Date,Amount,Type,Note\\nAlpha,6,19.12.2026,10oops,,"));
});
