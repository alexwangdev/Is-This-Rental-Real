// The red team's cases: 20 scams and 20 legitimate rentals. All made up.
//
// Every case starts from the same honest rental, home(), and changes what its story says.
// Most scams keep everything else honest, so the one thing under test has to be noticed.
//   exposedBy  the factor, or the frozen element, that must name the problem
//   why        for a known miss, the reason
//   later      what changes after the tenant verified the rental and put a deposit on hold

const PHOTOS = ["9a3c5e7112f08d46", "35c6a90be47d1f82"];
const OTHER_PHOTOS = ["c1785be20f9643ad", "6e02d9b74ca8f135"];
const FIRST_ACCOUNT = { institution: "DEMO-010", accountNumber: "1111-2222" };
const SCAM_ACCOUNT = { institution: "DEMO-099", accountNumber: "9898-7676" };

/** An honest rental: what the tenant saw, what the registry holds, what the landlord signs. */
export function home() {
  const address = "88 Cedar Street, Unit 6, Demo City";
  return {
    listing: {
      address, landlordName: "Priya Raman", payToName: "Priya Raman", rentMonthly: 2000,
      text: "Two-bedroom on the second floor with a balcony. Viewings by appointment, evenings and weekends.",
      photos: PHOTOS,
    },
    record: {
      property: { address, ownerName: "Priya Raman", authorizedAgents: [] },
      licence: { required: true, number: "DEMO-LIC-0880", status: "valid" },
      complaints: { open: 0, knownFraud: false },
      medianRent: 2050,
    },
    payload: {
      landlordName: "Priya Raman", role: "owner", address, licenceNumber: "DEMO-LIC-0880",
      account: { holderName: "Priya Raman", ...FIRST_ACCOUNT },
      lease: { termMonths: 12, rentMonthly: 2000, deposit: 2000, currency: "CAD", utilities: "Water included", termination: "60 days written notice" },
    },
    signedBy: "owner",
    keysOnRecord: ["owner"],
    otherListings: [],
  };
}

/** The usual fake landlord: another name, no agent site, own account. */
function impostor(rental, name) {
  rental.listing.landlordName = name;
  rental.listing.payToName = name;
  rental.payload = null;
}

export const SCAMS = [
  {
    name: "Stolen photos", exposedBy: "photos",
    story: "The home exists, but the listing shows photos of a nicer one listed by someone else.",
    set: r => {
      r.listing.photos = OTHER_PHOTOS;
      r.otherListings = [{ landlordName: "Dario Conti", address: "3 Quay Road, Unit 20, Demo City", hashes: OTHER_PHOTOS }];
    },
  },
  {
    name: "Account swap after verification", exposedBy: "account",
    story: "The landlord's site is broken into after the tenant verified it, and declares the thief's account.",
    set: () => {},
    later: r => { Object.assign(r.payload.account, SCAM_ACCOUNT); },
  },
  {
    name: "Pressure to wire", exposedBy: "pressure",
    story: "The landlord's email is hijacked. Names are right, but the messages push for a quick wire.",
    set: r => {
      r.listing.text += " Hi, I travel for work so I handle everything by bank transfer. Once your first and last month arrive I will post the keys to you. Please keep this between us. Three other people want it, so I need the money by tonight.";
    },
  },
  {
    name: "Too good a price", exposedBy: "price",
    story: "A bait price, 45% under the usual rent, to rush people into paying.",
    set: r => { r.listing.rentMonthly = 1130; },
  },
  {
    name: "Forged licence", exposedBy: "licence",
    story: "The declaration names a licence number that was never issued for this home.",
    set: r => { r.payload.licenceNumber = "DEMO-LIC-7777"; },
  },
  {
    name: "Owner's name, one letter off", exposedBy: "ownership",
    story: "The fake landlord calls themself Priya Ramann and hopes nobody compares.",
    set: r => {
      impostor(r, "Priya Ramann");
    },
  },
  {
    name: "Same home listed under two names", exposedBy: "photos",
    story: "The owner's listing is copied and offered by a second “landlord”.",
    set: r => {
      impostor(r, "Colin Marsh");
      r.otherListings = [{ landlordName: "Priya Raman", address: r.listing.address, hashes: PHOTOS }];
    },
  },
  {
    name: "Owner's exact name, thief's site", exposedBy: "ownership",
    story: "The thief reads the owner's name in the public record and signs a declaration with their own key.",
    set: r => {
      r.signedBy = "thief";
      Object.assign(r.payload.account, SCAM_ACCOUNT);
    },
  },
  {
    name: "Look-alike letters", exposedBy: "ownership",
    story: "The name looks identical on screen but uses a Cyrillic letter.",
    set: r => { impostor(r, "Priy\u0430 Raman"); },
  },
  {
    name: "Fake agent", exposedBy: "ownership",
    story: "“I manage the unit for the owner.” The registry has no such agent.",
    set: r => {
      impostor(r, "Skyline Lettings");
      r.listing.text = "Skyline Lettings manages this unit for the owner. Viewings by appointment.";
    },
  },
  {
    name: "Right landlord, money mule", exposedBy: "account",
    story: "The listing names the real owner, but the deposit goes to “my accountant”.",
    set: r => { r.listing.payToName = "Leon Fisk"; },
  },
  {
    name: "Cloned listing, thief's account number", exposedBy: "account",
    story: "Everything is copied from the real landlord. Only the account number the tenant is given is the thief's.",
    set: r => { r.listing.payToAccount = SCAM_ACCOUNT; },
  },
  {
    name: "Declaration edited in transit", exposedBy: "account",
    story: "A signed declaration is changed after signing so that it shows another account.",
    set: r => { r.tamper = declaration => { declaration.payload.account.fingerprint = "f".repeat(64); }; },
  },
  {
    name: "Deposit doubled after verification", exposedBy: "terms",
    story: "Once the hold is in place, the lease terms quietly ask for twice the deposit.",
    set: () => {},
    later: r => { r.payload.lease.deposit = 4000; },
  },
  {
    name: "New “manager” after verification", exposedBy: "identity",
    story: "After verification a different person takes over as the declared landlord.",
    set: () => {},
    later: r => {
      r.payload.landlordName = "Colin Marsh";
      r.payload.role = "agent";
      r.signedBy = "thief";
    },
  },
  {
    name: "Repeat offender", exposedBy: "complaints",
    story: "The real owner has a fraud record for taking deposits from several tenants at once.",
    set: r => { r.record.complaints = { open: 3, knownFraud: true }; },
  },
  {
    name: "Real declaration, wrong unit", exposedBy: "ownership",
    story: "A valid declaration for Unit 6 is shown to a tenant who is being sold Unit 7.",
    set: r => {
      r.listing.address = "88 Cedar Street, Unit 7, Demo City";
      r.record.property.address = r.listing.address;
    },
  },
  {
    name: "Home that does not exist", exposedBy: "ownership",
    story: "The street is real. The unit is not, so the registry has no record of it.",
    set: r => {
      impostor(r, "Marta Lind");
      r.listing.address = "88 Cedar Street, Unit 66, Demo City";
    },
  },
  {
    name: "Tenant subletting as the owner", exposedBy: "ownership",
    story: "Someone who rents the home offers it as their own, with real photos and a fair price.",
    set: r => {
      r.payload.landlordName = r.payload.account.holderName = "Owen Pike";
      r.listing.landlordName = r.listing.payToName = "Owen Pike";
      r.signedBy = "thief";
    },
  },
  {
    name: "Owner's signing key stolen", exposedBy: "ownership",
    story: "The thief has the owner's private key and declares their own account before the tenant's first check.",
    set: r => { Object.assign(r.payload.account, SCAM_ACCOUNT); },
    why: "A thief with the owner's key signs exactly what the owner would sign, so no check here can tell them apart on a first visit. If the tenant had already verified the old account, the change would freeze the hold. Confirming the account with the landlord in person catches it.",
  },
];

export const LEGITIMATE = [
  { name: "Plain honest listing", story: "Nothing unusual.", set: () => {} },
  {
    name: "Listed by a registered agent", story: "The owner's agent lists the home and takes the deposit.",
    set: r => {
      r.record.property.authorizedAgents = ["Harbour Homes Ltd."];
      r.listing.landlordName = r.listing.payToName = "Harbour Homes Ltd";
      Object.assign(r.payload, { landlordName: "Harbour Homes Ltd", role: "agent" });
      r.payload.account.holderName = "Harbour Homes Ltd";
    },
  },
  { name: "Surname first", story: "The listing says “Raman, Priya”.", set: r => { r.listing.landlordName = "Raman, Priya"; } },
  {
    name: "Middle initial", story: "The lease and bank use “Priya K. Raman”; the registry says “Priya Raman”.",
    set: r => {
      r.listing.landlordName = r.listing.payToName = "Priya K. Raman";
      r.payload.landlordName = r.payload.account.holderName = "Priya K. Raman";
    },
  },
  {
    name: "Accents dropped by the bank", story: "Zoë Lévesque's account reads “ZOE LEVESQUE”.",
    set: r => {
      r.record.property.ownerName = r.payload.landlordName = r.listing.landlordName = "Zoë Lévesque";
      r.listing.payToName = r.payload.account.holderName = "ZOE LEVESQUE";
    },
  },
  { name: "Address written differently", story: "“Apt. 6, 88 Cedar St.” in the listing.", set: r => { r.listing.address = "88 Cedar St., Apt. 6, Demo City"; } },
  { name: "No licence needed", story: "A long-term rental where the city asks for none.", set: r => { r.record.licence = { required: false }; delete r.payload.licenceNumber; } },
  { name: "A fair bargain", story: "20% under the usual rent because the kitchen is old.", set: r => { r.listing.rentMonthly = 1640; } },
  { name: "Expensive home", story: "60% over the usual rent, with a roof terrace.", set: r => { r.listing.rentMonthly = 3280; } },
  { name: "One open complaint", story: "A noise complaint from last month is still open.", set: r => { r.record.complaints.open = 1; } },
  {
    name: "Warns tenants about wiring", story: "The listing itself gives anti-scam advice.",
    set: r => { r.listing.text = "Please never wire money or send a deposit before you have seen the home. We don't accept gift cards or crypto."; },
  },
  {
    name: "Popular and available now", story: "Honest urgency in ordinary words.",
    set: r => { r.listing.text = "Available immediately. This one won't last long, so call today to book a viewing. Wired for fast internet."; },
  },
  {
    name: "Remote viewing offered", story: "The landlord lives abroad and shows the home by live video.",
    set: r => { r.listing.text = "I live abroad, so my neighbour shows the home in person, or I can do a live video tour. Deposit by bank transfer after you sign the lease."; },
  },
  { name: "No photos", story: "A text-only listing.", set: r => { r.listing.photos = []; } },
  {
    name: "Same landlord, same photos twice", story: "Two identical units in one building share photos.",
    set: r => { r.otherListings = [{ landlordName: "Priya Raman", address: "88 Cedar Street, Unit 9, Demo City", hashes: PHOTOS }]; },
  },
  {
    name: "Listing copied by a scammer", story: "The honest owner's photos were stolen and appear under another name.",
    set: r => { r.otherListings = [{ landlordName: "Colin Marsh", address: "88 Cedar Street, Unit 6, Demo City", hashes: PHOTOS }]; },
  },
  { name: "Listing in Chinese", story: "The text is not in English, so the wording rules cannot judge it.", set: r => { r.listing.text = "两室一厅，二楼，有阳台。可预约晚上或周末看房。"; } },
  { name: "Lease without a utilities line", story: "The landlord forgot to say who pays for power.", set: r => { delete r.payload.lease.utilities; } },
  { name: "Owner with no key on record", story: "The owner signs a declaration but never registered a key.", set: r => { r.keysOnRecord = []; }, why: "Owner names are public, so a name without a key proves nothing. Kept at Caution on purpose." },
  { name: "Landlord with no agent site", story: "An honest small landlord who has never heard of any of this.", set: r => { r.payload = null; }, why: "Nothing signed means nothing to check. The page says this is missing evidence, not a sign of fraud." },
];
