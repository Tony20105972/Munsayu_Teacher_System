const TWO_CHAR_SURNAMES = [
  "남궁",
  "황보",
  "제갈",
  "선우",
  "서문",
  "독고",
  "사공",
];

export function splitGivenName(name: string): string {
  const twoCharSurname = TWO_CHAR_SURNAMES.find((surname) =>
    name.startsWith(surname),
  );
  const givenName = twoCharSurname ? name.slice(2) : name.slice(1);
  return givenName || name;
}
