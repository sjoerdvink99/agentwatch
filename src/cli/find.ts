import { countLines, found, matchLines } from "../text/findings";
import { SEARCHING } from "../text/help";
import { plural, span } from "../text/line";
import { print } from "./ansi";
import { corpus } from "./corpus";
import type { Options } from "./options";

export async function find({ sources: [pattern, ...sources], ...options }: Options): Promise<number> {
  if (pattern === undefined) {
    print(SEARCHING);
    return 1;
  }
  const searched = await corpus({ ...options, sources });
  const matches = found(searched, pattern);
  if (options.json) console.log(JSON.stringify(matches, null, 2));
  else
    print([
      ...(options.count ? countLines : matchLines)(matches),
      [span(`${plural(matches.length, "match", "matches")} in ${plural(searched.length, "run")}`, "muted")],
    ]);
  return matches.length ? 0 : 1;
}
