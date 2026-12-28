/** Prints how many words a text has. */
export function tally(name, text) {
  const words = text.split(/\s+/).filter((word) => word !== "");
  console.log(`${name}: ${words.length}`);
}
