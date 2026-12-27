import { describe, expect, it } from "vitest";
import { csvDocument, parseCsv } from "./csv";
import { applyCsvImport, inspectCsv, suggestMapping, CSV_FIELDS } from "./csvImport";
import { createEmptyWorkspace } from "./workspace";

describe("parseCsv", () => {
  it("keeps quoted commas and escaped quotes", () => {
    const rows = parseCsv('Name,Notes\r\n"Cedar, Ridge","She said ""hello"""\n\n');
    expect(rows).toEqual([
      ["Name", "Notes"],
      ["Cedar, Ridge", 'She said "hello"'],
    ]);
  });
});

describe("csv import", () => {
  const today = "2026-06-15";

  it("maps known headers and reports duplicate and bad rows without changing scores", () => {
    const data = createEmptyWorkspace();
    data.accounts.push({
      id: "acct-1",
      name: "Cedar Ridge School District",
      segment: "K-12",
      locality: "",
      notes: "",
      createdDate: today,
    });
    data.plays.push({
      id: "play-1",
      accountId: "acct-1",
      positionId: null,
      name: "Wireless",
      status: "Identified",
      vendorId: null,
      vulnerability: 5,
      access: 4,
      prize: 4,
      costOfStatusQuo: "",
      challengerInsight: "",
      whyWeWouldLose: "",
      nextMove: "",
      nextMoveDate: null,
      createdDate: today,
      outcomeReason: "",
      meddpicc: {
        metrics: "",
        economicBuyer: "",
        decisionCriteria: "",
        decisionProcess: "",
        paperProcess: "",
        identifyPain: "",
        champion: "",
        competition: "",
      },
    });
    const before = JSON.stringify(data.plays);
    const headers = ["Name", "Segment", "Notes"];
    const mapping = suggestMapping(headers, CSV_FIELDS.accounts);
    expect(mapping[0]).toBe(0);
    const body = [
      ["Harbor Example Agency", "State Agency", "Fictional"],
      ["harbor example agency", "State Agency", "Repeat"],
      ["Nope", "Not a segment", ""],
      ["Cedar Ridge School District", "K-12", "Already there"],
    ];
    const preview = inspectCsv("accounts", headers, body, mapping, data);
    expect(preview.mappingError).toBeNull();
    expect(preview.rows.map((row) => row.errors.length === 0)).toEqual([true, false, false, false]);
    expect(preview.rows[1]?.errors.join(" ")).toMatch(/already/);
    expect(preview.rows[2]?.errors.join(" ")).toMatch(/Segment/);
    const applied = applyCsvImport("accounts", headers, body, mapping, data, today);
    expect(applied.imported).toBe(1);
    expect(applied.skipped).toBe(3);
    expect(applied.data.accounts).toHaveLength(2);
    expect(JSON.stringify(applied.data.plays)).toBe(before);
    expect(csvDocument(["Name"], ["Example"]).startsWith("Name")).toBe(true);
  });

  it("imports a position and Category 2 dollars, and skips a second copy", () => {
    const data = createEmptyWorkspace();
    data.accounts.push({
      id: "acct-1",
      name: "Cedar Ridge School District",
      segment: "K-12",
      locality: "",
      notes: "",
      createdDate: today,
    });
    const positionHeaders = ["Account", "Domain", "Vendor", "Value"];
    const positionMapping = suggestMapping(positionHeaders, CSV_FIELDS.positions);
    const positions = applyCsvImport(
      "positions",
      positionHeaders,
      [
        ["Cedar Ridge School District", "Wireless", "HPE Aruba", "$25,000"],
        ["Cedar Ridge School District", "Wireless", "Extreme", "1000"],
        ["Missing District", "Wireless", "HPE Aruba", "1"],
      ],
      positionMapping,
      data,
      today,
    );
    expect(positions.imported).toBe(2);
    expect(positions.data.positions[0]?.value).toBe(25000);
    const again = applyCsvImport(
      "positions",
      positionHeaders,
      [["Cedar Ridge School District", "Wireless", "HPE Aruba", "25000"]],
      positionMapping,
      positions.data,
      today,
    );
    expect(again.imported).toBe(0);
    expect(again.data.positions).toHaveLength(2);

    const c2Headers = ["Account", "Funding year", "Available dollars"];
    const c2Mapping = suggestMapping(c2Headers, CSV_FIELDS["erate-c2"]);
    const c2 = applyCsvImport(
      "erate-c2",
      c2Headers,
      [["Cedar Ridge School District", "2027", "480000"]],
      c2Mapping,
      positions.data,
      today,
    );
    expect(c2.imported).toBe(1);
    expect(c2.data.erateRecords[0]?.availableDollars).toBe(480000);
    expect(c2.data.erateRecords[0]?.category).toBe("Category 2");
    const duplicate = inspectCsv(
      "erate-c2",
      c2Headers,
      [["Cedar Ridge School District", "2027", "100"]],
      c2Mapping,
      c2.data,
    );
    expect(duplicate.rows[0]?.errors.join(" ")).toMatch(/already has Category 2/);
  });

  it("accepts Compute, Observability, IOT, and Other as footprint areas", () => {
    const data = createEmptyWorkspace();
    data.accounts.push({
      id: "acct-1",
      name: "Fictional Example District",
      segment: "K-12",
      locality: "",
      notes: "",
      createdDate: today,
    });
    const headers = ["Account", "Domain", "Vendor", "Value"];
    const mapping = suggestMapping(headers, CSV_FIELDS.positions);
    const result = applyCsvImport(
      "positions",
      headers,
      [
        ["Fictional Example District", "Compute", "Dell", "1000"],
        ["Fictional Example District", "Observability", "Datadog", "2000"],
        ["Fictional Example District", "IOT", "Cisco", "3000"],
        ["Fictional Example District", "Other", "Unknown", "4000"],
      ],
      mapping,
      data,
      today,
    );
    expect(result.imported).toBe(4);
    expect(result.data.positions.map((position) => position.domain)).toEqual(["Compute", "Observability", "IOT", "Other"]);
  });
});
