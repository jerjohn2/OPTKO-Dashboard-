import type {
  Account,
  Activity,
  CompetitorNote,
  ErateRecord,
  Meddpicc,
  Play,
  Position,
  Trigger,
  WorkspaceData,
} from "../types";
import { SCHEMA_VERSION } from "../types";
import { addDays } from "./dates";
import { defaultSettings } from "./workspace";
import { seedVendors } from "./vendors";

/** Twelve fictional accounts. Every date is an offset from `today`. */
export function buildSampleData(today: string): WorkspaceData {
  const day = (offset: number) => addDays(today, offset);
  const accounts: Account[] = [
    account("acct-northwind", "Northwind State Transportation Agency", "State Agency", "Northwind", "Fictional statewide transportation shop with field offices.", day(-400)),
    account("acct-harbor", "Harbor State Public Health", "State Agency", "Harbor", "Fictional public health department with a clinic network.", day(-220)),
    account("acct-cedar", "Cedar Ridge School District", "K-12", "Cedar Ridge", "Fictional district of about 14 schools.", day(-300)),
    account("acct-lakeshore", "Lakeshore Unified Schools", "K-12", "Lakeshore", "Fictional unified district that files for E-Rate.", day(-180)),
    account("acct-redmesa", "Red Mesa Community College", "Higher Ed", "Red Mesa", "Fictional college with two campuses.", day(-260)),
    account("acct-pine", "Pine Barrens State University", "Higher Ed", "Pine Barrens", "Fictional regional university.", day(-500)),
    account("acct-oak", "Oak County Administration", "County", "Oak County", "Fictional county seat and two annexes.", day(-140)),
    account("acct-silver", "Silver Creek County", "County", "Silver Creek", "Fictional county with a public-safety building.", day(-90)),
    account("acct-marigold", "City of Marigold", "City", "Marigold", "Fictional city hall and public works yard.", day(-60)),
    account("acct-westfork", "City of Westfork", "City", "Westfork", "Fictional small city.", day(-30)),
    account("acct-foothill", "Foothill Water District", "Other", "Foothill", "Fictional special district with plants and an office.", day(-110)),
    account("acct-riverbend", "Riverbend Library Cooperative", "Other", "Riverbend", "Fictional group of library branches.", day(-75)),
  ];

  const positions: Position[] = [
    position("pos-northwind-wireless", "acct-northwind", "Wireless", "vendor-hpe-aruba", day(30), day(-15), "Controller-based wireless across field offices."),
    position("pos-northwind-wan", "acct-northwind", "WAN", "vendor-cisco", day(200), day(-40), "Vehicle and site links already on Cisco. Contract is outside the soon window."),
    position("pos-harbor-collab", "acct-harbor", "Collaboration", "vendor-microsoft", day(90), day(-7), "Clinic meeting rooms."),
    position("pos-cedar-campus", "acct-cedar", "Campus Network", "vendor-hpe-juniper", day(400), day(-10), "School closets last touched several summers ago."),
    position("pos-lakeshore-wireless", "acct-lakeshore", "Wireless", "vendor-extreme", day(120), day(-90), "Verified on the last day that still counts as fresh."),
    position("pos-redmesa-security", "acct-redmesa", "Security", "vendor-fortinet", day(80), day(-91), "Edge firewall pair. The check is one day past the stale window."),
    position("pos-pine-wan", "acct-pine", "WAN", "vendor-unknown", null, null, "Carrier handoff is known. The contract date was never confirmed."),
    position("pos-oak-security", "acct-oak", "Security", "vendor-palo-alto", day(250), day(-20), "County firewall. Not the focus of the open note."),
    position("pos-silver-wireless", "acct-silver", "Wireless", "vendor-hpe-aruba", day(45), day(-120), "Courthouse and public safety. Intel is stale."),
    position("pos-marigold-campus", "acct-marigold", "Campus Network", "vendor-extreme", day(121), day(-5), "City hall switching. The contract is one day outside the soon window."),
    position("pos-westfork-campus", "acct-westfork", "Campus Network", "vendor-hpe-juniper", day(60), day(-8), "A short list of closets."),
    position("pos-foothill-wan", "acct-foothill", "WAN", "vendor-broadcom-vmware", day(15), day(-12), "Links between the plants and the office."),
    position("pos-riverbend-wireless", "acct-riverbend", "Wireless", "vendor-extreme", day(50), day(-6), "Branch wireless shared by the cooperative."),
  ];

  const plays: Play[] = [
    play({
      id: "play-northwind-wireless",
      accountId: "acct-northwind",
      name: "Field office wireless",
      status: "Active",
      vendorId: "vendor-hpe-aruba",
      vulnerability: 5,
      access: 4,
      prize: 4,
      costOfStatusQuo: "The same field offices reopen wireless tickets every month.",
      challengerInsight: "Replacing access points without changing how the team runs sites will not stop the repeat visits.",
      whyWeWouldLose: "The incumbent already knows the sites and sits on the current purchasing path.",
      nextMove: "Hold a workshop with the network director.",
      nextMoveDate: day(21),
      createdDate: day(-40),
      meddpicc: med({
        metrics: "Repeat tickets at the same field offices.",
        economicBuyer: "Network director, with a finance review on the capital request.",
        decisionCriteria: "Coverage at field sites and a design a small team can operate.",
        decisionProcess: "Technical review, then a capital request.",
        paperProcess: "Statewide purchasing vehicle. The exact path is still to confirm.",
        identifyPain: "Staff lose days reopening the same site tickets.",
        champion: "Senior network engineer who wants fewer truck rolls.",
        competition: "Incumbent wireless vendor remains the default if the conversation stays about hardware.",
      }),
    }),
    play({
      id: "play-cedar-refresh",
      accountId: "acct-cedar",
      name: "School closet refresh",
      status: "Qualifying",
      vendorId: "vendor-hpe-juniper",
      vulnerability: 3,
      access: 3,
      prize: 4,
      costOfStatusQuo: "Summer work keeps slipping because the closet list is stale.",
      challengerInsight: "A like-for-like swap locks in another cycle of the same operating gaps.",
      whyWeWouldLose: "The refresh can be deferred another summer with no public failure.",
      nextMove: "Send the refresh brief.",
      nextMoveDate: day(-2),
      createdDate: day(-40),
      meddpicc: med({
        identifyPain: "The technology lead does not trust the closet inventory.",
        competition: "Incumbent switching vendor.",
      }),
    }),
    play({
      id: "play-oak-security",
      accountId: "acct-oak",
      name: "County edge security",
      status: "Identified",
      vendorId: "vendor-palo-alto",
      vulnerability: 2,
      access: 2,
      prize: 4,
      nextMove: "",
      nextMoveDate: day(10),
      createdDate: day(-40),
    }),
    play({
      id: "play-pine-wan",
      accountId: "acct-pine",
      name: "Campus WAN",
      status: "Active",
      vendorId: "vendor-unknown",
      vulnerability: 4,
      access: 4,
      prize: 4,
      costOfStatusQuo: "Branches stay up only because staff babysit the handoff.",
      challengerInsight: "A new circuit order will not fix an unnamed owner for the design.",
      whyWeWouldLose: "The university can renew the current design with no competitive step.",
      nextMove: "Confirm the decision calendar.",
      nextMoveDate: day(30),
      createdDate: day(-50),
      meddpicc: med({
        economicBuyer: "Infrastructure director.",
        decisionProcess: "Architecture review, then a sourcing step that is not scheduled.",
        identifyPain: "No one owns the branch design end to end.",
      }),
    }),
    play({
      id: "play-westfork-campus",
      accountId: "acct-westfork",
      name: "City hall closets",
      status: "Active",
      vendorId: "vendor-hpe-juniper",
      vulnerability: 3,
      access: 3,
      prize: 3,
      costOfStatusQuo: "A two-person shop spends afternoons on closet failures.",
      challengerInsight: "The city does not need a large design. It needs one it can run.",
      whyWeWouldLose: "The incumbent is local and already on site.",
      nextMove: "Walk the closet list.",
      nextMoveDate: day(7),
      createdDate: day(-10),
      meddpicc: med({ champion: "City technology lead.", competition: "Incumbent campus vendor." }),
    }),
    play({
      id: "play-harbor-collab",
      accountId: "acct-harbor",
      name: "Clinic meeting rooms",
      status: "Parked",
      vendorId: "vendor-microsoft",
      vulnerability: 4,
      access: 2,
      prize: 2,
      nextMove: "",
      nextMoveDate: null,
      createdDate: day(-200),
      meddpicc: med({ identifyPain: "Rooms are unreliable, but the project is paused." }),
    }),
    play({
      id: "play-lakeshore-erate",
      accountId: "acct-lakeshore",
      name: "E-Rate wireless",
      status: "Qualifying",
      vendorId: "vendor-extreme",
      vulnerability: 4,
      access: 3,
      prize: 3,
      costOfStatusQuo: "The filing window will pass with last year's bill of materials.",
      challengerInsight: "Filing the same design again spends the window without fixing coverage.",
      whyWeWouldLose: "The coordinator will reuse the prior filing if no one offers a better story in time.",
      nextMove: "Review the category plan with the E-Rate coordinator.",
      nextMoveDate: day(0),
      createdDate: day(-40),
      meddpicc: med({
        paperProcess: "E-Rate filing, then a local award.",
        champion: "E-Rate coordinator.",
      }),
    }),
    play({
      id: "play-redmesa-edge",
      accountId: "acct-redmesa",
      name: "Campus edge",
      status: "Identified",
      vendorId: "vendor-fortinet",
      vulnerability: 2,
      access: 3,
      prize: 3,
      nextMove: "Find who owns the economic decision.",
      nextMoveDate: day(40),
      createdDate: day(-30),
    }),
    play({
      id: "play-silver-wireless",
      accountId: "acct-silver",
      name: "Public safety wireless",
      status: "Active",
      vendorId: "vendor-hpe-aruba",
      vulnerability: 5,
      access: 5,
      prize: 3,
      costOfStatusQuo: "Radio-adjacent buildings still have dead zones during shift change.",
      challengerInsight: "A coverage claim without a current survey will be ignored.",
      whyWeWouldLose: "Public safety will stay with the known vendor if the survey slips.",
      nextMove: "Ask for the current wireless survey.",
      nextMoveDate: day(14),
      createdDate: day(-25),
      meddpicc: med({
        metrics: "Dead zones reported at shift change.",
        economicBuyer: "County technology manager.",
        champion: "Public safety radio liaison.",
        competition: "Incumbent wireless vendor.",
      }),
    }),
    play({
      id: "play-marigold-campus",
      accountId: "acct-marigold",
      name: "City campus sponsor",
      status: "Identified",
      vendorId: "vendor-extreme",
      vulnerability: 2,
      access: 2,
      prize: 3,
      nextMove: "Learn who sponsors capital projects.",
      nextMoveDate: null,
      createdDate: day(-20),
    }),
    play({
      id: "play-foothill-wan",
      accountId: "acct-foothill",
      name: "Plant links",
      status: "Identified",
      vendorId: "vendor-broadcom-vmware",
      vulnerability: 1,
      access: 2,
      prize: 2,
      nextMove: "Learn the refresh year.",
      nextMoveDate: null,
      createdDate: day(-15),
    }),
    play({
      id: "play-riverbend-wifi",
      accountId: "acct-riverbend",
      name: "Branch wireless",
      status: "Qualifying",
      vendorId: "vendor-extreme",
      vulnerability: 3,
      access: 4,
      prize: 3,
      nextMove: "Ask who signs the paper process.",
      nextMoveDate: day(3),
      createdDate: day(-30),
      meddpicc: med({ paperProcess: "Cooperative board, path not confirmed." }),
    }),
  ];

  const triggers: Trigger[] = [
    trigger("trg-cedar-budget", "acct-cedar", "play-cedar-refresh", "Budget Cycle", day(15), "School board budget hearing", "Capital list is drafted before the hearing."),
    trigger("trg-lakeshore-erate", "acct-lakeshore", "play-lakeshore-erate", "E-Rate Window", day(120), "E-Rate filing window", "Fictional window date for the sample."),
    trigger("trg-pine-rfp", "acct-pine", "play-pine-wan", "RFP", day(121), "Campus WAN sourcing target", "One day outside the soon window."),
    trigger("trg-harbor-past", "acct-harbor", "play-harbor-collab", "Leadership Change", day(-5), "Communications lead started", "Already happened."),
    trigger("trg-foothill-refresh", "acct-foothill", "play-foothill-wan", "Refresh", day(0), "Plant network review", "Due today."),
  ];

  const activities: Activity[] = [
    activity("act-northwind", "play-northwind-wireless", "acct-northwind", day(-3), "Meeting", "Walked two field offices with the network engineer."),
    activity("act-cedar", "play-cedar-refresh", "acct-cedar", day(-1), "Email", "Asked for the closet spreadsheet."),
    activity("act-oak", "play-oak-security", "acct-oak", day(-2), "Call", "Left a message with the county operator."),
    activity("act-lakeshore", "play-lakeshore-erate", "acct-lakeshore", day(-21), "Note", "Last touch was the edge of the stall window."),
    activity("act-redmesa", "play-redmesa-edge", "acct-redmesa", day(-20), "Email", "Asked who sponsors security projects."),
    activity("act-silver", "play-silver-wireless", "acct-silver", day(-5), "Site Visit", "Stood in the public lobby and noted dead zones."),
    activity("act-marigold", "play-marigold-campus", "acct-marigold", day(-1), "Call", "Front desk named the public works yard, not a sponsor."),
    activity("act-foothill", "play-foothill-wan", "acct-foothill", day(-1), "Note", "Confirmed the plants are still on the old links."),
    activity("act-riverbend", "play-riverbend-wifi", "acct-riverbend", day(-21), "Meeting", "Met a branch lead. No follow-up since."),
  ];

  const competitorNotes: CompetitorNote[] = [
    {
      id: "note-cedar-juniper",
      accountId: "acct-cedar",
      vendorId: "vendor-hpe-juniper",
      note: "Incumbent is the default for summer work. No competing design is on the table.",
      lastVerifiedDate: day(-10),
      createdDate: day(-10),
    },
    {
      id: "note-silver-aruba",
      accountId: "acct-silver",
      vendorId: "vendor-hpe-aruba",
      note: "Public safety still quotes the incumbent survey. That survey date was never written down.",
      lastVerifiedDate: null,
      createdDate: day(-60),
    },
    {
      id: "note-redmesa-fortinet",
      accountId: "acct-redmesa",
      vendorId: "vendor-fortinet",
      note: "Edge pair is the incumbent. The last check is past the stale window.",
      lastVerifiedDate: day(-100),
      createdDate: day(-100),
    },
  ];

  const erateRecords: ErateRecord[] = [
    {
      id: "erate-cedar",
      accountId: "acct-cedar",
      fundingYear: 2027,
      category: "Category 2",
      status: "Planning",
      windowDate: day(15),
      availableDollars: 480000,
      notes: "Fictional Category 2 dollars still available for the sample district.",
    },
    {
      id: "erate-lakeshore",
      accountId: "acct-lakeshore",
      fundingYear: 2027,
      category: "Category 1",
      status: "Filed",
      windowDate: day(120),
      availableDollars: null,
      notes: "Fictional filing status for the sample district. Category 1 has no C2 dollars.",
    },
  ];

  const positionValue: Record<string, number> = {
    "pos-northwind-wireless": 240000,
    "pos-northwind-wan": 90000,
    "pos-harbor-collab": 60000,
    "pos-cedar-campus": 180000,
    "pos-lakeshore-wireless": 150000,
    "pos-redmesa-security": 110000,
    "pos-pine-wan": 200000,
    "pos-oak-security": 75000,
    "pos-silver-wireless": 95000,
    "pos-marigold-campus": 40000,
    "pos-westfork-campus": 25000,
    "pos-foothill-wan": 55000,
    "pos-riverbend-wireless": 30000,
  };
  const playPosition: Record<string, string> = {
    "play-northwind-wireless": "pos-northwind-wireless",
    "play-cedar-refresh": "pos-cedar-campus",
    "play-oak-security": "pos-oak-security",
    "play-pine-wan": "pos-pine-wan",
    "play-westfork-campus": "pos-westfork-campus",
    "play-harbor-collab": "pos-harbor-collab",
    "play-lakeshore-erate": "pos-lakeshore-wireless",
    "play-redmesa-edge": "pos-redmesa-security",
    "play-silver-wireless": "pos-silver-wireless",
    "play-marigold-campus": "pos-marigold-campus",
    "play-foothill-wan": "pos-foothill-wan",
    "play-riverbend-wifi": "pos-riverbend-wireless",
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    accounts,
    positions: positions.map((item) => ({ ...item, value: positionValue[item.id] ?? null })),
    plays: plays.map((item) => ({ ...item, positionId: playPosition[item.id] ?? null })),
    triggers,
    activities,
    competitorNotes,
    erateRecords,
    vendors: seedVendors(),
    settings: defaultSettings(),
    lastBackupDate: null,
  };
}

function account(
  id: string,
  name: string,
  segment: Account["segment"],
  locality: string,
  notes: string,
  createdDate: string,
): Account {
  return { id, name, segment, locality, notes, createdDate };
}

function position(
  id: string,
  accountId: string,
  domain: Position["domain"],
  vendorId: string,
  contractEndDate: string | null,
  lastVerifiedDate: string | null,
  notes: string,
): Position {
  return { id, accountId, domain, vendorId, contractEndDate, lastVerifiedDate, value: null, notes };
}

function med(partial: Partial<Meddpicc>): Meddpicc {
  return {
    metrics: "",
    economicBuyer: "",
    decisionCriteria: "",
    decisionProcess: "",
    paperProcess: "",
    identifyPain: "",
    champion: "",
    competition: "",
    ...partial,
  };
}

function play(
  partial: Omit<Play, "positionId" | "outcomeReason" | "costOfStatusQuo" | "challengerInsight" | "whyWeWouldLose" | "meddpicc"> &
    Partial<Pick<Play, "positionId" | "outcomeReason" | "costOfStatusQuo" | "challengerInsight" | "whyWeWouldLose" | "meddpicc">>,
): Play {
  return {
    positionId: null,
    outcomeReason: "",
    costOfStatusQuo: "",
    challengerInsight: "",
    whyWeWouldLose: "",
    ...partial,
    meddpicc: partial.meddpicc ?? med({}),
  };
}

function trigger(
  id: string,
  accountId: string,
  playId: string | null,
  kind: Trigger["kind"],
  date: string,
  label: string,
  notes: string,
): Trigger {
  return { id, accountId, playId, kind, date, label, notes };
}

function activity(
  id: string,
  playId: string,
  accountId: string,
  date: string,
  kind: Activity["kind"],
  summary: string,
): Activity {
  return { id, playId, accountId, date, kind, summary };
}
