import { describe, expect, it, vi } from "vitest";
import { called, lastName, theTeams } from "./called";

const look = vi.hoisted(() => ({ arcade: true }));
vi.mock("./arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.arcade }));

describe("what a man is called", () => {
  it("his surname, without Jr. and the like", () => {
    expect([lastName("Paris Johnson Jr."), lastName("Amon-Ra St. Brown"), lastName("Pele")]).toEqual(["Johnson", "St. Brown", "Pele"]);
  });
  it("with an initial when a teammate shares it, not across teams", () => {
    theTeams(["Will Johnson", "Paris Johnson Jr.", "James Conner"], ["Hayden Conner"]);
    expect([called("Will Johnson"), called("Paris Johnson Jr."), called("James Conner"), called("Hayden Conner")]).toEqual(["W. Johnson", "P. Johnson", "Conner", "Conner"]);
  });
  it("more of the first name when the initial is shared too", () => {
    theTeams(["Jalen Williams", "Jaylin Williams", "Kenrich Williams"]);
    expect([called("Jalen Williams"), called("Jaylin Williams"), called("Kenrich Williams")]).toEqual(["Jal. Williams", "Jay. Williams", "K. Williams"]);
  });
  it("no full stop after a whole first name", () => {
    theTeams(["Joe Burrow", "Joey Burrow"]);
    expect([called("Joe Burrow"), called("Joey Burrow")]).toEqual(["Joe Burrow", "Joe. Burrow"]);
  });
  it("the surname alone with the new look off", () => {
    theTeams(["Will Johnson", "Josh Johnson"]);
    look.arcade = false;
    expect(called("Will Johnson")).toBe("Johnson");
    look.arcade = true;
  });
});
